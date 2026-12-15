// Teacher-only edit of a worksheet's title, class and topic.
// Saves are batched to save Netlify deploy credits: each edit is committed to one "pending-edits" branch with one
// open pull request into main. Netlify builds a free deploy preview of it; nothing goes live until it is published
// (the Publish button here, or merging the PR on GitHub), which is a single production deploy for any number of edits.
//
// GET  -> { pending, count, prUrl, previewUrl }       status for the teacher banner
// POST { action: "publish" }                          merges the pending PR (one deploy)
// POST { file, title, subject, tags | topic, ... }    saves one edit to the pending branch
// POST { action: "blob", role: "pdf"|"jpg", data }    stores one uploaded file (base64) on GitHub, returns its sha
// POST { action: "add", title, subject, tags, kind, pdf, pages, thumb, text }
//                                                     adds a new sheet (files from "blob" calls) in one commit to the pending branch
//
// Topics are tags: an entry's "topic" is its first tag (the group it is listed under) and "tags" holds any extra ones.
//
// Netlify environment variables (Site configuration > Environment variables):
//   TEACHER_PASSWORD  optional. If set, saves need this passphrase. If not set, anyone who sends a save can edit (Aadil asked for no password for now).
//   GITHUB_TOKEN      fine-grained token on this repo only: "Contents: Read and write" and "Pull requests: Read and write"
//   GITHUB_REPO       optional, default "adillpickl/stemlab"
//   GITHUB_BRANCH     optional, default "main" (the live branch)
//   SITE_NAME         optional, default "fusionstem" (for the deploy preview link)
import { createHash, timingSafeEqual } from "node:crypto";

const REG_PATH = "assets/worksheets.js";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const sameSecret = (a, b) => {
  const h = s => createHash("sha256").update(String(s)).digest();
  return timingSafeEqual(h(a), h(b));
};

const clean = (s, max = 140) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

// Same close-match idea as tools/add_worksheet.py: compare names ignoring case, "&"/"and", and plural s.
const norm = s => String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/)
  .filter(Boolean).map(w => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) ? w.slice(0, -1) : w)
  .filter(w => !["and", "the", "of"].includes(w)).join(" ");
const snap = (name, options) => options.find(o => norm(o) === norm(name)) || name;

// Same layout as Python's json.dumps (", " and ": "), so the site's edits and tools/add_worksheet.py don't fight over spacing.
const pyJson = v => Array.isArray(v) ? "[" + v.map(pyJson).join(", ") + "]"
  : v && typeof v === "object" ? "{" + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + pyJson(x)).join(", ") + "}"
  : JSON.stringify(v);

function parseRegistry(src) {
  const grab = (name, open, close) => {
    const m = src.match(new RegExp("window\\." + name + "\\s*=\\s*(\\" + open + "[\\s\\S]*?\\" + close + ");"));
    if (!m) throw new Error("Could not read " + name);
    return { value: JSON.parse(m[1]), start: m.index, end: m.index + m[0].length };
  };
  return { subjects: grab("WORKSHEET_SUBJECTS", "{", "}"), items: grab("MATH_LABS_WORKSHEETS", "[", "]") };
}

function writeRegistry(src, reg, subjects, items) {
  const subj = "window.WORKSHEET_SUBJECTS = " + JSON.stringify(subjects, null, 2) + ";";
  const list = "window.MATH_LABS_WORKSHEETS = [\n" + items.map(w => "  " + pyJson(w)).join(",\n") + "\n];";
  // items comes after subjects in the file; replace from the end so indexes stay valid
  let out = src.slice(0, reg.items.start) + list + src.slice(reg.items.end);
  out = out.slice(0, reg.subjects.start) + subj + out.slice(reg.subjects.end);
  return out;
}

const TXT_PATH = "assets/worksheet-text.js";
// worksheet-text.js: line 1 WORKSHEET_TEXT (search words per file), line 2 WORKSHEET_PAGES (page count per file)
function parseText(src) {
  const grab = name => {
    const m = src.match(new RegExp("window\\." + name + "\\s*=\\s*(\\{[\\s\\S]*?\\});\\s*(?:\\n|$)"));
    if (!m) throw new Error("Could not read " + name);
    return { value: JSON.parse(m[1]) };
  };
  return { text: grab("WORKSHEET_TEXT"), pages: grab("WORKSHEET_PAGES") };
}
const writeText = t => "window.WORKSHEET_TEXT = " + pyJson(t.text.value) + ";\n" + "window.WORKSHEET_PAGES = " + pyJson(t.pages.value) + ";\n";

const PENDING = "pending-edits";

export default async (req) => {
  const { TEACHER_PASSWORD, GITHUB_TOKEN } = process.env;
  const repo = process.env.GITHUB_REPO || "adillpickl/stemlab";
  const base = process.env.GITHUB_BRANCH || "main";
  const site = process.env.SITE_NAME || "fusionstem";
  if (!GITHUB_TOKEN) return json(503, { error: "Editing is not set up yet: add GITHUB_TOKEN in Netlify." });

  const gh = (path, init = {}) => fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "math-labs-editor", "content-type": "application/json", ...(init.headers || {}) },
  });
  const owner = repo.split("/")[0];
  const openPR = async () => {
    const r = await gh(`pulls?state=open&head=${encodeURIComponent(owner + ":" + PENDING)}&base=${encodeURIComponent(base)}`);
    if (!r.ok) return null;
    const list = await r.json();
    return list[0] || null;
  };
  const status = async () => {
    const pr = await openPR();
    if (!pr) return { pending: false, count: 0 };
    const c = await gh(`compare/${encodeURIComponent(base)}...${encodeURIComponent(PENDING)}`);
    const count = c.ok ? (await c.json()).ahead_by : null;
    return { pending: true, count, prNumber: pr.number, prUrl: pr.html_url, previewUrl: `https://deploy-preview-${pr.number}--${site}.netlify.app/worksheets/index.html` };
  };

  if (req.method === "GET") return json(200, await status());
  if (req.method !== "POST") return json(405, { error: "GET or POST only" });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Bad request" }); }
  if (TEACHER_PASSWORD && !sameSecret(body.password || "", TEACHER_PASSWORD)) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return json(401, { error: "Wrong teacher password.", needPassword: true });
  }

  // ---- Publish: merge the pending PR (one production deploy) ----
  if (body.action === "publish") {
    const pr = await openPR();
    if (!pr) return json(200, { ok: true, nothingPending: true });
    const m = await gh(`pulls/${pr.number}/merge`, { method: "PUT", body: JSON.stringify({ merge_method: "squash", commit_title: `Publish teacher edits (#${pr.number})` }) });
    if (!m.ok) return json(502, { error: `GitHub refused to publish (${m.status}). You can merge it here: ${pr.html_url}` });
    return json(200, { ok: true, published: true });
  }

  // Make sure the pending branch exists and, if no PR is open (last batch was published), restart it from main.
  const ensurePending = async () => {
    const baseRef = await gh(`git/ref/heads/${encodeURIComponent(base)}`);
    if (!baseRef.ok) throw new Error(`Could not read ${base} from GitHub (${baseRef.status}).`);
    const baseSha = (await baseRef.json()).object.sha;
    const pr = await openPR();
    const pend = await gh(`git/ref/heads/${PENDING}`);
    if (!pend.ok) {
      const c = await gh("git/refs", { method: "POST", body: JSON.stringify({ ref: `refs/heads/${PENDING}`, sha: baseSha }) });
      if (!c.ok) throw new Error(`Could not start the pending-edits branch (${c.status}).`);
    } else if (!pr) {
      const u = await gh(`git/refs/heads/${PENDING}`, { method: "PATCH", body: JSON.stringify({ sha: baseSha, force: true }) });
      if (!u.ok) throw new Error(`Could not reset the pending-edits branch (${u.status}).`);
    }
    return pr;
  };
  // After a save: open the batch PR if there isn't one yet, then report status for the banner.
  const finish = async (pr, extra) => {
    if (!pr) {
      const c = await gh("pulls", { method: "POST", body: JSON.stringify({
        title: "Teacher edits waiting to publish", head: PENDING, base,
        body: "Edits and uploads saved from the worksheets page. Merge this (or press Publish on the site) to put them all live in one deploy.",
      }) });
      if (!c.ok) return json(200, { ok: true, ...extra, warning: `Saved to the pending-edits branch, but the token can't open a pull request (${c.status}). Give the token "Pull requests: Read and write".` });
    }
    return json(200, { ok: true, ...extra, ...(await status()) });
  };
  const readFile = async (path, ref) => {
    const r = await gh(`contents/${path}?ref=${encodeURIComponent(ref)}`);
    if (!r.ok) throw new Error(`Could not read ${path} from GitHub (${r.status}).`);
    const meta = await r.json();
    return { sha: meta.sha, text: Buffer.from(meta.content, "base64").toString("utf8") };
  };
  // Tags: first one is the group. Snap each to an existing tag of the class (or any class) when it's the same name.
  const tagsOf = w => [w.topic, ...(w.tags || [])].filter(Boolean);
  const cleanTags = (raw, items, subject) => {
    const inClass = [...new Set(items.filter(x => x.subject === subject).flatMap(tagsOf))];
    const anywhere = [...new Set(items.flatMap(tagsOf))];
    const out = [];
    for (const t of (Array.isArray(raw) ? raw : [raw]).map(t => clean(t, 80)).filter(Boolean)) {
      let v = snap(t, inClass); if (v === t) v = snap(t, anywhere);
      if (!out.some(o => norm(o) === norm(v))) out.push(v);
    }
    return out.slice(0, 8);
  };
  const setTags = (w, tags) => { w.topic = tags[0]; if (tags.length > 1) w.tags = tags.slice(1); else delete w.tags; };

  // ---- Upload step 1: store one file as a git blob (nothing is committed yet) ----
  if (body.action === "blob") {
    const buf = Buffer.from(String(body.data || ""), "base64");
    const isPdf = buf.subarray(0, 5).toString("latin1") === "%PDF-";
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (!buf.length || buf.length > 4.4e6) return json(413, { error: "That file is too big to upload here (over 4 MB). Make the PDF smaller and try again." });
    if (body.role === "pdf" ? !isPdf : !isJpg) return json(400, { error: "That file isn't a PDF." });
    const r = await gh("git/blobs", { method: "POST", body: JSON.stringify({ content: buf.toString("base64"), encoding: "base64" }) });
    if (!r.ok) return json(502, { error: `GitHub refused the upload (${r.status}).` });
    return json(200, { sha: (await r.json()).sha });
  }

  // ---- Upload step 2: add the sheet (PDF + page images + thumb + list entries) in one commit ----
  if (body.action === "add") {
    const title = clean(body.title), subject = clean(body.subject, 60);
    const kind = ["Worksheet", "Test", "Review", "Project"].includes(body.kind) ? body.kind : "Worksheet";
    const sha = x => /^[0-9a-f]{40}$/.test(String(x)) ? String(x) : null;
    const pdf = sha(body.pdf), thumb = sha(body.thumb), pages = Array.isArray(body.pages) ? body.pages.map(sha) : [];
    if (!title || !subject) return json(400, { error: "Title and class are required." });
    if (!pdf || !thumb || !pages.length || pages.length > 60 || pages.some(p => !p)) return json(400, { error: "The upload is incomplete. Try again." });
    let pr;
    try { pr = await ensurePending(); } catch (e) { return json(502, { error: e.message }); }

    for (let attempt = 0; attempt < 2; attempt++) {
      const ref = await gh(`git/ref/heads/${PENDING}`);
      if (!ref.ok) return json(502, { error: `Could not read the pending-edits branch (${ref.status}).` });
      const head = (await ref.json()).object.sha;
      let regF, txtF, reg, txt;
      try {
        regF = await readFile(REG_PATH, head); txtF = await readFile(TXT_PATH, head);
        reg = parseRegistry(regF.text); txt = parseText(txtF.text);
      } catch (e) { return json(502, { error: e.message }); }
      const subjects = reg.subjects.value, items = reg.items.value;

      const cls = snap(subject, Object.keys(subjects));
      if (!subjects[cls]) {
        if (!body.allowNewClass) return json(409, { error: `"${cls}" is a new class.`, newClass: cls });
        subjects[cls] = "#5B5BF7";
      }
      const tags = cleanTags(body.tags ?? body.topic, items, cls);
      if (!tags.length) return json(400, { error: "Pick at least one topic." });

      const taken = new Set(items.map(x => x.file));
      const stem0 = title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 70) || "worksheet";
      let stem = stem0, n = 2;
      while (taken.has(stem + ".pdf")) stem = `${stem0}_${n++}`;
      const file = stem + ".pdf";
      const folder = kind === "Worksheet" ? "worksheets" : "tests-and-projects";

      const entry = { title, subject: cls, topic: tags[0] };
      if (tags.length > 1) entry.tags = tags.slice(1);
      entry.kind = kind; entry.file = file;
      const notes = clean(body.notes, 300); if (notes) entry.notes = notes;
      if (folder !== "worksheets") entry.folder = folder;
      items.push(entry);
      txt.text.value[file] = clean(body.text, 60000).toLowerCase();
      txt.pages.value[file] = pages.length;

      const tree = [
        { path: `${folder}/${file}`, mode: "100644", type: "blob", sha: pdf },
        { path: `${folder}/thumbs/${stem}.jpg`, mode: "100644", type: "blob", sha: thumb },
        ...pages.map((p, k) => ({ path: `${folder}/pages/${stem}/${k + 1}.jpg`, mode: "100644", type: "blob", sha: p })),
        { path: REG_PATH, mode: "100644", type: "blob", content: writeRegistry(regF.text, reg, subjects, items) },
        { path: TXT_PATH, mode: "100644", type: "blob", content: writeText(txt) },
      ];
      const hc = await gh(`git/commits/${head}`);
      if (!hc.ok) return json(502, { error: `Could not read the pending-edits branch (${hc.status}).` });
      const t = await gh("git/trees", { method: "POST", body: JSON.stringify({ base_tree: (await hc.json()).tree.sha, tree }) });
      if (!t.ok) return json(502, { error: `GitHub refused the new files (${t.status}). Try uploading again.` });
      const c = await gh("git/commits", { method: "POST", body: JSON.stringify({
        message: `Teacher upload: ${title} (${cls} · ${tags.join(", ")})`, tree: (await t.json()).sha, parents: [head],
      }) });
      if (!c.ok) return json(502, { error: `GitHub refused the save (${c.status}).` });
      const u = await gh(`git/refs/heads/${PENDING}`, { method: "PATCH", body: JSON.stringify({ sha: (await c.json()).sha, force: false }) });
      if (u.status === 422 && attempt === 0) continue; // someone else saved in between: redo on top of theirs
      if (!u.ok) return json(502, { error: `GitHub refused the save (${u.status}).` });
      return finish(pr, { entry, pages: pages.length });
    }
    return json(409, { error: "Someone else saved at the same time. Try again." });
  }

  // ---- Save one edit onto the pending branch ----
  const file = clean(body.file, 200);
  const title = clean(body.title), subject = clean(body.subject, 60);
  const rawTags = Array.isArray(body.tags) ? body.tags : [body.topic];
  if (!file || !title || !subject || !rawTags.some(t => clean(t))) return json(400, { error: "Title, class and topic are all required." });

  let pr;
  try { pr = await ensurePending(); } catch (e) { return json(502, { error: e.message }); }

  for (let attempt = 0; attempt < 2; attempt++) {
    let f, reg;
    try { f = await readFile(REG_PATH, PENDING); reg = parseRegistry(f.text); } catch (e) { return json(502, { error: e.message }); }
    const src = f.text;
    const subjects = reg.subjects.value, items = reg.items.value;
    const w = items.find(x => x.file === file);
    if (!w) return json(404, { error: "That worksheet is not in the list." });

    const newSubject = snap(subject, Object.keys(subjects));
    if (!subjects[newSubject]) {
      if (!body.allowNewClass) return json(409, { error: `"${newSubject}" is a new class.`, newClass: newSubject });
      subjects[newSubject] = "#5B5BF7";
    }
    const tags = cleanTags(rawTags, items, newSubject);
    const newTopic = tags[0];

    const before = { title: w.title, subject: w.subject, topic: w.topic, tags: tagsOf(w).join("|") };
    const targets = body.renameWholeTopic && before.topic !== newTopic
      ? items.filter(x => x.subject === before.subject && x.topic === before.topic)
      : [w];
    w.title = title;
    for (const t of targets) { t.subject = newSubject; t.topic = newTopic; }
    setTags(w, tags);
    // keep key order tidy: title, subject, topic, tags, then the rest
    const order = ["title", "subject", "topic", "tags"];
    const tidy = Object.fromEntries([...order.filter(k => k in w).map(k => [k, w[k]]), ...Object.entries(w).filter(([k]) => !order.includes(k))]);
    Object.keys(w).forEach(k => delete w[k]); Object.assign(w, tidy);

    const after = tagsOf(w).join("|");
    const changed = before.title !== w.title || before.subject !== w.subject || before.tags !== after;
    if (!changed) return json(200, { ok: true, unchanged: true, entry: w, ...(await status()) });

    const parts = [];
    if (before.title !== w.title) parts.push(`title "${before.title}" -> "${w.title}"`);
    if (before.subject !== w.subject) parts.push(`class ${before.subject} -> ${w.subject}`);
    if (before.topic !== w.topic) parts.push(`topic ${before.topic} -> ${w.topic}${targets.length > 1 ? ` (${targets.length} sheets)` : ""}`);
    if (before.tags !== after && before.topic === w.topic) parts.push(`tags -> ${tagsOf(w).join(", ")}`);
    const put = await gh(`contents/${REG_PATH}`, {
      method: "PUT",
      body: JSON.stringify({
        message: `Teacher edit: ${file}: ${parts.join("; ")}`,
        content: Buffer.from(writeRegistry(src, reg, subjects, items), "utf8").toString("base64"),
        sha: f.sha,
        branch: PENDING,
      }),
    });
    if (put.status === 409 && attempt === 0) continue;
    if (!put.ok) return json(502, { error: `GitHub refused the save (${put.status}).` });
    return finish(pr, { entry: w, moved: targets.length });
  }
  return json(409, { error: "Someone else saved at the same time. Try again." });
};
