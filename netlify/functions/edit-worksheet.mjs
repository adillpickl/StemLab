// Teacher-only edit of a worksheet's title, class and topic.
// Saves by committing the change to assets/worksheets.js in the GitHub repo; Netlify then redeploys (~1 min).
//
// Netlify environment variables (Site configuration > Environment variables):
//   TEACHER_PASSWORD  optional. If set, saves need this passphrase. If not set, anyone who sends a save can edit (Aadil asked for no password for now).
//   GITHUB_TOKEN      fine-grained token with "Contents: Read and write" on this repo only
//   GITHUB_REPO       optional, default "adillpickl/stemlab"
//   GITHUB_BRANCH     optional, default "main"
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

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  const { TEACHER_PASSWORD, GITHUB_TOKEN } = process.env;
  const repo = process.env.GITHUB_REPO || "adillpickl/stemlab";
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!GITHUB_TOKEN) return json(503, { error: "Editing is not set up yet: add GITHUB_TOKEN in Netlify." });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Bad request" }); }
  if (TEACHER_PASSWORD && !sameSecret(body.password || "", TEACHER_PASSWORD)) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return json(401, { error: "Wrong teacher password.", needPassword: true });
  }

  const file = clean(body.file, 200);
  const title = clean(body.title), subject = clean(body.subject, 60), topic = clean(body.topic, 80);
  if (!file || !title || !subject || !topic) return json(400, { error: "Title, class and topic are all required." });

  const gh = (path, init = {}) => fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "math-labs-editor", ...(init.headers || {}) },
  });

  // Retry once if someone else committed between our read and write.
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await gh(`contents/${REG_PATH}?ref=${encodeURIComponent(branch)}`);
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
    if (!changed) return json(200, { ok: true, unchanged: true, entry: w });

    const parts = [];
    if (before.title !== w.title) parts.push(`title "${before.title}" -> "${w.title}"`);
    if (before.subject !== w.subject) parts.push(`class ${before.subject} -> ${w.subject}`);
    if (before.topic !== w.topic) parts.push(`topic ${before.topic} -> ${w.topic}${targets.length > 1 ? ` (${targets.length} sheets)` : ""}`);
    const put = await gh(`contents/${REG_PATH}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: `Teacher edit: ${file}: ${parts.join("; ")}`,
        content: Buffer.from(writeRegistry(src, reg, subjects, items), "utf8").toString("base64"),
        sha: meta.sha,
        branch,
      }),
    });
    if (put.status === 409 && attempt === 0) continue;
    if (!put.ok) return json(502, { error: `GitHub refused the save (${put.status}).` });
    return json(200, { ok: true, entry: w, moved: targets.length, snapped: { subject: newSubject !== subject, topic: newTopic !== topic } });
  }
  return json(409, { error: "Someone else saved at the same time. Try again." });
};
