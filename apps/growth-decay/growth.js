/* Exponential Growth & Decay · Math-Labs */
(function () {
  "use strict";
  const KEY = "mathlabs:growth-decay";
  const app = document.getElementById("gd-app");
  const stepsEl = document.getElementById("gd-steps");

  // ---------- helpers ----------
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
  const fmt = (n, d = 2) => round(n, d).toLocaleString("en-US", { maximumFractionDigits: d });
  const fmtFix = (n, d) => round(n, d).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const dec = p => round(p / 100, 6); // percent -> decimal
  const parseNum = s => { const t = String(s).replace(/[$,%\s]/g, ""); return t === "" ? NaN : Number(t); };
  const near = (v, target, tol) => Math.abs(v - target) <= tol;
  const q$ = sel => app.querySelector(sel);
  const sym = g => (g ? "+" : "−");

  // Colored formula pieces
  const A_ = `<span class="vA">A</span>`;
  const eq = (P, g, r, t = "t", left = true) =>
    `${left ? A_ + " = " : ""}<span class="vP">${P}</span>(1 ${sym(g)} <span class="vR">${r}</span>)<sup class="vT">${t}</sup>`;
  const eqB = (P, b, t = "t") => `${A_} = <span class="vP">${P}</span>(<span class="vB">${b}</span>)<sup class="vT">${t}</sup>`;
  const M = s => `<span class="m">${s}</span>`;

  // ---------- contexts for word problems ----------
  const GROW = [
    { P: () => ri(8, 40) * 500, r: () => ri(2, 6), per: "year", money: false, unit: "people",
      say: (P, r) => `A town has ${fmt(P)} people. Its population grows ${r}% each year.`, ask: t => `What will the population be after ${t} years?` },
    { P: () => ri(4, 30) * 100, r: () => ri(3, 8), per: "year", money: true,
      say: (P, r) => `You deposit $${fmt(P)} in an account that grows ${r}% each year.`, ask: t => `How much is in the account after ${t} years?` },
    { P: () => ri(12, 60) * 100, r: () => ri(5, 15), per: "week", money: false, unit: "followers",
      say: (P, r) => `A new account has ${fmt(P)} followers, and that number grows ${r}% each week.`, ask: t => `How many followers will it have after ${t} weeks?` },
    { P: () => ri(3, 9) * 100, r: () => ri(10, 40), per: "hour", money: false, unit: "bacteria",
      say: (P, r) => `A lab culture starts with ${fmt(P)} bacteria and grows ${r}% every hour.`, ask: t => `How many bacteria will there be after ${t} hours?` }
  ];
  const DECAY = [
    { P: () => ri(15, 32) * 1000, r: () => ri(10, 20), per: "year", money: true,
      say: (P, r) => `A used car costs $${fmt(P)} and loses ${r}% of its value each year.`, ask: t => `What will it be worth after ${t} years?` },
    { P: () => ri(6, 12) * 100, r: () => ri(15, 30), per: "year", money: true,
      say: (P, r) => `A new phone costs $${fmt(P)} and loses ${r}% of its value each year.`, ask: t => `What will it be worth after ${t} years?` },
    { P: () => ri(2, 8) * 100, r: () => ri(10, 30), per: "hour", money: false, unit: "mg",
      say: (P, r) => `A patient takes ${P} mg of a medicine. The amount in their body drops ${r}% each hour.`, ask: t => `How many mg remain after ${t} hours?` },
    { P: () => ri(20, 80) * 100, r: () => ri(5, 12), per: "year", money: false, unit: "fish",
      say: (P, r) => `A lake has ${fmt(P)} fish. Because of pollution, the population drops ${r}% each year.`, ask: t => `How many fish will there be after ${t} years?` }
  ];

  // ---------- question generators ----------
  // Each returns {type:'num'|'mc', prompt, answer, tol, unit, pre, choices, diagnose(v), hint, explain}
  const G = {};

  G.idP = () => {
    const P = ri(12, 95) * 10, g = Math.random() < .5, r = ri(2, 25), rd = dec(r);
    return { type: "num", prompt: `In ${M(eq(P, g, rd))}, what is the <b>initial amount</b>?`, answer: P, tol: 0,
      diagnose: v => (near(v, rd, 1e-9) || v === r ? "That's the rate. The initial amount is the number in front of the parentheses." : near(v, g ? 1 + rd : 1 - rd, 1e-9) ? "That's the growth or decay factor. Look in front of the parentheses." : null),
      hint: "The initial amount P is the value when t = 0. It sits in front of the parentheses.",
      explain: `The initial amount is ${M(`<span class="vP">${P}</span>`)}, the number multiplied in front of the parentheses.` };
  };

  G.idR = () => {
    const P = ri(12, 95) * 10, g = Math.random() < .5, r = ri(2, 25), rd = dec(r);
    return { type: "num", prompt: `In ${M(eq(P, g, rd))}, what is the <b>rate as a percent</b>?`, answer: r, tol: 1e-9, unit: "%",
      diagnose: v => (near(v, rd, 1e-9) ? "That's the decimal form. Multiply by 100 to write it as a percent." : near(v, (g ? 1 + rd : 1 - rd) * 100, 1e-6) ? "That's the whole factor. The rate is just the part added or subtracted from 1." : null),
      hint: "The rate r is the decimal added to or subtracted from 1. Multiply it by 100 to get a percent.",
      explain: `r = ${M(`<span class="vR">${rd}</span>`)}, and ${rd} × 100 = <b>${r}%</b>.` };
  };

  G.meaning = () => {
    const c = pick(DECAY.concat(GROW)), g = GROW.includes(c), P = c.P(), r = c.r(), rd = dec(r);
    const forms = [
      { ask: `What does <b>${fmt(P)}</b> represent?`, right: `The amount at the start (t = 0)`, wrong: [`The amount after t ${c.per}s`, `The amount ${g ? "gained" : "lost"} each ${c.per}`, `The total ${g ? "growth" : "decrease"} over time`] },
      { ask: `What does <b>t</b> represent?`, right: `The number of ${c.per}s that have passed`, wrong: [`The rate of ${g ? "growth" : "decay"}`, `The starting amount`, `The amount at the end`] },
      { ask: `What does <b>A</b> represent?`, right: `The amount after t ${c.per}s`, wrong: [`The amount at the start`, `The percent change each ${c.per}`, `The number of ${c.per}s`] },
      { ask: `What does <b>${rd}</b> represent?`, right: `The ${g ? "growth" : "decay"} rate, ${r}% per ${c.per}`, wrong: [`The amount ${g ? "added" : "lost"} each ${c.per}`, `The number of ${c.per}s`, `The factor you multiply by each ${c.per}`] }
    ];
    const f = pick(forms);
    return { type: "mc", prompt: `${c.say(P, r)} It is modeled by ${M(eq(fmt(P), g, rd))}. ${f.ask}`, answer: f.right, choices: shuffle([f.right, ...f.wrong]),
      hint: "P is where you start, r is the percent change per period, t counts periods, and A is where you end up.",
      explain: `<b>${f.right}.</b>` };
  };

  G.toDec = () => {
    const p = pick([3, 4, 6, 7, 9, 12, 15, 25, 40, 2.5, 4.5, 0.5, 8.25]);
    return { type: "num", prompt: `Write <b>${p}%</b> as a decimal.`, answer: dec(p), tol: 1e-9,
      diagnose: v => (near(v, p, 1e-9) ? "Divide by 100. A percent means “per hundred.”" : near(v, p / 10, 1e-9) || near(v, p / 1000, 1e-9) ? "Move the decimal point exactly two places left." : null),
      hint: "Divide the percent by 100, which moves the decimal point two places to the left.",
      explain: `${p} ÷ 100 = <b>${dec(p)}</b>` };
  };

  G.factor = () => {
    const g = Math.random() < .5, p = pick([3, 5, 8, 12, 15, 20, 35, 2.5, 6.5]), rd = dec(p), b = round(g ? 1 + rd : 1 - rd, 6);
    return { type: "num", prompt: `A quantity <b>${g ? "increases" : "decreases"} by ${p}%</b> each year. What is the ${g ? "growth" : "decay"} factor <span class="vB">b</span>?`, answer: b, tol: 1e-9,
      diagnose: v => (near(v, round(g ? 1 - rd : 1 + rd, 6), 1e-9) ? (g ? "Growth means you add the rate to 1." : "Decay means you subtract the rate from 1.") : near(v, rd, 1e-9) ? "That's r by itself. The factor is 1 + r for growth or 1 − r for decay." : near(v, g ? 1 + p : 1 - p, 1e-9) ? `Convert ${p}% to a decimal first.` : null),
      hint: g ? "Growth factor = 1 + r, with r as a decimal." : "Decay factor = 1 − r, with r as a decimal.",
      explain: `r = ${rd}, so b = 1 ${sym(g)} ${rd} = <b>${b}</b>. Each year you ${g ? `keep 100% and gain ${p}%` : `keep ${round(100 - p, 4)}%`}.` };
  };

  G.factorMeaning = () => {
    const g = Math.random() < .5, p = g ? pick([4, 7, 15, 30, 45]) : pick([3, 8, 18, 25, 40]), b = round(g ? 1 + p / 100 : 1 - p / 100, 4);
    const right = `${g ? "Growth" : "Decay"} of ${p}% per period`;
    const opp = 100 - p;
    const wrong = g ? [`Growth of ${round(b * 100, 2)}% per period`, `Decay of ${p}% per period`, `Growth of ${b}% per period`]
      : [`Growth of ${p}% per period`, `Decay of ${opp}% per period`, `Growth of ${opp}% per period`];
    return { type: "mc", prompt: `A model has the factor ${M(`<span class="vB">${b}</span>`)}. What does it mean?`, answer: right, choices: shuffle([right, ...wrong]),
      hint: "Compare the factor to 1. Above 1 is growth, below 1 is decay. The distance from 1 is the rate.",
      explain: `${b} is ${g ? "more" : "less"} than 1, so it's ${g ? "growth" : "decay"}. ${g ? `${b} − 1` : `1 − ${b}`} = ${round(Math.abs(b - 1), 4)}, which is <b>${p}%</b>.` };
  };

  G.factorToRate = () => {
    const g = Math.random() < .5, p = g ? pick([5, 9, 12, 35, 60]) : pick([4, 9, 15, 22, 35]), b = round(g ? 1 + p / 100 : 1 - p / 100, 4);
    return { type: "num", prompt: `Each year a quantity is multiplied by ${M(`<span class="vB">${b}</span>`)}. By what percent does it <b>${g ? "increase" : "decrease"}</b> each year?`, answer: p, tol: 1e-9, unit: "%",
      diagnose: v => (near(v, round(Math.abs(b - 1), 4), 1e-9) ? "Right idea. Now write that decimal as a percent." : near(v, round(b * 100, 2), 1e-9) ? `That's how much ${g ? "you end up with" : "remains"}, not the change.` : null),
      hint: "Find the distance between the factor and 1, then turn it into a percent.",
      explain: `|${b} − 1| = ${round(Math.abs(b - 1), 4)} → <b>${p}%</b> ${g ? "increase" : "decrease"}.` };
  };

  G.classifyEq = () => {
    const b = pick([0.62, 0.75, 0.88, 0.95, 0.99, 1.02, 1.08, 1.25, 1.4, 2]), P = ri(5, 90) * 10;
    const right = b > 1 ? "Growth" : "Decay";
    return { type: "mc", prompt: `Is ${M(eqB(P, b))} growth or decay?`, answer: right, choices: ["Growth", "Decay"],
      hint: "Look at the factor b. Is it bigger or smaller than 1?",
      explain: `The factor is ${b}, which is ${b > 1 ? "greater" : "less"} than 1, so the amount ${b > 1 ? "grows" : "shrinks"} each period: <b>${right.toLowerCase()}</b>.` };
  };

  G.classifyWords = () => {
    const items = [
      ["A video's views increase 12% each day.", "Growth"], ["A phone loses 20% of its value each year.", "Decay"],
      ["A city's population rises 3% each year.", "Growth"], ["A cup of coffee cools, losing 6% of its heat each minute.", "Decay"],
      ["A savings account earns 5% interest each year.", "Growth"], ["A radioactive sample loses half its mass every 8 days.", "Decay"],
      ["Each year, a car is worth 85% of what it was worth the year before.", "Decay"], ["Each week, a plant is 1.3 times as tall as the week before.", "Growth"]
    ];
    const [s, right] = pick(items);
    return { type: "mc", prompt: `“${s}” Is this growth or decay?`, answer: right, choices: ["Growth", "Decay"],
      hint: "Is the amount getting bigger or smaller over time? Watch for wording like “85% of”, which means 15% was lost.",
      explain: `The amount gets ${right === "Growth" ? "bigger" : "smaller"} each period, so this is <b>${right.toLowerCase()}</b>.` };
  };

  G.pickEq = () => {
    const g = Math.random() < .5, c = pick(g ? GROW : DECAY), P = c.P(), r = c.r(), rd = dec(r);
    const ok = eqB(fmt(P), round(g ? 1 + rd : 1 - rd, 4));
    const ch = [ok, eqB(fmt(P), round(g ? 1 - rd : 1 + rd, 4)), eqB(fmt(P), round(1 + r / 10, 4)), eqB(fmt(P), rd)];
    return { type: "mc", prompt: `${c.say(P, r)} Which equation models this?`, answer: ok, choices: shuffle(ch), mono: true,
      hint: `Start with P = ${fmt(P)}. Then decide: is the factor 1 + r or 1 − r?`,
      explain: `P = ${fmt(P)}, r = ${rd}, and it's ${g ? "growth" : "decay"}, so b = 1 ${sym(g)} ${rd} = ${round(g ? 1 + rd : 1 - rd, 4)}. That gives ${M(ok)}.` };
  };

  G.tableNext = () => {
    const P = pick([200, 400, 500, 800, 1000, 1600]), b = pick([0.9, 1.1, 0.8, 1.2, 1.5, 0.5]);
    const v = [0, 1, 2, 3].map(t => round(P * b ** t, 4));
    const linear = round(v[2] + (v[2] - v[1]), 4);
    return { type: "num", prompt: `This table is exponential.<div class="table-wrap" style="margin-top:10px"><table class="gtable"><tr><th>t</th><th>A</th></tr><tr><td>0</td><td>${fmt(v[0], 4)}</td></tr><tr><td>1</td><td>${fmt(v[1], 4)}</td></tr><tr><td>2</td><td>${fmt(v[2], 4)}</td></tr><tr><td>3</td><td>?</td></tr></table></div>What is A when t = 3?`, answer: v[3], tol: 0.006,
      diagnose: x => (near(x, linear, 0.006) ? "That's adding the same amount each time (linear). Exponential means multiplying by the same factor each time." : null),
      hint: "Divide one value by the one before it to find the factor b. Then multiply.",
      explain: `b = ${fmt(v[1], 4)} ÷ ${fmt(v[0], 4)} = ${b}. Then ${fmt(v[2], 4)} × ${b} = <b>${fmt(v[3], 4)}</b>.` };
  };

  G.findT = () => {
    const opts = [
      () => { const m = pick([18, 30, 42, 54, 6, 9]); return { s: `An account grows 4% per <b>year</b>. What value of t gives the amount after <b>${m} months</b>?`, a: round(m / 12, 4), ex: `t counts years, so ${m} months ÷ 12 = <b>${round(m / 12, 4)}</b> years.`, u: "years" }; },
      () => { const d = pick([14, 21, 35, 70]); return { s: `Followers grow 6% per <b>week</b>. What value of t gives the number after <b>${d} days</b>?`, a: d / 7, ex: `t counts weeks, so ${d} days ÷ 7 = <b>${d / 7}</b> weeks.`, u: "weeks" }; },
      () => { const h = pick([2, 3, 5]); return { s: `A medicine drops 10% every <b>30 minutes</b>. What value of t gives the amount after <b>${h} hours</b>?`, a: h * 2, ex: `Each period is 30 minutes, and there are 2 in an hour. ${h} × 2 = <b>${h * 2}</b> periods.`, u: "periods" }; },
      () => { const y = pick([2031, 2033, 2036]); return { s: `A car bought in 2026 loses 15% of its value per year. What is t for the year <b>${y}</b>?`, a: y - 2026, ex: `t is the years since 2026: ${y} − 2026 = <b>${y - 2026}</b>.`, u: "years" }; }
    ];
    const o = pick(opts)();
    return { type: "num", prompt: o.s, answer: o.a, tol: 0.001, unit: o.u, hint: "t counts how many rate periods have passed. Convert the time into the same unit as the rate.", explain: o.ex };
  };

  G.pickExpr = () => {
    const P = pick([300, 450, 600, 1200]), p = pick([10, 20, 5, 15]), t = ri(3, 7), g = Math.random() < .5, b = round(g ? 1 + p / 100 : 1 - p / 100, 2), rd = dec(p);
    const ok = `${P}(${b})<sup>${t}</sup>`;
    const ch = [ok, `${P}(${b})(${t})`, `${P} ${g ? "+" : "−"} ${t}(${rd})(${P})`, `${P}(${rd})<sup>${t}</sup>`];
    return { type: "mc", prompt: `Something starts at ${P} and ${g ? "grows" : "decays"} ${p}% per year. Which expression gives the amount after ${t} years?`, answer: ok, choices: shuffle(ch), mono: true,
      hint: "Multiply by the factor once for every year. Repeated multiplication is an exponent.",
      explain: `Multiply ${P} by ${b} a total of ${t} times: ${M(ok)}.` };
  };

  function computeQ(g) {
    const c = pick(g ? GROW : DECAY), P = c.P(), r = c.r(), rd = dec(r), t = ri(3, 10), b = g ? 1 + rd : 1 - rd;
    const ans = P * b ** t, d = c.money ? 2 : 0;
    const cands = [
      [P * (g ? 1 - rd : 1 + rd) ** t, g ? "Looks like you used 1 − r. Growth uses 1 + r." : "Looks like you used 1 + r. Decay uses 1 − r."],
      [P * (1 + (g ? rd : -rd) * t), "That's adding the same amount every period (linear). Exponential means raising the factor to the power t."],
      [P * b * t, "You multiplied by t. The exponent means multiply by b, t times: b to the power t."],
      [b ** t, `You forgot to multiply by the starting amount, ${fmt(P)}.`],
      [(P * b) ** t, "Only the factor gets the exponent, not P. Compute b to the power t first, then multiply by P."],
      [P * rd ** t, "Use the factor 1 ± r, not r by itself."]
    ];
    return { type: "num", prompt: `${c.say(P, r)} ${c.ask(t)} <span class="muted">(Round to the nearest ${c.money ? "cent" : "whole number"}.)</span>`,
      answer: round(ans, d), tol: Math.max(c.money ? 0.015 : 0.51, Math.abs(ans) * 0.0002), pre: c.money ? "$" : "", unit: c.money ? "" : c.unit,
      diagnose: v => { for (const [x, m] of cands) if (Math.abs(x - ans) > Math.max(2, Math.abs(ans) * 0.02) && Math.abs(v - x) <= Math.max(1, Math.abs(x) * 0.01)) return m; return null; },
      hint: `Set it up as A = P(1 ${sym(g)} r)<sup>t</sup>, then compute the factor to the power t before multiplying.`,
      explain: `A = ${fmt(P)}(1 ${sym(g)} ${rd})<sup>${t}</sup> = ${fmt(P)}(${round(b, 4)})<sup>${t}</sup> = ${fmt(P)} × ${fmt(b ** t, 5)} ≈ <b>${c.money ? "$" + fmtFix(ans, 2) : fmt(ans, 0)}</b>` };
  }
  G.computeGrow = () => computeQ(true);
  G.computeDecay = () => computeQ(false);
  G.computeAny = () => computeQ(Math.random() < .5);

  G.findP = () => {
    const g = Math.random() < .5, c = pick((g ? GROW : DECAY).filter(x => x.money)), P = c.P(), r = c.r(), rd = dec(r), t = ri(3, 8), b = g ? 1 + rd : 1 - rd;
    const A = round(P * b ** t, 2);
    const thing = g ? "an account that grows" : "an item that loses";
    return { type: "num", prompt: `After ${t} years, ${thing} ${r}% per year is worth <b>$${fmtFix(A, 2)}</b>. What was it worth at the start? <span class="muted">(Nearest dollar.)</span>`, answer: P, tol: 0.51, pre: "$",
      diagnose: v => (Math.abs(v - A * b ** t) < Math.max(1, A * 0.01) ? "You multiplied by bᵗ. To go backwards, divide by bᵗ." : Math.abs(v - A / (g ? 1 - rd : 1 + rd) ** t) < Math.max(1, A * 0.01) ? `Check the factor. It's ${g ? "growth, so 1 + r" : "decay, so 1 − r"}.` : null),
      hint: "A = P · bᵗ, so P = A ÷ bᵗ.",
      explain: `P = ${fmtFix(A, 2)} ÷ (${round(b, 4)})<sup>${t}</sup> = ${fmtFix(A, 2)} ÷ ${fmt(b ** t, 5)} ≈ <b>$${fmt(P, 0)}</b>` };
  };

  G.findB = () => {
    const P = pick([400, 500, 800, 1000, 2000, 2500]), p = pick([5, 8, 10, 12, 20, 25]), g = Math.random() < .5, b = round(g ? 1 + p / 100 : 1 - p / 100, 2);
    const v = [0, 1, 2].map(t => round(P * b ** t, 4));
    return { type: "num", prompt: `<div class="table-wrap"><table class="gtable"><tr><th>t</th><th>A</th></tr>${v.map((x, i) => `<tr><td>${i}</td><td>${fmt(x, 4)}</td></tr>`).join("")}</table></div><p style="margin:10px 0 0">What is the factor <span class="vB">b</span>?</p>`, answer: b, tol: 0.0005,
      diagnose: x => (near(x, Math.abs(v[1] - v[0]), 0.5) ? "That's the difference. For exponential change, divide one value by the previous one." : near(x, p, 0.01) || near(x, p / 100, 0.0001) ? "That's the rate. The factor is 1 ± r." : null),
      hint: "b = (any value) ÷ (the value before it).",
      explain: `b = ${fmt(v[1], 4)} ÷ ${fmt(v[0], 4)} = <b>${b}</b>, which is ${g ? "growth" : "decay"} of ${p}% per period.` };
  };

  G.compare = () => {
    for (;;) {
      const P1 = pick([500, 600, 800, 1000]), r1 = pick([6, 7, 8, 9]), P2 = pick([1200, 1500, 1800]), r2 = pick([1, 2, 3]), T = pick([10, 15, 20, 25]);
      const a = P1 * (1 + r1 / 100) ** T, b2 = P2 * (1 + r2 / 100) ** T;
      if (Math.abs(a - b2) / Math.max(a, b2) < 0.04) continue;
      const A1 = `$${fmt(P1)} growing ${r1}% per year`, B1 = `$${fmt(P2)} growing ${r2}% per year`;
      const right = a > b2 ? A1 : B1;
      return { type: "mc", prompt: `After <b>${T} years</b>, which is worth more?`, answer: right, choices: [A1, B1, "They're worth the same"],
        hint: "Compute A = P(1 + r)ᵗ for each one.",
        explain: `${fmt(P1)}(${round(1 + r1 / 100, 2)})<sup>${T}</sup> ≈ $${fmt(a, 0)} and ${fmt(P2)}(${round(1 + r2 / 100, 2)})<sup>${T}</sup> ≈ $${fmt(b2, 0)}. A higher rate can beat a bigger start over a long time.` };
    }
  };

  // ---------- lesson steps ----------
  const STEPS = [
    { title: "Meet the formula", checks: ["idP", "idR", "meaning"], render: renderFormula },
    { title: "From percent to factor", checks: ["toDec", "factor", "factorMeaning", "factorToRate"], render: renderFactor },
    { title: "Growth or decay?", checks: ["classifyEq", "classifyWords", "pickEq"], render: renderClassify },
    { title: "What t really means", checks: ["tableNext", "findT", "pickExpr"], render: renderTime },
    { title: "Find the amount at any time", checks: ["computeGrow", "computeDecay", "computeAny"], render: renderCompute },
    { title: "Work backwards", checks: ["findP", "findB", "compare"], render: renderBackwards },
    { title: "Final challenge", final: true }
  ];
  const FINAL_POOL = ["idR", "factor", "factorMeaning", "factorToRate", "classifyWords", "pickEq", "tableNext", "computeGrow", "computeDecay", "findP", "findB", "findT"];
  const FINAL_N = 6, FINAL_PASS = 5;

  let progress = load();
  let cur = Math.min(progress.unlocked, STEPS.length - 1);
  let started = progress.unlocked > 0;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { unlocked: 0, done: false }; } catch (e) { return { unlocked: 0, done: false }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) { /* ignore */ } }

  function bar(html) {
    let b = document.querySelector(".gd-bar");
    if (!b) { b = document.createElement("div"); b.className = "actionbar gd-bar"; document.body.appendChild(b); }
    b.innerHTML = `<div class="inner">${html}</div>`;
    return b;
  }
  function setSteps() {
    stepsEl.innerHTML = STEPS.map((_, i) => `<span class="${i < progress.unlocked ? "on" : i === cur && started ? "now" : ""}"></span>`).join("");
  }
  function go(i) { cur = i; started = true; render(); window.scrollTo(0, 0); }

  function render() {
    setSteps();
    if (!started) return renderIntro();
    if (cur >= STEPS.length) return renderDone();
    const s = STEPS[cur];
    if (s.final) return renderFinal();
    app.innerHTML = `<section class="gd-screen">
      <div><p class="gd-eyebrow">Step ${cur + 1} of ${STEPS.length}</p><h1 class="gd-title">${s.title}</h1></div>
      <div id="gd-concept" class="gd-screen"></div>
      <div id="gd-check"></div>
    </section>`;
    s.render(q$("#gd-concept"));
    const passed = progress.unlocked > cur;
    runChecks(q$("#gd-check"), s.checks, passed);
    navBar(passed);
  }

  function navBar(passed) {
    bar(`<button class="btn btn-ghost" id="gd-back" aria-label="Previous step">←</button>
      <button class="btn btn-primary" id="gd-next" ${passed ? "" : "disabled"}>${passed ? (cur === STEPS.length - 2 ? "Final challenge →" : "Next step →") : "Pass the checks to continue"}</button>`);
    document.getElementById("gd-back").onclick = () => (cur === 0 ? (started = false, render()) : go(cur - 1));
    document.getElementById("gd-next").onclick = () => go(cur + 1);
  }

  function renderIntro() {
    app.innerHTML = `<section class="gd-screen">
      <div><p class="gd-eyebrow">Algebra</p><h1 class="gd-title">Exponential Growth &amp; Decay</h1></div>
      <div class="card gd-panel">
        <div class="formula">${A_} = <span class="vP">P</span>(1 ± <span class="vR">r</span>)<sup class="vT">t</sup></div>
        <p class="gd-text">You'll build this formula piece by piece in ${STEPS.length} short steps. Each step ends with a few quick checks. Get them right to unlock the next step.</p>
      </div>
    </section>`;
    bar(`<button class="btn btn-primary" id="gd-start">${progress.unlocked > 0 ? `Continue at step ${Math.min(progress.unlocked + 1, STEPS.length)}` : "Start step 1 →"}</button>`);
    document.getElementById("gd-start").onclick = () => go(Math.min(progress.unlocked, STEPS.length - 1));
  }

  // ---------- concept screens ----------
  function graphSVG(P, b, tMax, tNow) {
    const W = 320, H = 180, L = 40, R = 22, T = 12, B = 26;
    const ys = []; for (let t = 0; t <= tMax; t += tMax / 60) ys.push([t, P * b ** t]);
    const yMax = Math.max(P * 1.1, ...ys.map(p => p[1])) || 1;
    const x = t => L + (t / tMax) * (W - L - R), y = v => H - B - (v / yMax) * (H - T - B);
    const path = ys.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join("");
    const ticks = [0, .5, 1].map(f => yMax * f);
    const nice = v => (v >= 10000 ? Math.round(v / 1000) + "k" : fmt(v, v < 10 ? 1 : 0));
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Graph of A over time">
      ${ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${nice(v)}</text>`).join("")}
      <line class="axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>
      ${[0, tMax / 2, tMax].map(t => `<text x="${x(t)}" y="${H - 8}" text-anchor="middle">t = ${fmt(t, 1)}</text>`).join("")}
      <path class="area" d="${path}L${x(tMax)},${H - B}L${L},${H - B}Z"/>
      <path class="curve" d="${path}"/>
      <circle class="pt start" cx="${x(0)}" cy="${y(P)}" r="5"/>
      ${tNow != null ? `<circle class="pt" cx="${x(tNow)}" cy="${y(P * b ** tNow)}" r="6"/>` : ""}
    </svg>`;
  }

  function renderFormula(el) {
    const parts = {
      A: ["A", "vA", "The amount after t time periods. This is usually what you're solving for."],
      P: ["P", "vP", "The initial amount, the value when t = 0. Some books call it a."],
      r: ["r", "vR", "The rate per period, written as a decimal (8% → 0.08)."],
      pm: ["1 ± r", "vB", "The factor b. Add r for growth, subtract r for decay."],
      t: ["t", "vT", "The number of time periods that have passed."]
    };
    el.innerHTML = `
      <p class="gd-text">Exponential change happens when something changes by the <b>same percent</b> every period. Every piece of the formula has one job. Tap a piece to see what it does.</p>
      <div class="card gd-panel">
        <div class="formula"><button class="part vA" data-p="A">A</button> = <button class="part vP" data-p="P">P</button><button class="part vB" data-p="pm">(1 ± <span class="vR">r</span>)</button><sup><button class="part vT" data-p="t">t</button></sup></div>
        <div class="parts-legend">${Object.entries(parts).map(([k, [s, c, d]]) => `<div data-l="${k}"><b class="${c}">${s}</b><span>${d}</span></div>`).join("")}</div>
      </div>
      <div class="card gd-panel explorer">
        <h3>Try it: move the sliders</h3>
        <div class="seg2" role="group" aria-label="Growth or decay"><button data-g="1" aria-pressed="true">Growth (+)</button><button data-g="0" aria-pressed="false">Decay (−)</button></div>
        <div class="ctrl"><label for="gd-P"><span class="vP">P, initial amount</span><b id="gd-Pv"></b></label><input id="gd-P" type="range" min="50" max="1000" step="10" value="200" style="--thumb:var(--cP)"></div>
        <div class="ctrl"><label for="gd-r"><span class="vR">r, rate per period</span><b id="gd-rv"></b></label><input id="gd-r" type="range" min="1" max="50" step="1" value="15" style="--thumb:var(--cR)"></div>
        <div class="ctrl"><label for="gd-t"><span class="vT">t, time periods</span><b id="gd-tv"></b></label><input id="gd-t" type="range" min="0" max="20" step="1" value="5" style="--thumb:var(--cT)"></div>
        <div class="readout" id="gd-read"></div>
        <div id="gd-graph"></div>
      </div>`;
    el.querySelectorAll(".part").forEach(b => (b.onclick = () => {
      el.querySelectorAll(".part, .parts-legend div").forEach(x => x.classList.remove("sel"));
      b.classList.add("sel"); el.querySelector(`[data-l="${b.dataset.p}"]`).classList.add("sel");
    }));
    let g = true;
    const upd = () => {
      const P = +el.querySelector("#gd-P").value, r = +el.querySelector("#gd-r").value, t = +el.querySelector("#gd-t").value, rd = dec(r), b = g ? 1 + rd : 1 - rd;
      el.querySelector("#gd-Pv").textContent = P; el.querySelector("#gd-rv").textContent = `${r}% = ${rd}`; el.querySelector("#gd-tv").textContent = t;
      el.querySelector("#gd-read").innerHTML = `${eq(P, g, rd, t)} = <b class="vA">${fmt(P * b ** t, 2)}</b>`;
      el.querySelector("#gd-graph").innerHTML = graphSVG(P, b, 20, t);
    };
    el.querySelectorAll("[data-g]").forEach(b => (b.onclick = () => { g = b.dataset.g === "1"; el.querySelectorAll("[data-g]").forEach(x => x.setAttribute("aria-pressed", x === b)); upd(); }));
    el.querySelectorAll("input[type=range]").forEach(i => (i.oninput = upd));
    upd();
  }

  function renderFactor(el) {
    el.innerHTML = `
      <p class="gd-text">Rates are given as percents, but the formula needs a <b>decimal</b>. Divide by 100: 8% → 0.08.</p>
      <p class="gd-text">Then build the <b class="vB">factor b</b>, the number you multiply by every period. Growth keeps 100% and adds r. Decay keeps 100% minus r.</p>
      <div class="card gd-panel explorer">
        <h3>Converter</h3>
        <div class="seg2" role="group" aria-label="Growth or decay"><button data-g="1" aria-pressed="true">Increase</button><button data-g="0" aria-pressed="false">Decrease</button></div>
        <div class="ctrl"><label for="gd-p"><span class="vR">Percent change</span><b id="gd-pv"></b></label><input id="gd-p" type="range" min="1" max="60" step="1" value="8" style="--thumb:var(--cR)"></div>
        <ol class="worked" id="gd-conv"></ol>
      </div>`;
    let g = true;
    const upd = () => {
      const p = +el.querySelector("#gd-p").value, rd = dec(p), b = round(g ? 1 + rd : 1 - rd, 4);
      el.querySelector("#gd-pv").textContent = p + "%";
      el.querySelector("#gd-conv").innerHTML = `
        <li><span class="lbl">Percent to decimal</span><span class="m"><span class="vR">${p}%</span> ÷ 100 = <span class="vR">${rd}</span></span></li>
        <li><span class="lbl">Build the factor</span><span class="m"><span class="vB">b</span> = 1 ${sym(g)} <span class="vR">${rd}</span> = <span class="vB">${b}</span></span></li>
        <li><span class="lbl">What it means</span>Each period you ${g ? `keep 100% and gain ${p}%, so you end with <b>${100 + p}%</b>` : `lose ${p}%, so you keep <b>${100 - p}%</b>`} of the amount before.</li>`;
    };
    el.querySelectorAll("[data-g]").forEach(b => (b.onclick = () => { g = b.dataset.g === "1"; el.querySelectorAll("[data-g]").forEach(x => x.setAttribute("aria-pressed", x === b)); upd(); }));
    el.querySelector("#gd-p").oninput = upd;
    upd();
  }

  function renderClassify(el) {
    el.innerHTML = `
      <p class="gd-text">You only need the factor <b class="vB">b</b> to tell growth from decay.</p>
      <div class="card gd-panel">
        <div class="parts-legend">
          <div><b class="vB">b &gt; 1</b><span><b>Growth.</b> Each period the amount gets bigger.</span></div>
          <div><b class="vB">b = 1</b><span>No change at all.</span></div>
          <div><b class="vB">0 &lt; b &lt; 1</b><span><b>Decay.</b> Each period the amount gets smaller, but never reaches 0.</span></div>
        </div>
      </div>
      <div class="card gd-panel explorer">
        <h3>Drag the factor</h3>
        <div class="ctrl"><label for="gd-b"><span class="vB">b</span><b id="gd-bv"></b></label><input id="gd-b" type="range" min="0.5" max="1.5" step="0.01" value="1.1" style="--thumb:var(--cB)"></div>
        <div class="readout" id="gd-bread"></div>
        <div id="gd-bgraph"></div>
      </div>`;
    const upd = () => {
      const b = +el.querySelector("#gd-b").value;
      el.querySelector("#gd-bv").textContent = b.toFixed(2);
      const kind = b > 1 ? `growth of ${round((b - 1) * 100, 2)}% per period` : b < 1 ? `decay of ${round((1 - b) * 100, 2)}% per period` : "no change";
      el.querySelector("#gd-bread").innerHTML = `${eqB(100, b.toFixed(2))} → <b>${kind}</b>`;
      el.querySelector("#gd-bgraph").innerHTML = graphSVG(100, b, 10, null);
    };
    el.querySelector("#gd-b").oninput = upd;
    upd();
  }

  function renderTime(el) {
    el.innerHTML = `
      <p class="gd-text">The exponent <b class="vT">t</b> counts how many times you multiply by the factor. After 3 periods you've multiplied by b three times: b · b · b = b<sup>3</sup>.</p>
      <p class="gd-text">t must use the same unit as the rate. If the rate is per year and you're given months, divide by 12.</p>
      <div class="card gd-panel explorer">
        <h3>Build the table yourself</h3>
        <div class="seg2" role="group" aria-label="Factor"><button data-b="1.1" aria-pressed="true">Grow 10% (b = 1.1)</button><button data-b="0.9" aria-pressed="false">Decay 10% (b = 0.9)</button></div>
        <div class="table-wrap"><table class="gtable" id="gd-tbl"></table></div>
        <div class="q-row"><button class="btn btn-primary btn-sm" id="gd-mul">× b for one more period</button><button class="btn btn-ghost btn-sm" id="gd-reset">Reset</button></div>
      </div>`;
    let b = 1.1, n = 0;
    const P = 200;
    const draw = (fresh) => {
      let rows = `<tr><th>t</th><th>Previous × b</th><th>P · b<sup>t</sup></th></tr><tr><td>0</td><td class="mul">start</td><td>${P}</td></tr>`;
      for (let t = 1; t <= n; t++) rows += `<tr class="${fresh && t === n ? "new" : ""}"><td>${t}</td><td class="mul">${fmt(P * b ** (t - 1), 2)} × ${b}</td><td><b>${fmt(P * b ** t, 2)}</b></td></tr>`;
      el.querySelector("#gd-tbl").innerHTML = rows;
      el.querySelector("#gd-mul").disabled = n >= 8;
    };
    el.querySelector("#gd-mul").onclick = () => { n++; draw(true); };
    el.querySelector("#gd-reset").onclick = () => { n = 0; draw(); };
    el.querySelectorAll("[data-b]").forEach(x => (x.onclick = () => { b = +x.dataset.b; el.querySelectorAll("[data-b]").forEach(y => y.setAttribute("aria-pressed", y === x)); draw(); }));
    draw();
  }

  function renderCompute(el) {
    el.innerHTML = `
      <p class="gd-text">Now put it all together. Here's the method for any “how much after t periods?” question.</p>
      <div class="card gd-panel">
        <h3 id="gd-exq"></h3>
        <ol class="worked" id="gd-worked"></ol>
        <div class="q-row" style="margin-top:12px"><button class="btn btn-primary btn-sm" id="gd-nextstep">Show the next step</button><button class="btn btn-ghost btn-sm" id="gd-newex">New example</button></div>
      </div>
      <p class="gd-text muted">Calculator tip: type the factor, press <b>^</b> (or x<sup>y</sup>), type t, then multiply by P. Round only at the very end.</p>`;
    let ex, shown;
    const make = () => {
      const g = Math.random() < .5, c = pick((g ? GROW : DECAY)), P = c.P(), r = c.r(), rd = dec(r), t = ri(3, 8), b = g ? 1 + rd : 1 - rd, ans = P * b ** t;
      const out = c.money ? "$" + fmtFix(ans, 2) : fmt(ans, 0);
      ex = { q: `${c.say(P, r)} ${c.ask(t)}`, steps: [
        ["1. Identify the parts", `P = ${fmt(P)}, r = ${r}% = ${rd}, t = ${t}, ${g ? "growth" : "decay"}`],
        ["2. Write the equation", `A = ${fmt(P)}(1 ${sym(g)} ${rd})<sup>${t}</sup>`],
        ["3. Simplify the factor", `A = ${fmt(P)}(${round(b, 4)})<sup>${t}</sup>`],
        ["4. Apply the exponent first", `(${round(b, 4)})<sup>${t}</sup> ≈ ${fmt(b ** t, 5)}`],
        ["5. Multiply by P, then round", `A ≈ ${fmt(P)} × ${fmt(b ** t, 5)} ≈ ${out}`]
      ] };
      shown = 0; draw();
    };
    const draw = () => {
      el.querySelector("#gd-exq").textContent = ex.q;
      el.querySelector("#gd-worked").innerHTML = ex.steps.slice(0, shown).map(([l, m]) => `<li><span class="lbl">${l}</span><span class="m">${m}</span></li>`).join("");
      const btn = el.querySelector("#gd-nextstep"); btn.disabled = shown >= ex.steps.length; btn.textContent = shown >= ex.steps.length ? "All steps shown" : "Show the next step";
    };
    el.querySelector("#gd-nextstep").onclick = () => { shown++; draw(); };
    el.querySelector("#gd-newex").onclick = make;
    make();
  }

  function renderBackwards(el) {
    el.innerHTML = `
      <p class="gd-text">Sometimes you know the ending and need something else. Use the same formula, just solve for a different piece.</p>
      <div class="card gd-panel">
        <div class="parts-legend">
          <div><b class="vP">Find P</b><span>Divide to undo the multiplication: <span class="m">P = A ÷ b<sup>t</sup></span></span></div>
          <div><b class="vB">Find b</b><span>Divide any value by the one before it: <span class="m">b = A<sub>next</sub> ÷ A<sub>prev</sub></span>. Then r = |b − 1|.</span></div>
          <div><b class="vA">Compare</b><span>Compute A for each option at the same t. A bigger rate can beat a bigger start when t is large.</span></div>
        </div>
      </div>
      <div class="card gd-panel">
        <h3>Example: find P</h3>
        <ol class="worked">
          <li><span class="lbl">Given</span>A car loses 15% per year. After 4 years it's worth $7,830.06.</li>
          <li><span class="lbl">Set up</span><span class="m">7,830.06 = P(0.85)<sup>4</sup></span></li>
          <li><span class="lbl">Divide</span><span class="m">P = 7,830.06 ÷ 0.52200625 ≈ $15,000</span></li>
        </ol>
      </div>`;
  }

  // ---------- knowledge checks ----------
  function runChecks(box, gens, alreadyPassed) {
    if (alreadyPassed) {
      box.innerHTML = `<div class="passed">✓ You passed this step's checks. Tap Next step to keep going, or practice more below.</div>
        <div class="q-row" style="justify-content:center;margin-top:10px"><button class="btn btn-ghost btn-sm" id="gd-practice">Practice again</button></div>`;
      box.querySelector("#gd-practice").onclick = () => runChecks(box, gens, false);
      return;
    }
    let i = 0;
    const next = () => {
      if (i >= gens.length) {
        if (progress.unlocked <= cur) { progress.unlocked = cur + 1; save(); }
        setSteps();
        box.innerHTML = `<div class="passed">🎉 All checks passed! The next step is unlocked.</div>`;
        navBar(true);
        return;
      }
      askQuestion(box, G[gens[i]], { title: "Check your understanding", dots: gens.length, idx: i, onCorrect: () => { i++; next(); } });
    };
    next();
  }

  // Renders one question. In final mode, one attempt only.
  function askQuestion(box, gen, opts) {
    const q = gen();
    window.__gd.current = q;
    let attempts = 0, done = false;
    const dots = Array.from({ length: opts.dots }, (_, k) => `<i class="${k < opts.idx ? (opts.results ? (opts.results[k] ? "ok" : "") : "ok") : k === opts.idx ? "cur" : ""}"></i>`).join("");
    box.innerHTML = `<div class="card check" id="gd-q">
      <div class="check-head"><h3>🧠 ${opts.title}</h3><div class="qdots" aria-label="Question ${opts.idx + 1} of ${opts.dots}">${dots}</div></div>
      <div class="q-prompt">${q.prompt}</div>
      ${q.type === "num"
        ? `<form class="q-row" id="gd-form" autocomplete="off">${q.pre ? `<span class="q-unit">${q.pre}</span>` : ""}<input class="q-input" id="gd-ans" inputmode="decimal" aria-label="Your answer" placeholder="Your answer">${q.unit ? `<span class="q-unit">${q.unit}</span>` : ""}<button class="btn btn-primary" type="submit">Check</button></form>`
        : `<div class="q-choices">${q.choices.map((c, k) => `<button class="q-choice" data-k="${k}">${q.mono ? M(c) : c}</button>`).join("")}</div>`}
      <div id="gd-fb"></div>
    </div>`;
    const card = box.querySelector("#gd-q"), fb = box.querySelector("#gd-fb");
    const feedback = (cls, html, actions = "") => { fb.innerHTML = `<div class="fb ${cls}">${html}${actions ? `<div class="fb-actions">${actions}</div>` : ""}</div>`; };
    const lock = () => { done = true; card.querySelectorAll("input, button.q-choice, form button").forEach(x => (x.disabled = true)); };
    const correct = () => {
      lock();
      feedback("ok", `<b>Correct!</b> ${q.explain}`, `<button class="btn btn-primary btn-sm" id="gd-qnext">${opts.idx + 1 >= opts.dots ? "Finish" : "Next question →"}</button>`);
      fb.querySelector("#gd-qnext").onclick = () => opts.onCorrect(attempts === 0);
      fb.querySelector("#gd-qnext").focus({ preventScroll: true });
      fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    const wrong = (v) => {
      attempts++;
      card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
      if (opts.final) {
        lock();
        feedback("no", `<b>Not quite.</b> ${q.explain}`, `<button class="btn btn-primary btn-sm" id="gd-qnext">${opts.idx + 1 >= opts.dots ? "See results" : "Next question →"}</button>`);
        fb.querySelector("#gd-qnext").onclick = () => opts.onCorrect(false);
        return;
      }
      if (attempts >= 2) {
        lock();
        feedback("info", `<b>Here's how it works:</b> ${q.explain}`, `<button class="btn btn-primary btn-sm" id="gd-retry">Try a similar question</button>`);
        fb.querySelector("#gd-retry").onclick = () => askQuestion(box, gen, opts);
      } else {
        const d = q.diagnose && v != null ? q.diagnose(v) : null;
        feedback("no", `<b>Not yet.</b> ${d || q.hint} Try again.`);
      }
      fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    if (q.type === "num") {
      const input = box.querySelector("#gd-ans");
      box.querySelector("#gd-form").onsubmit = e => {
        e.preventDefault(); if (done) return;
        const v = parseNum(input.value);
        if (Number.isNaN(v)) { feedback("no", "Type a number first."); return; }
        near(v, q.answer, q.tol + 1e-9) ? correct() : wrong(v);
      };
    } else {
      card.querySelectorAll(".q-choice").forEach(b => (b.onclick = () => {
        if (done) return;
        const c = q.choices[+b.dataset.k];
        if (c === q.answer) { b.classList.add("right"); correct(); }
        else {
          b.classList.add("wrong"); b.disabled = true;
          if (opts.final || attempts >= 1) card.querySelectorAll(".q-choice").forEach(x => { if (q.choices[+x.dataset.k] === q.answer) x.classList.add("right"); });
          wrong(null);
        }
      }));
    }
  }

  // ---------- final challenge ----------
  function renderFinal() {
    const set = shuffle(FINAL_POOL).slice(0, FINAL_N);
    const results = [];
    app.innerHTML = `<section class="gd-screen">
      <div><p class="gd-eyebrow">Step ${STEPS.length} of ${STEPS.length}</p><h1 class="gd-title">Final challenge</h1></div>
      <p class="gd-text">${FINAL_N} mixed questions, one try each. Get ${FINAL_PASS} right to finish the lab.</p>
      <div id="gd-check"></div>
    </section>`;
    bar(`<button class="btn btn-ghost" id="gd-back" aria-label="Previous step">←</button><span class="muted" style="flex:1;font-size:13px">Answer every question to see your result.</span>`);
    document.getElementById("gd-back").onclick = () => go(cur - 1);
    const box = q$("#gd-check");
    let i = 0;
    const next = () => {
      if (i >= set.length) return finalResult(box, results);
      askQuestion(box, G[set[i]], { title: `Question ${i + 1} of ${FINAL_N}`, dots: FINAL_N, idx: i, results, final: true, onCorrect: first => { results.push(!!first); i++; next(); } });
    };
    next();
  }

  function finalResult(box, results) {
    const score = results.filter(Boolean).length, pass = score >= FINAL_PASS;
    if (pass) { progress.unlocked = STEPS.length; progress.done = true; save(); setSteps(); confetti(); }
    box.innerHTML = `<div class="card gd-panel" style="text-align:center">
      <div style="font-size:52px">${pass ? "🏆" : "💪"}</div>
      <h2 class="gd-title">${score} / ${FINAL_N}</h2>
      <p class="gd-text" style="margin:8px auto 0">${pass ? "You passed! You can model and solve exponential growth and decay." : `You need ${FINAL_PASS} to pass. Review any step, then try a fresh set of questions.`}</p>
    </div>`;
    bar(pass
      ? `<button class="btn btn-primary" id="gd-fin">See your summary →</button>`
      : `<button class="btn btn-ghost" id="gd-review">Review steps</button><button class="btn btn-primary" id="gd-again">New question set</button>`);
    if (pass) document.getElementById("gd-fin").onclick = () => go(STEPS.length);
    else { document.getElementById("gd-review").onclick = () => go(0); document.getElementById("gd-again").onclick = () => renderFinal(); }
  }

  function renderDone() {
    app.innerHTML = `<section class="gd-screen">
      <div class="card done-hero"><div class="big">🏆</div><h1 class="gd-title">Lab complete</h1><p class="gd-text muted" style="margin:8px auto 0">Here's everything you can do now.</p></div>
      <div class="card gd-panel"><ul class="summary">
        <li>🧩 <span>Name each part of ${M(`${A_} = <span class="vP">P</span>(1 ± <span class="vR">r</span>)<sup class="vT">t</sup>`)}</span></li>
        <li>🔁 <span>Turn a percent into a decimal and a factor, and go from a factor back to a percent</span></li>
        <li>↕️ <span>Tell growth (b &gt; 1) from decay (0 &lt; b &lt; 1) from an equation or a sentence</span></li>
        <li>⏱️ <span>Match t to the rate's time unit</span></li>
        <li>🧮 <span>Find the amount at any time</span></li>
        <li>⏪ <span>Work backwards to find P or b, and compare two models</span></li>
      </ul></div>
    </section>`;
    bar(`<button class="btn btn-ghost" id="gd-restart">Restart lab</button><a class="btn btn-primary" href="../../index.html" id="gd-home">Back to Math-Labs</a>`);
    document.getElementById("gd-restart").onclick = () => { progress = { unlocked: 0, done: progress.done }; save(); go(0); };
  }

  function confetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("div"); c.className = "confetti";
    const colors = ["#2563eb", "#ea580c", "#16a34a", "#9333ea", "#db2777", "#0ea5a4"];
    for (let i = 0; i < 80; i++) {
      const p = document.createElement("i");
      p.style.left = Math.random() * 100 + "%"; p.style.background = colors[i % colors.length];
      p.style.animationDuration = 1.8 + Math.random() * 1.8 + "s"; p.style.animationDelay = Math.random() * .5 + "s";
      c.appendChild(p);
    }
    document.body.appendChild(c); setTimeout(() => c.remove(), 4500);
  }

  // Expose generators for testing.
  window.__gd = { G, STEPS };
  render();
})();
