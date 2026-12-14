#!/usr/bin/env python3
"""
Add a worksheet, test, review or project PDF to the Math-Labs site.

  python3 tools/add_worksheet.py path/to/file.pdf                 # suggest a class and topic, ask before adding
  python3 tools/add_worksheet.py file.pdf --class "alg 2" --topic "polynomial operation"
  python3 tools/add_worksheet.py file.pdf --dry-run               # only show what it would do

What it does
  1. Reads the PDF's words and compares them with every sheet already on the site.
  2. Picks the class (Algebra 1, Algebra 2, Geometry, ...) and topic that match best.
     A class or topic you type is snapped to an existing one when it is a close match
     ("alg 2" -> "Algebra 2", "polynomial operation" -> "Polynomial operations"),
     so near-duplicate categories don't get created. A new topic is only made when
     nothing existing is close, and the tool says so.
  3. Copies the PDF into worksheets/ (tests, reviews and projects into tests-and-projects/), renders page previews and a thumbnail,
     and updates assets/worksheets.js and assets/worksheet-text.js.

Answer keys are refused (the site holds student copies only) unless --allow-key.
Needs: Python 3, pdftotext + pdftoppm (poppler-utils), Pillow.
"""
import argparse, difflib, json, math, re, shutil, subprocess, sys, tempfile
from collections import Counter
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
REG = SITE / "assets" / "worksheets.js"
TXT = SITE / "assets" / "worksheet-text.js"
WS = SITE / "worksheets"
TP = SITE / "tests-and-projects"   # tests, reviews and projects get their own folder

# Words that point to a class even when no existing sheet is similar yet.
CLASS_HINTS = {
    "Algebra 1": ["slope", "intercept", "linear", "one-step", "two-step", "arithmetic sequence", "literal equation",
                  "inequality", "systems", "substitution", "elimination", "function notation", "direct variation"],
    "Algebra 2": ["complex", "imaginary", "logarithm", "log", "synthetic division", "long division", "rational expression",
                  "rational exponent", "polynomial identit", "geometric sequence", "end behavior", "asymptote", "completing the square"],
    "Geometry": ["triangle", "congruen", "parallelogram", "transversal", "bisector", "angle", "proof", "hinge", "polygon",
                 "circle", "similar", "quadrilateral", "sss", "sas", "asa", "aas"],
    "Trigonometry": ["sine", "cosine", "tangent", "unit circle", "radian", "law of sines", "law of cosines", "amplitude",
                     "period", "vector", "identit"],
    "Business Math": ["price", "budget", "money", "coins", "bills", "interest", "paycheck", "tax", "discount", "currency",
                      "exchange rate", "profit", "consumer", "brand", "checks"],
}
CLASS_ALIASES = {
    "alg 1": "Algebra 1", "alg1": "Algebra 1", "algebra i": "Algebra 1", "algebra one": "Algebra 1", "a1": "Algebra 1",
    "alg 2": "Algebra 2", "alg2": "Algebra 2", "algebra ii": "Algebra 2", "algebra two": "Algebra 2", "a2": "Algebra 2",
    "geo": "Geometry", "trig": "Trigonometry", "pre-calc": "Trigonometry", "precalc": "Trigonometry",
    "business": "Business Math", "consumer math": "Business Math", "bus math": "Business Math", "personal finance": "Business Math",
}
KIND_TOPIC = {"Test": None, "Review": None, "Project": "Projects"}  # None: the unit name from the title (test + review share a group)
STOP = set("the and for with that this are you your from each then what when which will into have has not but all any can its "
           "use show work name date period score pts points total page part answer answers".split())
SNAP, ASK = 0.82, 0.62   # similarity >= SNAP: reuse silently; ASK..SNAP: ask (or reuse with --yes)


# ---------- registry I/O ----------
def _grab(src, name, opener):
    m = re.search(r"window\." + name + r"\s*=\s*(" + re.escape(opener) + r".*?" + re.escape({"{": "}", "[": "]"}[opener]) + r");", src, re.S)
    if not m:
        sys.exit(f"Could not read {name}")
    return json.loads(m.group(1))

def load():
    src = REG.read_text()
    head = src[: src.index("window.")]
    subjects = _grab(src, "WORKSHEET_SUBJECTS", "{")
    items = _grab(src, "MATH_LABS_WORKSHEETS", "[")
    tsrc = TXT.read_text()
    text = _grab(tsrc, "WORKSHEET_TEXT", "{")
    pages = _grab(tsrc, "WORKSHEET_PAGES", "{")
    return head, subjects, items, text, pages

def save(head, subjects, items, text, pages):
    REG.write_text(head + "window.WORKSHEET_SUBJECTS = " + json.dumps(subjects, indent=2, ensure_ascii=False) + ";\n\n"
                   "window.MATH_LABS_WORKSHEETS = [\n" + ",\n".join("  " + json.dumps(w, ensure_ascii=False) for w in items) + "\n];\n")
    TXT.write_text("window.WORKSHEET_TEXT = " + json.dumps(text, ensure_ascii=False) + ";\n"
                   "window.WORKSHEET_PAGES = " + json.dumps(pages, ensure_ascii=False) + ";\n")


# ---------- matching ----------
def norm(s):
    s = s.lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    words = [w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w for w in s.split()]
    return " ".join(w for w in words if w not in ("and", "the", "of"))

def sim(a, b):
    """0..1. Identical after normalizing (case, &/and, plurals) = 1; one name containing the other ~0.85."""
    a, b = norm(a), norm(b)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    ta, tb = set(a.split()), set(b.split())
    if ta <= tb or tb <= ta:
        return 0.75 if len(ta & tb) else 0.0   # one name inside the other: ask, don't snap silently
    jac = len(ta & tb) / len(ta | tb)
    return 0.5 * difflib.SequenceMatcher(None, a, b).ratio() + 0.5 * jac

def closest(name, options):
    scored = sorted(((sim(name, o), o) for o in options), reverse=True)
    return scored[0] if scored else (0.0, None)

def confirm(msg, yes, keep_new):
    if yes:
        return True
    if keep_new:
        return False
    if not sys.stdin.isatty():
        sys.exit(msg + "\n  Re-run with --yes to use the existing one, or --keep-new to create the new name anyway.")
    return input(msg + " [Y/n] ").strip().lower() in ("", "y", "yes")

def class_key(s):
    s = " " + norm(s) + " "
    s = s.replace(" iii ", " 3 ").replace(" ii ", " 2 ").replace(" i ", " 1 ").replace(" one ", " 1 ").replace(" two ", " 2 ")
    return s.replace("algebra", "alg").strip()

def resolve(kind_label, typed, options, yes, allow_new, keep_new=False):
    """Snap a typed class/topic to an existing one when it is close."""
    exact = next((o for o in options if o.lower() == typed.lower()), None)
    if exact:
        return exact, "exact"
    if kind_label == "class":
        keyed = {class_key(k): v for k, v in CLASS_ALIASES.items()}
        keyed.update({class_key(o): o for o in options})
        if class_key(typed) in keyed:
            hit = keyed[class_key(typed)]
            return hit, f"'{typed}' read as {hit}"
    score, best = closest(typed, options)
    if best and score >= SNAP:
        return best, f"close match ({score:.2f}) to existing {kind_label} '{best}'"
    if best and score >= ASK and confirm(f"'{typed}' looks like existing {kind_label} '{best}' ({score:.2f}). Use '{best}'?", yes, keep_new):
        return best, f"possible match ({score:.2f}) accepted"
    if not allow_new:
        sys.exit(f"No existing {kind_label} matches '{typed}'. Add --new-{kind_label} to create it.")
    typed = typed[:1].upper() + typed[1:]
    return typed, f"NEW {kind_label} (closest was '{best}' at {score:.2f})"

def unit_of(title):
    """'Test Review: Polynomials (Form C)' -> 'Polynomials'; 'Unit 1 Test: X' -> 'Unit 1: X'."""
    t = re.sub(r"^(unit test|test review|review)\s*[:\-]\s*", "", title, flags=re.I)
    t = re.sub(r"^unit (\d+) test\s*[:\-]\s*", r"Unit \1: ", t, flags=re.I)
    t = re.sub(r"\s*\(form [a-z]\)$", "", t, flags=re.I)
    t = re.sub(r"\s+(unit test|test review|test|review)$", "", t, flags=re.I)
    return t.strip() or title

def words_of(text):
    out, seen = [], set()
    for w in re.findall(r"[a-z][a-z'\-]+", text.lower()):
        w = w.strip("'-")
        if len(w) < 3 or w in STOP or w in seen:
            continue
        seen.add(w); out.append(w)
    return out

def suggest(words, raw, items, text, subjects):
    """Rank classes and topics by content similarity to sheets already on the site."""
    docs = {w["file"]: Counter(text.get(w["file"], "").split()) for w in items}
    n = max(len(docs), 1)
    df = Counter(t for d in docs.values() for t in d)
    idf = lambda t: math.log((n + 1) / (df[t] + 1)) + 1
    q = Counter(words)
    def cos(d):
        num = sum(idf(t) ** 2 for t in q if t in d)
        den = math.sqrt(sum(idf(t) ** 2 for t in q)) * math.sqrt(sum(idf(t) ** 2 for t in d)) or 1
        return num / den
    per_item = [(cos(docs[w["file"]]), w) for w in items]
    cls = Counter()
    for s, w in per_item:
        cls[w["subject"]] = max(cls[w["subject"]], s)
    low = raw.lower()
    for c, hints in CLASS_HINTS.items():
        if c in subjects:
            cls[c] += min(0.4, 0.08 * sum(h in low for h in hints))
    topics = Counter()
    for s, w in per_item:
        topics[(w["subject"], w["topic"])] = max(topics[(w["subject"], w["topic"])], s)
    return cls.most_common(), topics.most_common(), sorted(per_item, key=lambda x: -x[0])[:3]


# ---------- PDF helpers ----------
def run(*cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout

def page_count(pdf):
    return int(re.search(r"Pages:\s+(\d+)", run("pdfinfo", str(pdf))).group(1))

def slug(s):
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", s.lower())).strip("_")

def guess_kind(name, raw):
    n = (name + " " + raw[:300]).lower()
    if "project" in n: return "Project"
    if "review" in n: return "Review"
    if re.search(r"\b(unit )?test\b|\bquiz\b|\bexam\b", n): return "Test"
    return "Worksheet"

def keep_pages(src, spec, dst):
    """Copy src to dst, keeping only pages in spec like '1-4' or '1,3'."""
    from pypdf import PdfReader, PdfWriter
    r, wtr = PdfReader(str(src)), PdfWriter()
    want = set()
    for part in spec.split(","):
        a, _, b = part.partition("-")
        want.update(range(int(a), int(b or a) + 1))
    for i, p in enumerate(r.pages, 1):
        if i in want:
            wtr.add_page(p)
    with open(dst, "wb") as f:
        wtr.write(f)

def render(pdf, stem, out):
    from PIL import Image
    pdir = out / "pages" / stem
    if pdir.exists():
        shutil.rmtree(pdir)
    pdir.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as td:
        run("pdftoppm", "-jpeg", "-jpegopt", "quality=82", "-scale-to", "1100", str(pdf), f"{td}/p")
        files = sorted(Path(td).glob("p-*.jpg"), key=lambda p: int(p.stem.split("-")[-1]))
        for k, f in enumerate(files, 1):
            shutil.move(str(f), pdir / f"{k}.jpg")
    im = Image.open(pdir / "1.jpg").convert("RGB")
    im.thumbnail((325, 420))
    (out / "thumbs").mkdir(exist_ok=True)
    im.save(out / "thumbs" / f"{stem}.jpg", quality=80)
    return len(files)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pdf")
    ap.add_argument("--title"); ap.add_argument("--class", dest="cls"); ap.add_argument("--topic")
    ap.add_argument("--kind", choices=["Worksheet", "Test", "Review", "Project"])
    ap.add_argument("--level"); ap.add_argument("--problems", type=int); ap.add_argument("--notes")
    ap.add_argument("--pages", help="keep only these pages, e.g. 1-4 (to cut answer-key pages)")
    ap.add_argument("--name", help="file name on the site (default: from the title)")
    ap.add_argument("--new-class", action="store_true", help="allow creating a class that matches nothing")
    ap.add_argument("--new-topic", action="store_true", default=True, help=argparse.SUPPRESS)
    ap.add_argument("--allow-key", action="store_true", help="allow a file that looks like an answer key")
    ap.add_argument("--replace", action="store_true", help="replace an existing sheet with the same file name")
    ap.add_argument("-y", "--yes", action="store_true", help="accept close matches without asking")
    ap.add_argument("--keep-new", action="store_true", help="keep a typed topic as new even if an existing one is close")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    src = Path(a.pdf)
    if not src.is_file():
        sys.exit(f"No such file: {src}")
    if re.search(r"answer|key|teacher", src.name, re.I) and not a.allow_key:
        sys.exit(f"Skipped {src.name}: looks like an answer key or teacher copy. The site holds student copies only (--allow-key to override).")

    head, subjects, items, text, pages = load()
    raw = run("pdftotext", "-layout", str(src), "-")
    words = words_of(raw)
    kind = a.kind or guess_kind(src.stem.replace("-", " "), raw)
    title = a.title or re.sub(r"\s+", " ", src.stem.replace("-", " ").replace("_", " ")).strip().title()

    cls_rank, topic_rank, near = suggest(words, raw, items, text, subjects)
    print(f"\n{title}  [{kind}]")
    print("  Most similar sheets already on the site:")
    for s, w in near:
        print(f"    {s:.2f}  {w['title']}  ({w['subject']} / {w['topic']})")

    # Class
    if a.cls:
        cls, why = resolve("class", a.cls, list(subjects), a.yes, a.new_class)
    else:
        cls, why = cls_rank[0][0], "best content match: " + ", ".join(f"{c} {s:.2f}" for c, s in cls_rank[:3])
    print(f"  Class: {cls}  ({why})")

    # Topic (only topics inside the chosen class are candidates)
    existing_topics = sorted({w["topic"] for w in items if w["subject"] == cls})
    if a.topic:
        topic, why = resolve("topic", a.topic, existing_topics, a.yes, True, a.keep_new)
        if why.startswith("NEW"):
            other = [(sim(a.topic, w["topic"]), w["subject"], w["topic"]) for w in items if w["subject"] != cls]
            if other and max(other)[0] >= SNAP:
                _, oc, ot = max(other)
                print(f"  Heads up: {oc} already has a topic '{ot}'. Use --class \"{oc}\" if it belongs there.")
    elif kind in KIND_TOPIC:
        default = KIND_TOPIC[kind] or unit_of(title)
        topic, why = resolve("topic", default, existing_topics, a.yes, True, a.keep_new)
    else:
        cand = [(s, t) for (c, t), s in topic_rank if c == cls]
        if cand and cand[0][0] >= 0.25:
            topic, why = cand[0][1], f"best content match {cand[0][0]:.2f} in {cls}"
        else:
            sys.exit(f"No existing {cls} topic is a clear match (best: {cand[0][1] if cand else 'none'}). "
                     f"Pass --topic \"...\" (it will still be checked against: {', '.join(existing_topics) or 'none'}).")
    print(f"  Topic: {topic}  ({why})")

    stem = slug(a.name or title)
    fname = stem + ".pdf"
    dupe = next((w for w in items if w["file"] == fname), None)
    if dupe and not a.replace:
        sys.exit(f"{fname} is already on the site as '{dupe['title']}'. Use --replace or --name.")
    same_title = next((w for w in items if sim(w["title"], title) > 0.95 and w["file"] != fname), None)
    if same_title:
        print(f"  Note: very similar title already listed: '{same_title['title']}' ({same_title['file']})")

    entry = {"title": title, "subject": cls, "topic": topic, "kind": kind}
    if a.level: entry["level"] = a.level
    if a.problems: entry["problems"] = a.problems
    entry["file"] = fname
    out = TP if kind in KIND_TOPIC else WS
    if out is TP:
        entry["folder"] = TP.name
    if a.notes: entry["notes"] = a.notes
    print(f"  File: {out.name}/{fname}")
    if a.dry_run:
        print("  Dry run: nothing written.")
        return

    out.mkdir(exist_ok=True)
    dst = out / fname
    if a.pages:
        keep_pages(src, a.pages, dst)
    else:
        shutil.copyfile(src, dst)
    if cls not in subjects:
        subjects[cls] = "#5B5BF7"
    n = render(dst, stem, out)
    final_words = words_of(run("pdftotext", "-layout", str(dst), "-"))
    text[fname] = " ".join(words_of(title.lower() + " " + kind.lower()) + final_words)
    pages[fname] = n
    if dupe:
        items[items.index(dupe)] = entry
    else:
        items.append(entry)
    save(head, subjects, items, text, pages)
    print(f"  Added: {n} page previews, thumbnail, registry updated.")


if __name__ == "__main__":
    main()
