# Pocket Lab

Bite-sized, no-login interactive experiences for students. Plain HTML/CSS/JS, no build step. Deploys to Netlify as a static site (publish directory is the repo root).

## Structure
- `index.html` Applets page (home); renders cards from `assets/apps.js`
- `worksheets/index.html` Math Worksheets page (separate page, never on the same page as applets)
- `assets/base.css` shared design tokens (light + dark)
- `assets/apps.js` the applet registry
- `apps/<id>/` one folder per experience

## Add a new experience
1. Create `apps/<id>/index.html` (link `../../assets/base.css` to match the look).
2. Add an entry to `assets/apps.js` with `status: "live"`.
3. Optional: save `{ best, plays }` to `localStorage["pocketlab:<id>"]` and the home card shows the best score.

## Worksheets
- `assets/worksheets.js` lists the printable worksheets shown under "Math Worksheets" on the home page.
- `worksheets/` holds the student PDFs (answer-key pages removed). Copied from Aadil's Worksheet Library artifact on 2026-12-12.
- Previews: every page is pre-rendered to `worksheets/pages/<name>/<n>.jpg`, card thumbnails to `worksheets/thumbs/<name>.jpg`. Search also reads `assets/worksheet-text.js` (words pulled from each PDF, plus page counts).
- Tests, reviews and projects are listed on the same Math Worksheets page but their files live in their own folder, `tests-and-projects/` (same layout: PDFs, `pages/`, `thumbs/`; registry entries carry `"folder": "tests-and-projects"` and `kind`: Test, Review or Project). Each unit's test and its review share one group named after the unit (topic = unit name, shown after the practice topics with a "Test + review" tag); projects sit under "Projects". Answer keys are never published.
- To add one, run `python3 tools/add_worksheet.py path/to/file.pdf` (add `--dry-run` to preview). It compares the PDF with every sheet already on the site, picks the closest class and topic, snaps typed names to existing ones when they are close ("alg 2" -> Algebra 2, "polynomial operation" -> Polynomial operations), only creates a new topic when nothing is close, refuses answer keys, renders previews and thumbnails, and updates `assets/worksheets.js` and `assets/worksheet-text.js`. Options: `--class`, `--topic`, `--title`, `--kind`, `--level`, `--problems`, `--notes`, `--pages 1-4` (cut answer pages), `--yes`, `--keep-new`, `--replace`. Needs poppler-utils (pdftotext, pdftoppm), Pillow and pypdf.
- `tools/` is a local helper; it does not need to be deployed.

## Teacher editing (title, class, topic)
- Open `worksheets/index.html?teacher=1` once in a tab: a ✎ button appears next to the title in the worksheet viewer (students never see it; `?teacher=0` hides it again).
- Saving sends the change to the Netlify Function `netlify/functions/edit-worksheet.mjs`, which commits it to `assets/worksheets.js` on a `pending-edits` branch with one open PR into main (Netlify builds a free deploy preview of it). Teacher view shows a banner with the count, a preview link and **Publish now**, which merges the PR: one production deploy for the whole batch (saves Netlify credits).
- Class and topic snap to existing ones when they match ignoring case, "&"/"and" and plurals; a brand-new class asks for confirmation. An option renames/moves the whole topic at once.
- Netlify environment variables (a change only reaches the function after the next deploy): `GITHUB_TOKEN` (required; fine-grained token, this repo only, Contents and Pull requests read and write). `TEACHER_PASSWORD` is optional: with it set, saving asks for that passphrase; without it (current setup, Aadil asked 2026-12-14) anyone who calls the function can edit names. Optional: `GITHUB_REPO`, `GITHUB_BRANCH`.

## Topics and tags
- Each entry's `topic` is the group it is listed under in its class. Optional `tags` (a list) are extra topics that only feed search: searching a tag finds every sheet that has it, and the viewer lists a sheet's tags as links that run that search.
- The ✎ editor and the uploader pick class and topic from dropdowns of existing ones (ending in "New class…" / "New topic…"), and tags from a dropdown of every topic and tag on the site (ending in "New tag…"). Names that match an existing one (ignoring case, "&"/"and", plurals) are reused instead of creating a duplicate.

## Teacher upload (+ Add worksheet)
- In teacher view (`?teacher=1`) a **+ Add worksheet** button opens an upload dialog: PDF, title, type (Worksheet/Test/Review/Project), class, topic and tags. It suggests a class and topic from the most similar existing sheet.
- Everything is prepared in the browser with pdf.js and pdf-lib (`assets/vendor/`): page previews (1100 px), the card thumbnail, the search words, and the student copy. Pages that say "answer key" (or "solutions", "teacher copy") start unchecked, and unchecked pages are cut out of the PDF before upload.
- Files go up one at a time (`action: "blob"`, each under Netlify's 6 MB request limit, so PDFs must be under about 4 MB), then `action: "add"` writes the PDF, previews and both registry files in one commit on the `pending-edits` branch. Worksheets go to `worksheets/`, tests/reviews/projects to `tests-and-projects/`. Nothing is live until **Publish now**.
