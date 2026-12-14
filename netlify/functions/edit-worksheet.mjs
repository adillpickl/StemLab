// Teacher-only edit of a worksheet's title, class and topic.
// Saves are batched to save Netlify deploy credits: each edit is committed to one "pending-edits" branch with one
// open pull request into main. Netlify builds a free deploy preview of it; nothing goes live until it is published
// (the Publish button here, or merging the PR on GitHub), which is a single production deploy for any number of edits.
//
// GET  -> { pending, count, prUrl, previewUrl }       status for the teacher banner
// POST { action: "publish" }                          merges the pending PR (one deploy)
// POST { file, title, subject, topic, ... }           saves one edit to the pending branch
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
  const list = "window.MATH_LABS_WORKSHEETS = [\n" + items.map(w => "  " + JSON.stringify(w)).join(",\n") + "\n];";
  // items comes after subjects in the file; replace from the end so indexes stay valid
  let out = src.slice(0, reg.items.start) + list + src.slice(reg.items.end);
  out = out.slice(0, reg.subjects.start) + subj + out.slice(reg.subjects.end);
  return out;
}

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

  // ---- Save one edit onto the pending branch ----
  const file = clean(body.file, 200);
  const title = clean(body.title), subject = clean(body.subject, 60), topic = clean(body.topic, 80);
  if (!file || !title || !subject || !topic) return json(400, { error: "Title, class and topic are all required." });

  // Make sure the pending branch exists and, if no PR is open (last batch was published), restart it from main.
  const baseRef = await gh(`git/ref/heads/${encodeURIComponent(base)}`);
  if (!baseRef.ok) return json(502, { error: `Could not read ${base} from GitHub (${baseRef.status}).` });
  const baseSha = (await baseRef.json()).object.sha;
  let pr = await openPR();
  const pend = await gh(`git/ref/heads/${PENDING}`);
  if (!pend.ok) {
    const c = await gh("git/refs", { method: "POST", body: JSON.stringify({ ref: `refs/heads/${PENDING}`, sha: baseSha }) });
    if (!c.ok) return json(502, { error: `Could not start the pending-edits branch (${c.status}).` });
  } else if (!pr) {
    const u = await gh(`git/refs/heads/${PENDING}`, { method: "PATCH", body: JSON.stringify({ sha: baseSha, force: true }) });
    if (!u.ok) return json(502, { error: `Could not reset the pending-edits branch (${u.status}).` });
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await gh(`contents/${REG_PATH}?ref=${PENDING}`);
    if (!r.ok) return json(502, { error: `Could not read the worksheet list from GitHub (${r.status}).` });
    const meta = await r.json();
    const src = Buffer.from(meta.content, "base64").toString("utf8");

    let reg;
    try { reg = parseRegistry(src); } catch (e) { return json(500, { error: e.message }); }
    const subjects = reg.subjects.value, items = reg.items.value;
    const w = items.find(x => x.file === file);
    if (!w) return json(404, { error: "That worksheet is not in the list." });

    const newSubject = snap(subject, Object.keys(subjects));
    if (!subjects[newSubject]) {
      if (!body.allowNewClass) return json(409, { error: `"${newSubject}" is a new class.`, newClass: newSubject });
      subjects[newSubject] = "#5B5BF7";
    }
    const topicsInClass = [...new Set(items.filter(x => x.subject === newSubject).map(x => x.topic))];
    const newTopic = snap(topic, topicsInClass);

    const before = { title: w.title, subject: w.subject, topic: w.topic };
    const targets = body.renameWholeTopic && before.topic !== newTopic
      ? items.filter(x => x.subject === before.subject && x.topic === before.topic)
      : [w];
    w.title = title;
    for (const t of targets) { t.subject = newSubject; t.topic = newTopic; }

    const changed = before.title !== w.title || before.subject !== w.subject || before.topic !== w.topic;
    if (!changed) return json(200, { ok: true, unchanged: true, entry: w, ...(await status()) });

    const parts = [];
    if (before.title !== w.title) parts.push(`title "${before.title}" -> "${w.title}"`);
    if (before.subject !== w.subject) parts.push(`class ${before.subject} -> ${w.subject}`);
    if (before.topic !== w.topic) parts.push(`topic ${before.topic} -> ${w.topic}${targets.length > 1 ? ` (${targets.length} sheets)` : ""}`);
    const put = await gh(`contents/${REG_PATH}`, {
      method: "PUT",
      body: JSON.stringify({
        message: `Teacher edit: ${file}: ${parts.join("; ")}`,
        content: Buffer.from(writeRegistry(src, reg, subjects, items), "utf8").toString("base64"),
        sha: meta.sha,
        branch: PENDING,
      }),
    });
    if (put.status === 409 && attempt === 0) continue;
    if (!put.ok) return json(502, { error: `GitHub refused the save (${put.status}).` });

    if (!pr) {
      const c = await gh("pulls", { method: "POST", body: JSON.stringify({
        title: "Teacher edits waiting to publish", head: PENDING, base,
        body: "Edits saved with the ✎ button on the worksheets page. Merge this (or press Publish on the site) to put them all live in one deploy.",
      }) });
      if (!c.ok) return json(200, { ok: true, entry: w, moved: targets.length, warning: `Saved to the pending-edits branch, but the token can't open a pull request (${c.status}). Give the token "Pull requests: Read and write".` });
    }
    return json(200, { ok: true, entry: w, moved: targets.length, ...(await status()) });
  }
  return json(409, { error: "Someone else saved at the same time. Try again." });
};
