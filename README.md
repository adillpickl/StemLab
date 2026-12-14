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
- To add one: drop the student PDF in `worksheets/`, add an entry to `assets/worksheets.js`, then re-render pages with `pdftoppm -jpeg -scale-to 1100` and rebuild `assets/worksheet-text.js`.
