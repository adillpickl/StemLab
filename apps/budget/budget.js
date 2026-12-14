/* Monthly Budget Builder · Math-Labs */
(function () {
  "use strict";

  const app = document.getElementById("app");
  const stepsEl = document.getElementById("steps");
  const FICA = 0.0765;

  const JOBS = [
    { id: "cafe", title: "Café barista", rate: 15, hours: 12, tips: 60 },
    { id: "grocery", title: "Grocery clerk", rate: 14, hours: 15, tips: 0 },
    { id: "lifeguard", title: "Lifeguard", rate: 16.5, hours: 10, tips: 0 }
  ];
  JOBS.forEach(j => { j.gross = Math.round(j.rate * j.hours * 52 / 12); j.tax = Math.round(j.gross * FICA); j.net = j.gross - j.tax + j.tips; });

  const BUCKETS = [
    { id: "phone", name: "Phone" }, { id: "transport", name: "Transportation" }, { id: "food", name: "Food" },
    { id: "fun", name: "Fun" }, { id: "clothes", name: "Clothes" }, { id: "subs", name: "Subscriptions" },
    { id: "gifts", name: "Gifts" }, { id: "emergency", name: "Emergency" }, { id: "savings", name: "Savings" }
  ];

  // Situations: short and plain. skip = student may say no.
  const ROUTINE = [
    { text: "Your phone bill is due.", amount: 30 },
    { text: "Lunch money for the week.", amount: 20 },
    { text: "Gas or a bus pass to get to work.", amount: 35 }
  ];
  const SURPRISE = [
    { text: "Your phone screen cracked.", amount: 89 },
    { text: "Field trip fee is due Friday.", amount: 35 },
    { text: "Your calculator died before a big test.", amount: 45 }
  ];
  const OPTIONAL = [
    { text: "Friends are getting concert tickets.", amount: 68, skip: true },
    { text: "Your best friend's birthday dinner.", amount: 28, skip: true },
    { text: "Shoes you want are on sale.", amount: 55, skip: true }
  ];
  const INCOME = [
    { text: "You picked up an extra shift.", amount: 70, income: true },
    { text: "Birthday money from your grandma.", amount: 40, income: true }
  ];

  let S = fresh();
  function fresh() { return { screen: "job", job: null, lines: [{ id: "savings", name: "Savings", amount: 0 }], n: 0 }; }
  const job = () => JOBS.find(j => j.id === S.job);

  const $ = sel => app.querySelector(sel);
  const money = n => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString();
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const left = () => job().net - S.lines.reduce((t, l) => t + l.amount, 0);

  const SCREENS = ["job", "build", "month", "results"];
  function setSteps() {
    const i = SCREENS.indexOf(S.screen);
    stepsEl.innerHTML = SCREENS.map((_, k) => `<span class="${k <= i ? "on" : ""}"></span>`).join("");
  }
  function go(s) { S.screen = s; setSteps(); render(); window.scrollTo(0, 0); }
  function bar(html) {
    let b = document.querySelector(".bd-bar");
    if (!b) { b = document.createElement("div"); b.className = "actionbar bd-bar"; document.body.appendChild(b); }
    b.innerHTML = `<div class="inner">${html}</div>`;
  }
  const byId = id => document.getElementById(id);
  function render() { ({ job: renderJob, build: renderBuild, month: renderMonth, results: renderResults })[S.screen](); }

  // ---------- 1. Job ----------
  function renderJob() {
    const j = job();
    app.innerHTML = `<section class="screen">
      <h1 class="title">Pick a job</h1>
      <div class="options" id="bd-jobs">
        ${JOBS.map(x => `<button class="opt" data-id="${x.id}" aria-pressed="${S.job === x.id}">
          <span class="t">${x.title}</span>
          <span class="d">$${x.rate.toFixed(2)}/hr · ${x.hours} hrs/week${x.tips ? " + tips" : ""}</span>
        </button>`).join("")}
      </div>
      <div id="bd-stub">${j ? stub(j) : ""}</div>
    </section>`;
    $("#bd-jobs").onclick = e => {
      const b = e.target.closest(".opt"); if (!b) return;
      S.job = b.dataset.id;
      app.querySelectorAll("#bd-jobs .opt").forEach(o => o.setAttribute("aria-pressed", o.dataset.id === S.job));
      $("#bd-stub").innerHTML = stub(job()); jobBar();
    };
    jobBar();
  }
  function stub(j) {
    return `<div class="card paystub">
      <div class="row"><span>Pay per month</span><b>${money(j.gross)}</b></div>
      <div class="row"><span>Taxes</span><b class="neg">−${money(j.tax)}</b></div>
      ${j.tips ? `<div class="row"><span>Tips</span><b class="pos">+${money(j.tips)}</b></div>` : ""}
      <div class="row total"><span>You take home</span><span>${money(j.net)}</span></div>
    </div>`;
  }
  function jobBar() {
    bar(`<button class="btn btn-primary" id="bd-next" ${S.job ? "" : "disabled"}>${S.job ? "Build my budget" : "Pick a job"}</button>`);
    byId("bd-next").onclick = () => go("build");
  }

  // ---------- 2. Build ----------
  function renderBuild() {
    app.innerHTML = `<section class="screen">
      <h1 class="title">Build your budget</h1>
      <div class="meter"><div class="card meter-inner" id="bd-meter"></div></div>
      <div id="bd-lines" class="lines"></div>
      <p class="add-h">Add a bucket</p>
      <div id="bd-tray" class="tray"></div>
      <form class="custom-row" id="bd-custom" autocomplete="off">
        <input id="bd-cname" maxlength="24" placeholder="Your own bucket" aria-label="Your own bucket name">
        <button class="btn btn-ghost btn-sm" type="submit">Add</button>
      </form>
    </section>`;
    drawLines(); drawTray(); meter();
    $("#bd-tray").onclick = e => {
      const b = e.target.closest("[data-add]"); if (!b) return;
      const c = BUCKETS.find(x => x.id === b.dataset.add);
      S.lines.splice(S.lines.length - 1, 0, { id: c.id, name: c.name, amount: 0 });
      drawLines(); drawTray(); meter();
      const inp = $(`.line[data-id="${c.id}"] input`); if (inp) inp.focus({ preventScroll: false });
    };
    $("#bd-custom").onsubmit = e => {
      e.preventDefault();
      const name = $("#bd-cname").value.trim(); if (!name) return;
      const id = "c" + ++S.n;
      S.lines.splice(S.lines.length - 1, 0, { id, name, amount: 0 });
      $("#bd-cname").value = "";
      drawLines(); meter();
    };
  }
  function drawTray() {
    const used = new Set(S.lines.map(l => l.id));
    $("#bd-tray").innerHTML = BUCKETS.filter(b => !used.has(b.id)).map(b => `<button class="tray-card" data-add="${b.id}">+ ${b.name}</button>`).join("");
  }
  function drawLines() {
    $("#bd-lines").innerHTML = S.lines.map(l => `<div class="card line" data-id="${l.id}">
      <span class="line-name">${esc(l.name)}</span>
      <div class="stepper">
        <button data-step="-5" aria-label="Minus 5">−</button>
        <span class="dollar">$</span><input inputmode="numeric" value="${l.amount}" aria-label="${esc(l.name)} amount">
        <button data-step="5" aria-label="Plus 5">+</button>
      </div>
      ${l.id === "savings" ? `<span class="x-space"></span>` : `<button class="x" data-rm aria-label="Remove ${esc(l.name)}">×</button>`}
    </div>`).join("");
    const box = $("#bd-lines");
    box.onclick = e => {
      const row = e.target.closest(".line"); if (!row) return;
      const l = S.lines.find(x => x.id === row.dataset.id);
      if (e.target.closest("[data-rm]")) { S.lines = S.lines.filter(x => x !== l); drawLines(); drawTray(); meter(); return; }
      const s = e.target.closest("[data-step]");
      if (s) { l.amount = Math.max(0, l.amount + +s.dataset.step); row.querySelector("input").value = l.amount; meter(); }
    };
    box.oninput = e => {
      if (e.target.tagName !== "INPUT") return;
      const l = S.lines.find(x => x.id === e.target.closest(".line").dataset.id);
      const v = parseInt(e.target.value.replace(/\D/g, ""), 10);
      l.amount = Number.isFinite(v) ? Math.min(v, 9999) : 0; meter();
    };
    box.onfocusout = e => { if (e.target.tagName === "INPUT") { const l = S.lines.find(x => x.id === e.target.closest(".line").dataset.id); e.target.value = l.amount; } };
  }
  function meter() {
    const L = left(), over = L < 0;
    $("#bd-meter").innerHTML = `<div class="meter-top">
        <div class="meter-left" style="color:${over ? "var(--bad)" : L === 0 ? "var(--good)" : "var(--text)"}">${money(L)}</div>
        <div class="meter-sub">${over ? "over budget" : "left to budget"} · of ${money(job().net)}</div>
      </div>
      <div class="bar"><i class="c-save" style="width:${Math.min(100, (job().net - Math.max(L, 0)) / job().net * 100)}%"></i></div>`;
    const ready = !over && S.lines.length >= 3;
    bar(`<button class="btn btn-ghost" id="bd-back" aria-label="Back">←</button><button class="btn btn-primary" id="bd-next" ${ready ? "" : "disabled"}>${over ? "Over budget" : S.lines.length < 3 ? "Add a few buckets" : "Start the month"}</button>`);
    byId("bd-back").onclick = () => go("job");
    byId("bd-next").onclick = startMonth;
  }

  // ---------- 3. Month ----------
  let M;
  function startMonth() {
    const env = {}; S.lines.forEach(l => (env[l.id] = l.amount));
    if (left() > 0) env.left = left();
    const sits = shuffle([...shuffle(ROUTINE).slice(0, 2), ...shuffle(SURPRISE).slice(0, 2), pick(OPTIONAL), pick(INCOME)]);
    M = { env, sits, i: 0, borrowed: 0, skipped: 0, log: [] };
    go("month");
  }
  const nameOf = id => (id === "left" ? "Unbudgeted" : S.lines.find(l => l.id === id).name);

  function renderMonth() {
    const s = M.sits[M.i];
    const ids = Object.keys(M.env);
    app.innerHTML = `<section class="screen">
      <p class="eyebrow">${M.i + 1} of ${M.sits.length}</p>
      <div class="card event">
        <h2 class="ev-text">${s.text}</h2>
        <div class="ev-amt ${s.income ? "pos" : "neg"}">${s.income ? "+" : "−"}${money(s.amount)}</div>
        <p class="ev-q">${s.income ? "Which bucket should it go in?" : "Which bucket pays for it?"}</p>
        <div class="buckets">
          ${ids.map(id => { const short = !s.income && M.env[id] < s.amount; return `<button class="bucket" data-b="${id}" ${short ? "disabled" : ""}><span>${esc(nameOf(id))}</span><b>${money(M.env[id])}</b></button>`; }).join("")}
        </div>
        ${s.skip ? `<button class="btn btn-ghost btn-sm alt" id="bd-skip">Skip it</button>` : ""}
        ${!s.income && !s.skip && ids.every(id => M.env[id] < s.amount) ? `<button class="btn btn-ghost btn-sm alt" id="bd-borrow">No bucket has enough. Borrow it.</button>` : ""}
        <div id="bd-out"></div>
      </div>
    </section>`;
    bar(`<span class="hint">Tap a bucket</span>`);
    app.querySelectorAll("[data-b]").forEach(b => (b.onclick = () => {
      const id = b.dataset.b;
      M.env[id] += s.income ? s.amount : -s.amount;
      M.log.push(`${s.text} ${s.income ? "→" : "←"} ${nameOf(id)}`);
      b.classList.add("picked");
      b.querySelector("b").textContent = money(M.env[id]);
      done(s.income ? `Added to ${nameOf(id)}.` : id === "savings" ? "Paid from savings." : `Paid from ${nameOf(id)}.`);
    }));
    const sk = byId("bd-skip"); if (sk) sk.onclick = () => { M.skipped += s.amount; done("Skipped. You kept the money."); };
    const bw = byId("bd-borrow"); if (bw) bw.onclick = () => { M.borrowed += s.amount; done(`You owe your parents ${money(s.amount)}.`); };
  }
  function done(msg) {
    app.querySelectorAll(".bucket, .alt").forEach(b => (b.disabled = true));
    $("#bd-out").innerHTML = `<p class="out">${msg}</p>`;
    const last = M.i === M.sits.length - 1;
    bar(`<button class="btn btn-primary" id="bd-next">${last ? "See results" : "Next"}</button>`);
    byId("bd-next").onclick = () => { if (last) return go("results"); M.i++; renderMonth(); window.scrollTo(0, 0); };
  }

  // ---------- 4. Results ----------
  function renderResults() {
    const total = Object.values(M.env).reduce((a, b) => a + b, 0) - M.borrowed;
    const saved = M.env.savings;
    const planned = (S.lines.find(l => l.id === "savings") || {}).amount || 0;
    const note = M.borrowed ? "You had to borrow. A bigger emergency bucket would help."
      : saved < planned ? "Surprises came out of your savings."
      : "Your budget made it through the month.";
    app.innerHTML = `<section class="screen">
      <h1 class="title">End of the month</h1>
      <div class="card results">
        <div class="res-big"><span>Money left</span><b class="${total < 0 ? "neg" : ""}">${money(total)}</b></div>
        <div class="res-row"><div><span>Saved</span><b>${money(saved)}</b></div><div><span>Borrowed</span><b class="${M.borrowed ? "neg" : ""}">${money(M.borrowed)}</b></div></div>
        <p class="res-note">${note}</p>
      </div>
      <div class="card">
        <table class="pva"><thead><tr><th>Bucket</th><th>Planned</th><th>Left</th></tr></thead><tbody>
          ${S.lines.map(l => `<tr><td>${esc(l.name)}</td><td>${money(l.amount)}</td><td>${money(M.env[l.id])}</td></tr>`).join("")}
          ${M.env.left != null ? `<tr><td>Unbudgeted</td><td>${money(Math.max(0, left()))}</td><td>${money(M.env.left)}</td></tr>` : ""}
        </tbody></table>
      </div>
    </section>`;
    try { localStorage.setItem("mathlabs:budget", JSON.stringify({ done: true })); } catch (e) { /* ignore */ }
    bar(`<button class="btn btn-ghost" id="bd-edit">Change budget</button><button class="btn btn-primary" id="bd-new">New job</button>`);
    byId("bd-edit").onclick = () => go("build");
    byId("bd-new").onclick = () => { S = fresh(); go("job"); };
  }

  setSteps();
  render();
})();
