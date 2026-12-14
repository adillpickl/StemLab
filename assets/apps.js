/*
 * Math-Labs applet registry.
 * To add a new applet:
 *   1. Create a folder /apps/<your-id>/ with an index.html
 *   2. Add an entry below.
 * Applets may save { best } to localStorage["mathlabs:<id>"] to show a score on the home card,
 * or { done: true } to show a "Completed" tag.
 */
window.MATH_LABS_APPS = [
  {
    id: "growth-decay",
    title: "Exponential Growth & Decay",
    blurb: "A = P(1 ± r)ᵗ, one piece at a time, with checks along the way.",
    tag: "Algebra",
    emoji: "📈",
    path: "apps/growth-decay/index.html",
    gradient: ["#5b5bf7", "#0ea5a4"]
  },
  {
    id: "budget",
    title: "Monthly Budget Builder",
    blurb: "Pick a job, build a budget, see if it lasts the month.",
    tag: "Money",
    emoji: "💸",
    path: "apps/budget/index.html",
    gradient: ["#0ea5a4", "#12a150"]
  }
];
