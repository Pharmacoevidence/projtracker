/* ============================================================
   Pharmacoevidence — Zanidatamab mBC HEOR Live Tracker
   Vanilla JS, no build step. Data lives in assets/data.js.

   Contents
     1. CONFIG            — passphrase hash + RAG thresholds (tunable)
     2. Passphrase gate   — SHA-256 via Web Crypto (+ pure-JS fallback)
     3. State             — cycle / block filter / table sort, persisted
     4. RAG engine        — block + programme status computed from data
     5. Renderers         — KPIs, block cards, SVG Gantt, feeds,
                            tables, budget bars, burn chart
     6. Tooltip           — one shared tooltip for the whole page
   ============================================================ */
(function () {
  "use strict";

  /* ---------------------------------------------------------- *
   * 1. CONFIG — the only things a maintainer normally touches  *
   * ---------------------------------------------------------- */
  var CONFIG = {
    // SHA-256 of the passphrase (never store the plaintext here).
    // Default passphrase: see README ("How to change the passphrase").
    passHashSHA256: "f7775bf729d2e7e046eb9508a83124fe85d6fce2960af45099b4935c9a3f2ea0",

    // RAG thresholds, in percentage points. All comparisons are
    // "gap" = (what should have happened) − (what has happened).
    thresholds: {
      scheduleAmberPts: 10, // elapsed% − complete% ≥ 10 → Amber
      scheduleRedPts: 25,   // elapsed% − complete% ≥ 25 → Red
      budgetAmberPts: 15    // spent% − complete% ≥ 15  → Amber
    },

    storagePrefix: "pceZaniTracker."
  };

  var DATA = window.PCE_DATA;
  var TOTAL_WEEKS = DATA.programme.totalWeeks;

  /* ---------------------------------------------------------- *
   * Small helpers                                              *
   * ---------------------------------------------------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function fmtK(v) { return "$" + v + "k"; }
  function pct(part, whole) { return whole ? Math.round((part / whole) * 100) : 0; }

  var STATUS_PILL = {
    "Delivered": "pill-green",
    "In progress": "pill-blue",
    "In review": "pill-teal",
    "Upcoming": "pill-upcoming",
    "Blocked": "pill-red",
    "Not started": "pill-grey"
  };
  var STATUS_RANK = { "Delivered": 0, "In review": 1, "In progress": 2, "Upcoming": 3, "Blocked": 4, "Not started": 5 };
  var RAG_LABEL = { green: "On track", amber: "Amber", red: "Red", grey: "Not started" };
  var RAG_RANK = { green: 0, amber: 1, red: 2 };

  /* ---------------------------------------------------------- *
   * 2. Passphrase gate                                         *
   * ---------------------------------------------------------- */
  function sha256Hex(str) {
    // Preferred path: Web Crypto (available on https, localhost and file://).
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return ("0" + b.toString(16)).slice(-2);
        }).join("");
      });
    }
    // Fallback: compact pure-JS SHA-256 (ASCII input), so the gate
    // still works if crypto.subtle is unavailable in some context.
    return Promise.resolve(sha256Ascii(str));
  }

  // Public-domain compact SHA-256 (geraintluff), ASCII-only input.
  function sha256Ascii(ascii) {
    function rightRotate(value, amount) { return (value >>> amount) | (value << (32 - amount)); }
    var maxWord = Math.pow(2, 32);
    var result = "";
    var i, j;
    var words = [];
    var asciiBitLength = ascii.length * 8;
    var hash = sha256Ascii.h = sha256Ascii.h || [];
    var k = sha256Ascii.k = sha256Ascii.k || [];
    var primeCounter = k.length;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while (ascii.length % 64 - 56) ascii += "\x00";
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return ""; // ASCII only
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ (~e & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  function initGate() {
    var gate = $("#gate"), app = $("#app");
    var form = $("#gateForm"), input = $("#gateInput"), err = $("#gateError");

    function unlock() {
      gate.hidden = true;
      gate.style.display = "none";
      app.hidden = false;
      renderAll(false);
    }

    // Already authenticated this session?
    var authed = false;
    try { authed = sessionStorage.getItem(CONFIG.storagePrefix + "auth") === "1"; } catch (e) { /* storage blocked */ }
    if (authed) { unlock(); return; }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var value = input.value.trim();
      sha256Hex(value).then(function (hex) {
        if (hex === CONFIG.passHashSHA256) {
          try { sessionStorage.setItem(CONFIG.storagePrefix + "auth", "1"); } catch (e) { /* ignore */ }
          err.hidden = true;
          unlock();
        } else {
          err.hidden = false;
          input.select();
          var card = $(".gate-card");
          card.classList.remove("gate-shake");
          void card.offsetWidth; // restart animation
          card.classList.add("gate-shake");
        }
      });
    });
  }

  /* ---------------------------------------------------------- *
   * 3. State (persisted)                                       *
   * ---------------------------------------------------------- */
  var state = {
    cycle: "current",
    filter: "all",           // "all" or a block id
    sortKey: "dueWeek",
    sortDir: 1
  };

  function loadState() {
    try {
      var c = localStorage.getItem(CONFIG.storagePrefix + "cycle");
      var f = localStorage.getItem(CONFIG.storagePrefix + "filter");
      if (c && DATA.cycles[c]) state.cycle = c;
      if (f && (f === "all" || DATA.cycles.current.blocks.some(function (b) { return b.id === f; }))) state.filter = f;
    } catch (e) { /* storage blocked — defaults stand */ }
  }
  function saveState() {
    try {
      localStorage.setItem(CONFIG.storagePrefix + "cycle", state.cycle);
      localStorage.setItem(CONFIG.storagePrefix + "filter", state.filter);
    } catch (e) { /* ignore */ }
  }
  function cycle() { return DATA.cycles[state.cycle]; }
  function blockById(id) {
    return cycle().blocks.filter(function (b) { return b.id === id; })[0] || null;
  }

  /* ---------------------------------------------------------- *
   * 4. RAG engine — status is computed, never hand-set         *
   * ---------------------------------------------------------- */
  function worstRag(a, b) { return RAG_RANK[b] > RAG_RANK[a] ? b : a; }

  function computeBlockRag(block, snap) {
    var t = CONFIG.thresholds;
    var dur = block.endWeek - block.startWeek;
    var elapsedPct = Math.round(clamp((snap.week - block.startWeek) / dur, 0, 1) * 100);
    var spentPct = pct(block.spentK, block.budgetK);
    var schedGap = elapsedPct - block.complete; // + = behind schedule
    var budGap = spentPct - block.complete;     // + = burning ahead of progress
    var blocked = snap.deliverables.filter(function (d) { return d.block === block.id && d.status === "Blocked"; });

    // Not yet due to start → grey, no judgement
    if (snap.week < block.startWeek && block.complete === 0) {
      return {
        level: "grey", label: RAG_LABEL.grey, reasons: ["Planned start W" + block.startWeek],
        elapsedPct: 0, spentPct: spentPct, schedGap: 0, budGap: 0,
        logic: "Auto-computed status\nBlock starts W" + block.startWeek + " — before its planned window, so no schedule or budget judgement is made."
      };
    }

    var level = "green";
    var reasons = [];
    if (schedGap >= t.scheduleRedPts) {
      level = "red";
      reasons.push("Schedule " + schedGap + " pts behind plan");
    } else if (schedGap >= t.scheduleAmberPts) {
      level = worstRag(level, "amber");
      reasons.push("Schedule " + schedGap + " pts behind plan");
    }
    if (budGap >= t.budgetAmberPts) {
      level = worstRag(level, "amber");
      reasons.push("Spend running " + budGap + " pts ahead of progress");
    }
    if (blocked.length) {
      level = worstRag(level, "amber"); // a hard dependency forces at least Amber
      reasons.push(blocked[0].name + " gated by " + blocked[0].blockedBy);
    }
    if (!reasons.length) reasons.push("Schedule and budget within tolerance");

    var logic =
      "Auto-computed status — " + RAG_LABEL[level].toUpperCase() +
      "\nSchedule: " + elapsedPct + "% of window elapsed vs " + block.complete + "% complete (gap " +
      (schedGap >= 0 ? "+" : "") + schedGap + " pts; Amber ≥ +" + t.scheduleAmberPts + ", Red ≥ +" + t.scheduleRedPts + ")" +
      "\nBudget: " + spentPct + "% spent vs " + block.complete + "% complete (gap " +
      (budGap >= 0 ? "+" : "") + budGap + " pts; Amber ≥ +" + t.budgetAmberPts + ")" +
      (blocked.length
        ? "\nDependency: " + blocked[0].name + " blocked by " + blocked[0].blockedBy + " → forces at least Amber"
        : "\nDependency: none flagged");

    return {
      level: level, label: RAG_LABEL[level], reasons: reasons,
      elapsedPct: elapsedPct, spentPct: spentPct, schedGap: schedGap, budGap: budGap,
      logic: logic
    };
  }

  function computeProgrammeRag(snap) {
    var worst = { level: "green", reason: "All blocks within tolerance", block: null };
    snap.blocks.forEach(function (b) {
      var r = computeBlockRag(b, snap);
      if (r.level === "grey") return; // not-started blocks are not material
      if (RAG_RANK[r.level] > RAG_RANK[worst.level]) {
        worst = { level: r.level, reason: b.short + ": " + r.reasons[0], block: b };
      }
    });
    return worst;
  }

  /* Programme roll-ups used by the KPI strip */
  function programmeStats(snap) {
    var totBudget = 0, totSpent = 0, weighted = 0;
    snap.blocks.forEach(function (b) {
      totBudget += b.budgetK; totSpent += b.spentK;
      weighted += b.complete * b.budgetK;
    });
    var deliv = snap.deliverables;
    var delivered = deliv.filter(function (d) { return d.status === "Delivered"; }).length;
    var inFlight = deliv.filter(function (d) { return d.status === "In progress"; }).length;
    var inReview = deliv.filter(function (d) { return d.status === "In review"; }).length;
    var clientMs = snap.milestones.filter(function (m) { return m.type === "client"; });
    var msHit = clientMs.filter(function (m) { return m.done; }).length;
    var nextMs = clientMs.filter(function (m) { return !m.done; }).sort(function (a, b) { return a.week - b.week; })[0];
    var openRisks = snap.risks.filter(function (r) { return r.status === "Open"; });
    var watchRisks = snap.risks.filter(function (r) { return r.status === "Watch"; });
    return {
      totBudget: totBudget, totSpent: totSpent,
      budgetPct: pct(totSpent, totBudget),
      progressPct: Math.round(weighted / totBudget),
      delivered: delivered, delivTotal: deliv.length, inFlight: inFlight, inReview: inReview,
      msHit: msHit, msTotal: clientMs.length, nextMs: nextMs,
      openRisks: openRisks, watchRisks: watchRisks,
      redOpen: openRisks.filter(function (r) { return r.severity === "red"; }).length,
      amberOpen: openRisks.filter(function (r) { return r.severity === "amber"; }).length
    };
  }

  /* ---------------------------------------------------------- *
   * 6. Shared tooltip (declared early — renderers use it)      *
   * ---------------------------------------------------------- */
  var tipEl = null;
  function showTip(text, x, y) {
    if (!tipEl) tipEl = $("#tooltip");
    tipEl.textContent = text;
    tipEl.hidden = false;
    moveTip(x, y);
  }
  function moveTip(x, y) {
    if (!tipEl || tipEl.hidden) return;
    var pad = 14;
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var left = x + pad, top = y + pad;
    if (left + w > window.innerWidth - 8) left = x - w - pad;
    if (top + h > window.innerHeight - 8) top = y - h - pad;
    tipEl.style.left = Math.max(6, left) + "px";
    tipEl.style.top = Math.max(6, top) + "px";
  }
  function hideTip() { if (tipEl) tipEl.hidden = true; }
  function bindTip(node, textFn) {
    node.addEventListener("mouseenter", function (ev) { showTip(textFn(), ev.clientX, ev.clientY); });
    node.addEventListener("mousemove", function (ev) { moveTip(ev.clientX, ev.clientY); });
    node.addEventListener("mouseleave", hideTip);
  }

  /* ---------------------------------------------------------- *
   * 5. Renderers                                               *
   * ---------------------------------------------------------- */

  /* --- 5a. KPI strip --- */
  function renderKPIs() {
    var snap = cycle();
    var s = programmeStats(snap);
    var prog = computeProgrammeRag(snap);
    var strip = $("#kpiStrip");
    strip.innerHTML = "";

    var progLogic = "Programme RAG = worst computed status across active blocks.\n" +
      "Driver — " + prog.reason + "\n" +
      "Each block: schedule gap (elapsed% − complete%), budget gap (spent% − complete%), and dependency flags. Thresholds: Amber ≥ +" +
      CONFIG.thresholds.scheduleAmberPts + " pts schedule or +" + CONFIG.thresholds.budgetAmberPts +
      " pts budget; Red ≥ +" + CONFIG.thresholds.scheduleRedPts + " pts. A blocked deliverable forces at least Amber.";

    var cards = [
      {
        label: "Overall progress", accent: "var(--teal)",
        value: s.progressPct + "%", bar: s.progressPct,
        sub: "Budget-weighted across 5 blocks",
        tip: "Weighted average of block % complete, weighted by block budget. Simulated data."
      },
      {
        label: "Schedule", accent: "var(--" + (prog.level === "green" ? "green" : prog.level === "amber" ? "amber" : "red") + ")",
        value: RAG_LABEL[prog.level].toUpperCase(), ragClass: "kpi-rag-" + prog.level,
        sub: prog.reason,
        tip: progLogic
      },
      {
        label: "Budget used", accent: "var(--blue)",
        value: s.budgetPct + "%", bar: s.budgetPct,
        sub: fmtK(s.totSpent) + " of " + fmtK(s.totBudget) + " committed",
        tip: "Cumulative spend vs total programme budget across all blocks. Reconciles with the budget-by-block and burn charts below. Simulated figures."
      },
      {
        label: "Deliverables", accent: "var(--navy)",
        value: s.delivered + '<span class="kpi-of"> / ' + s.delivTotal + "</span>",
        html: true,
        sub: s.inFlight + " in progress · " + s.inReview + " in review",
        tip: "Client-facing deliverables delivered vs total planned across the 52-week programme."
      },
      {
        label: "Milestones", accent: "var(--gold)",
        value: s.msHit + '<span class="kpi-of"> / ' + s.msTotal + "</span>",
        html: true,
        sub: s.nextMs ? "Next: " + s.nextMs.label + " (W" + s.nextMs.week + ")" : "All milestones hit",
        tip: "Client milestones hit vs planned (diamonds on the timeline). Excludes the external EmpowHER-303 readout dependency marker."
      },
      {
        label: "Open risks", accent: s.redOpen ? "var(--red)" : "var(--amber)",
        value: String(s.openRisks.length),
        sub: s.redOpen + " red · " + s.amberOpen + " amber · " + s.watchRisks.length + " on watch",
        tip: "Open items on the live risk register (watch items tracked separately, closed items excluded). Full register in the detail section."
      }
    ];

    cards.forEach(function (c) {
      var card = el("div", "kpi");
      card.style.setProperty("--kpi-accent", c.accent);
      var lab = el("div", "kpi-label", c.label);
      var dot = el("span", "info-dot", "i");
      dot.setAttribute("aria-label", "How this is computed");
      bindTip(dot, function () { return c.tip; });
      lab.appendChild(dot);
      card.appendChild(lab);
      var val = el("div", "kpi-value" + (c.ragClass ? " " + c.ragClass : ""));
      if (c.html) val.innerHTML = c.value; else val.textContent = c.value;
      card.appendChild(val);
      card.appendChild(el("div", "kpi-sub", c.sub));
      if (c.bar !== undefined) {
        var bar = el("div", "kpi-bar");
        var fill = el("div", "kpi-bar-fill");
        fill.style.width = clamp(c.bar, 0, 100) + "%";
        bar.appendChild(fill);
        card.appendChild(bar);
      }
      strip.appendChild(card);
    });
  }

  /* --- 5b. Block cards --- */
  function renderBlockCards() {
    var snap = cycle();
    var wrap = $("#blockCards");
    wrap.innerHTML = "";
    snap.blocks.forEach(function (b) {
      var rag = computeBlockRag(b, snap);
      var card = el("button", "block-card" + (state.filter === b.id ? " active" : ""));
      card.type = "button";
      card.setAttribute("aria-pressed", state.filter === b.id ? "true" : "false");

      var top = el("div", "bc-top");
      top.appendChild(el("span", "rag-dot rag-" + rag.level));
      top.appendChild(el("span", "bc-name", b.name));
      var pill = el("span", "pill bc-pill " + (rag.level === "green" ? "pill-green" : rag.level === "amber" ? "pill-amber" : rag.level === "red" ? "pill-red" : "pill-grey"), rag.label);
      top.appendChild(pill);
      card.appendChild(top);

      var prog = el("div", "bc-progress");
      var bar = el("div", "bc-bar");
      var fill = el("div", "bc-bar-fill");
      fill.style.width = b.complete + "%";
      fill.style.background = b.color;
      bar.appendChild(fill);
      prog.appendChild(bar);
      prog.appendChild(el("span", "bc-pct", b.complete + "%"));
      card.appendChild(prog);

      var next = nextDeliverableFor(b.id, snap);
      var nextLine = el("div", "bc-next");
      if (next) {
        nextLine.innerHTML = "Next: <strong></strong>";
        nextLine.querySelector("strong").textContent = next.name + " · W" + next.dueWeek;
      } else {
        nextLine.textContent = "All deliverables complete";
      }
      card.appendChild(nextLine);

      bindTip(card, function () { return rag.logic; });
      card.addEventListener("click", function () {
        setFilter(state.filter === b.id ? "all" : b.id);
      });
      wrap.appendChild(card);
    });
  }

  function nextDeliverableFor(blockId, snap) {
    return snap.deliverables
      .filter(function (d) { return d.block === blockId && d.status !== "Delivered"; })
      .sort(function (a, b) { return a.dueWeek - b.dueWeek || STATUS_RANK[a.status] - STATUS_RANK[b.status]; })[0] || null;
  }

  /* --- 5c. SVG Gantt (no chart library — always renders) --- */
  function renderGantt() {
    var snap = cycle();
    var wrap = $("#ganttWrap");
    wrap.innerHTML = "";

    var W = 920, mLeft = 100, mRight = 16, mTop = 26, rowH = 42, barH = 16;
    var rows = snap.blocks.length;
    var plotH = rows * rowH;
    var H = mTop + plotH + 10;
    var plotW = W - mLeft - mRight;
    function x(week) { return mLeft + (week / TOTAL_WEEKS) * plotW; }

    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Programme timeline Gantt chart" });

    // Vertical gridlines + week labels every 4 weeks
    for (var wk = 0; wk <= TOTAL_WEEKS; wk += 4) {
      svg.appendChild(svgEl("line", { x1: x(wk), y1: mTop - 4, x2: x(wk), y2: mTop + plotH, stroke: "#EDF1F6", "stroke-width": 1 }));
      if (wk > 0) {
        var lbl = svgEl("text", { x: x(wk), y: mTop - 10, "text-anchor": "middle", "font-size": 10, fill: "#9AA6B2" });
        lbl.textContent = "W" + wk;
        svg.appendChild(lbl);
      }
    }

    // Block rows
    snap.blocks.forEach(function (b, i) {
      var rag = computeBlockRag(b, snap);
      var cy = mTop + i * rowH + rowH / 2;
      var g = svgEl("g", { "class": "gantt-bar" });

      // Row label + RAG dot
      var dot = svgEl("circle", { cx: 12, cy: cy, r: 4.5, fill: ragColor(rag.level) });
      svg.appendChild(dot);
      var label = svgEl("text", { x: 22, y: cy + 3.5, "font-size": 11.5, "font-weight": 700, fill: "#0B2447" });
      label.textContent = b.short;
      svg.appendChild(label);

      var bx = x(b.startWeek - 1), bw = Math.max(4, x(b.endWeek) - bx);
      // Planned window (track)
      g.appendChild(svgEl("rect", {
        "class": "g-track", x: bx, y: cy - barH / 2, width: bw, height: barH,
        rx: barH / 2, fill: "#DFE7F0", stroke: "#CBD8E4", "stroke-width": 1
      }));
      // Progress fill
      if (b.complete > 0) {
        g.appendChild(svgEl("rect", {
          x: bx, y: cy - barH / 2, width: Math.max(barH, bw * b.complete / 100), height: barH,
          rx: barH / 2, fill: b.color
        }));
      }
      // Invisible fat hit-target so hover is easy
      var hit = svgEl("rect", { x: bx - 4, y: cy - rowH / 2 + 2, width: bw + 8, height: rowH - 4, fill: "transparent" });
      g.appendChild(hit);

      bindTip(g, function () {
        var next = nextDeliverableFor(b.id, snap);
        return b.name +
          "\nWindow: W" + b.startWeek + "–W" + b.endWeek + " · Progress: " + b.complete + "%" +
          "\nStatus: " + rag.label + " — " + rag.reasons[0] +
          (next ? "\nNext: " + next.name + " (W" + next.dueWeek + ")" : "\nAll deliverables complete") +
          "\nClick to filter the detail section";
      });
      g.addEventListener("click", function () { setFilter(state.filter === b.id ? "all" : b.id); });
      svg.appendChild(g);
    });

    // Milestone diamonds (drawn after bars so they sit on top)
    snap.milestones.forEach(function (m) {
      var i = snap.blocks.map(function (b) { return b.id; }).indexOf(m.block);
      if (i < 0) return;
      var cy = mTop + i * rowH + rowH / 2;
      var cx = x(m.week);
      var r = 6;
      var pts = cx + "," + (cy - r) + " " + (cx + r) + "," + cy + " " + cx + "," + (cy + r) + " " + (cx - r) + "," + cy;
      var isDep = m.type === "dependency";
      var d = svgEl("polygon", {
        points: pts,
        fill: isDep ? "#FFFFFF" : (m.done ? "#D4A017" : "#FFFFFF"),
        stroke: isDep ? "#C0392B" : "#D4A017",
        "stroke-width": 2,
        "class": "gantt-bar"
      });
      // White halo so diamonds separate cleanly from bar fills
      var halo = svgEl("polygon", { points: pts, fill: "none", stroke: "#FFFFFF", "stroke-width": 5 });
      svg.appendChild(halo);
      bindTip(d, function () {
        return m.label +
          "\nWeek " + m.week + " · " + (blockById(m.block) ? blockById(m.block).short : "") +
          "\n" + (isDep ? "External dependency — gates the full ITC" : (m.done ? "Delivered ✓" : "Upcoming"));
      });
      svg.appendChild(d);
    });

    // Today line
    var tx = x(snap.week);
    svg.appendChild(svgEl("line", { x1: tx, y1: mTop - 4, x2: tx, y2: mTop + plotH, stroke: "#C0392B", "stroke-width": 1.8 }));
    var todayLbl = svgEl("text", {
      x: tx, y: mTop + plotH + 8, "text-anchor": "middle",
      "font-size": 10, "font-weight": 700, fill: "#C0392B"
    });
    todayLbl.textContent = "TODAY · W" + snap.week;
    // keep the label on-canvas near edges
    if (tx < 40) todayLbl.setAttribute("text-anchor", "start");
    if (tx > W - 40) todayLbl.setAttribute("text-anchor", "end");
    svg.appendChild(todayLbl);

    wrap.appendChild(svg);
  }

  function ragColor(level) {
    return { green: "#2E9E5B", amber: "#E0A030", red: "#C0392B", grey: "#9AA6B2" }[level];
  }

  /* --- 5d. Next deliverables feed + risk flags --- */
  function renderFeeds() {
    var snap = cycle();
    var feed = $("#nextFeed");
    feed.innerHTML = "";
    var upcoming = snap.deliverables
      .filter(function (d) { return ["In progress", "In review", "Upcoming"].indexOf(d.status) >= 0; })
      .sort(function (a, b) { return a.dueWeek - b.dueWeek || STATUS_RANK[a.status] - STATUS_RANK[b.status]; })
      .slice(0, 7);
    upcoming.forEach(function (d) {
      var li = el("li", "feed-item");
      li.appendChild(el("span", "feed-week", "W" + d.dueWeek));
      var main = el("div", "feed-main");
      main.appendChild(el("div", "feed-title", d.name));
      var blk = blockById(d.block);
      main.appendChild(el("div", "feed-meta", (blk ? blk.short : d.block) + " · " + d.owner));
      li.appendChild(main);
      li.appendChild(el("span", "pill feed-pill " + STATUS_PILL[d.status], d.status));
      feed.appendChild(li);
    });
    if (!upcoming.length) feed.appendChild(el("li", "feed-empty", "No upcoming deliverables in this window."));

    var flags = $("#riskFlags");
    flags.innerHTML = "";
    var open = snap.risks.filter(function (r) {
      return r.status !== "Closed" && (r.severity === "red" || r.severity === "amber");
    });
    open.forEach(function (r) {
      var li = el("li", "feed-item");
      li.appendChild(el("span", "rag-dot rag-" + r.severity));
      var main = el("div", "feed-main");
      main.appendChild(el("div", "feed-title", r.risk));
      main.appendChild(el("div", "feed-meta", "Mitigation: " + r.mitigation));
      li.appendChild(main);
      var blk = blockById(r.block);
      li.appendChild(el("span", "pill feed-pill " + (r.severity === "red" ? "pill-red" : "pill-amber"), (blk ? blk.short : r.block)));
      flags.appendChild(li);
    });
    if (!open.length) flags.appendChild(el("li", "feed-empty", "No open red or amber risks this cycle."));
  }

  /* --- 5e. Deliverables table (sortable, filterable) --- */
  function renderDelivTable() {
    var snap = cycle();
    var body = $("#delivBody");
    body.innerHTML = "";
    var blockShort = {};
    snap.blocks.forEach(function (b) { blockShort[b.id] = b.short; });

    var rows = snap.deliverables.filter(function (d) {
      return state.filter === "all" || d.block === state.filter;
    });
    rows.sort(function (a, b) {
      var k = state.sortKey, va, vb;
      if (k === "status") { va = STATUS_RANK[a.status]; vb = STATUS_RANK[b.status]; }
      else if (k === "block") { va = a.block; vb = b.block; }
      else { va = a[k]; vb = b[k]; }
      if (va < vb) return -1 * state.sortDir;
      if (va > vb) return 1 * state.sortDir;
      return a.dueWeek - b.dueWeek;
    });

    rows.forEach(function (d) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", "td-block", blockShort[d.block] || d.block));
      var nameTd = el("td", "td-name", d.name);
      if (d.gate) {
        var g = el("span", "td-gate", d.gate);
        nameTd.appendChild(g);
      }
      tr.appendChild(nameTd);
      var stTd = document.createElement("td");
      var pill = el("span", "pill " + STATUS_PILL[d.status], d.status);
      if (d.blockedBy) bindTip(pill, function () { return "Blocked by " + d.blockedBy; });
      stTd.appendChild(pill);
      tr.appendChild(stTd);
      var pcTd = el("td", "num");
      var mini = el("span", "mini-bar");
      var track = el("span", "mini-track");
      var fill = el("span", "mini-fill");
      fill.style.width = d.complete + "%";
      track.appendChild(fill);
      mini.appendChild(track);
      mini.appendChild(el("span", "", d.complete + "%"));
      pcTd.appendChild(mini);
      tr.appendChild(pcTd);
      tr.appendChild(el("td", "num", "W" + d.dueWeek));
      tr.appendChild(el("td", "", d.owner));
      body.appendChild(tr);
    });

    // Sort indicators
    $all("#delivTable th[data-sort]").forEach(function (th) {
      var base = th.textContent.replace(/[▲▼]\s*$/, "").trim();
      th.innerHTML = "";
      th.appendChild(document.createTextNode(base));
      if (th.getAttribute("data-sort") === state.sortKey) {
        th.appendChild(el("span", "sort-arrow", state.sortDir === 1 ? "▲" : "▼"));
      }
    });
  }

  /* --- 5f. Risk register --- */
  function renderRiskTable() {
    var snap = cycle();
    var body = $("#riskBody");
    body.innerHTML = "";
    var blockShort = {};
    snap.blocks.forEach(function (b) { blockShort[b.id] = b.short; });
    var rows = snap.risks.filter(function (r) {
      return state.filter === "all" || r.block === state.filter;
    });
    rows.forEach(function (r) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", "td-name", r.risk));
      tr.appendChild(el("td", "td-block", blockShort[r.block] || r.block));
      var sevTd = document.createElement("td");
      var sev = el("span", "sev-cell");
      sev.appendChild(el("span", "rag-dot rag-" + r.severity));
      sev.appendChild(document.createTextNode(r.severity.charAt(0).toUpperCase() + r.severity.slice(1)));
      sevTd.appendChild(sev);
      tr.appendChild(sevTd);
      tr.appendChild(el("td", "", r.mitigation));
      var stTd = document.createElement("td");
      stTd.appendChild(el("span", "pill " + (r.status === "Open" ? "pill-amber" : r.status === "Watch" ? "pill-blue" : "pill-green"), r.status));
      tr.appendChild(stTd);
      body.appendChild(tr);
    });
    if (!rows.length) {
      var tr = document.createElement("tr");
      var td = el("td", "", "No risks recorded for this block.");
      td.colSpan = 5;
      td.style.color = "var(--grey)";
      td.style.fontStyle = "italic";
      tr.appendChild(td);
      body.appendChild(tr);
    }
  }

  /* --- 5g. Budget bars + burn chart --- */
  function renderBudget() {
    var snap = cycle();
    var wrap = $("#budgetBars");
    wrap.innerHTML = "";
    var maxBudget = Math.max.apply(null, snap.blocks.map(function (b) { return b.budgetK; }));
    var totB = 0, totS = 0;

    snap.blocks.forEach(function (b) {
      totB += b.budgetK; totS += b.spentK;
      var row = el("div", "bb-row" + (state.filter !== "all" && state.filter !== b.id ? " dimmed" : ""));
      var head = el("div", "bb-head");
      head.appendChild(el("span", "bb-name", b.short));
      var fig = el("span", "bb-fig");
      fig.innerHTML = "<strong>" + fmtK(b.spentK) + "</strong> of " + fmtK(b.budgetK) + " · " + pct(b.spentK, b.budgetK) + "%";
      head.appendChild(fig);
      row.appendChild(head);
      var track = el("div", "bb-track");
      track.style.width = Math.round(b.budgetK / maxBudget * 100) + "%";
      var fill = el("div", "bb-fill" + (b.spentK / b.budgetK * 100 - b.complete >= CONFIG.thresholds.budgetAmberPts ? " bb-over" : ""));
      fill.style.width = pct(b.spentK, b.budgetK) + "%";
      track.appendChild(fill);
      row.appendChild(track);
      var rag = computeBlockRag(b, snap);
      bindTip(row, function () {
        return b.name + "\nAllocated " + fmtK(b.budgetK) + " · Spent " + fmtK(b.spentK) + " (" + pct(b.spentK, b.budgetK) + "%)" +
          "\nProgress " + b.complete + "% — budget gap " + (rag.budGap >= 0 ? "+" : "") + rag.budGap + " pts (Amber ≥ +" + CONFIG.thresholds.budgetAmberPts + ")";
      });
      wrap.appendChild(row);
    });

    var total = el("div", "budget-total");
    total.innerHTML = "<span>Programme total</span><span><strong>" + fmtK(totS) + "</strong> of <strong>" + fmtK(totB) + "</strong> · " + pct(totS, totB) + "% used</span>";
    wrap.appendChild(total);

    $("#budgetHint").textContent = state.filter === "all"
      ? "Allocated vs spent (USD, simulated)"
      : "Highlighting " + (blockById(state.filter) ? blockById(state.filter).short : "") + " — other blocks dimmed";

    renderBurn(snap);
  }

  var burnChart = null;
  function renderBurn(snap) {
    var canvas = $("#burnChart");
    var fallback = $("#burnFallback");

    if (window.Chart) {
      canvas.hidden = false;
      fallback.hidden = true;
      if (burnChart) { burnChart.destroy(); burnChart = null; }
      var todayWeek = snap.week;
      // Small inline plugin: red "today" line, consistent with the Gantt
      var todayLine = {
        id: "todayLine",
        afterDatasetsDraw: function (chart) {
          var xs = chart.scales.x, ys = chart.scales.y;
          if (!xs || !ys) return;
          var px = xs.getPixelForValue(todayWeek);
          var ctx = chart.ctx;
          ctx.save();
          ctx.strokeStyle = "#C0392B";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px, ys.top);
          ctx.lineTo(px, ys.bottom);
          ctx.stroke();
          ctx.restore();
        }
      };
      burnChart = new Chart(canvas.getContext("2d"), {
        type: "line",
        data: {
          datasets: [
            {
              label: "Planned",
              data: snap.burn.planned.map(function (p) { return { x: p.w, y: p.v }; }),
              borderColor: "#9AA6B2", backgroundColor: "#9AA6B2",
              borderDash: [5, 4], borderWidth: 2, pointRadius: 0, pointHitRadius: 8, tension: 0.25
            },
            {
              label: "Actual",
              data: snap.burn.actual.map(function (p) { return { x: p.w, y: p.v }; }),
              borderColor: "#0F7D74", backgroundColor: "#0F7D74",
              borderWidth: 2.5, pointRadius: 0, pointHitRadius: 8, tension: 0.25
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 300 },
          interaction: { mode: "nearest", intersect: false },
          plugins: {
            legend: { labels: { boxWidth: 18, boxHeight: 3, font: { size: 11 }, color: "#6B7A8A" } },
            tooltip: {
              backgroundColor: "#0B2447", titleFont: { size: 12 }, bodyFont: { size: 12 },
              callbacks: {
                title: function (items) { return "Week " + items[0].parsed.x; },
                label: function (item) { return item.dataset.label + ": $" + item.parsed.y + "k"; }
              }
            }
          },
          scales: {
            x: {
              type: "linear", min: 0, max: TOTAL_WEEKS,
              ticks: { stepSize: 8, callback: function (v) { return "W" + v; }, font: { size: 10 }, color: "#9AA6B2" },
              grid: { color: "#EDF1F6" }
            },
            y: {
              min: 0,
              ticks: { callback: function (v) { return "$" + v + "k"; }, font: { size: 10 }, color: "#9AA6B2" },
              grid: { color: "#EDF1F6" }
            }
          }
        }
      });
    } else {
      // CDN unavailable → hand-drawn SVG fallback so nothing is blank
      canvas.hidden = true;
      fallback.hidden = false;
      fallback.innerHTML = "";
      var W = 460, H = 170, mL = 40, mR = 10, mT = 10, mB = 22;
      var maxV = 800;
      function fx(w) { return mL + (w / TOTAL_WEEKS) * (W - mL - mR); }
      function fy(v) { return mT + (1 - v / maxV) * (H - mT - mB); }
      var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Planned vs actual cumulative spend" });
      [0, 200, 400, 600, 800].forEach(function (v) {
        svg.appendChild(svgEl("line", { x1: mL, y1: fy(v), x2: W - mR, y2: fy(v), stroke: "#EDF1F6" }));
        var t = svgEl("text", { x: mL - 5, y: fy(v) + 3, "text-anchor": "end", "font-size": 9, fill: "#9AA6B2" });
        t.textContent = "$" + v + "k";
        svg.appendChild(t);
      });
      [0, 8, 16, 24, 32, 40, 48].forEach(function (w) {
        var t = svgEl("text", { x: fx(w), y: H - 6, "text-anchor": "middle", "font-size": 9, fill: "#9AA6B2" });
        t.textContent = "W" + w;
        svg.appendChild(t);
      });
      function poly(points, color, dash) {
        var attrs = {
          points: points.map(function (p) { return fx(p.w) + "," + fy(p.v); }).join(" "),
          fill: "none", stroke: color, "stroke-width": 2
        };
        if (dash) attrs["stroke-dasharray"] = "5 4";
        return svgEl("polyline", attrs);
      }
      svg.appendChild(poly(snap.burn.planned, "#9AA6B2", true));
      svg.appendChild(poly(snap.burn.actual, "#0F7D74", false));
      svg.appendChild(svgEl("line", { x1: fx(snap.week), y1: mT, x2: fx(snap.week), y2: H - mB, stroke: "#C0392B", "stroke-width": 1.5 }));
      fallback.appendChild(svg);
      var note = el("div", "burn-note", "Grey dashed = planned · teal = actual · red = today. (Chart library unavailable — simplified view.)");
      fallback.appendChild(note);
    }
  }

  /* --- 5h. Header chips + filter controls --- */
  function renderHeader() {
    var snap = cycle();
    $("#weekChip").textContent = "WEEK " + snap.week + " OF " + TOTAL_WEEKS;
    $("#updatedChip").textContent = "Last updated " + snap.lastUpdated;
    $("#cycleSelect").value = state.cycle;
  }

  function renderFilterControls() {
    var sel = $("#blockFilter");
    // (Re)populate options once per render — block list is stable across cycles
    var snap = cycle();
    sel.innerHTML = "";
    var optAll = el("option", "", "All blocks");
    optAll.value = "all";
    sel.appendChild(optAll);
    snap.blocks.forEach(function (b) {
      var o = el("option", "", b.name);
      o.value = b.id;
      sel.appendChild(o);
    });
    sel.value = state.filter;
    $("#clearFilter").hidden = state.filter === "all";
  }

  /* ---------------------------------------------------------- *
   * Orchestration                                              *
   * ---------------------------------------------------------- */
  function renderAll(withTransition) {
    var main = $("#mainContent");
    var doRender = function () {
      renderHeader();
      renderKPIs();
      renderBlockCards();
      renderGantt();
      renderFeeds();
      renderFilterControls();
      renderDelivTable();
      renderRiskTable();
      renderBudget();
      main.classList.remove("swapping");
    };
    if (withTransition) {
      main.classList.add("swapping");
      window.setTimeout(doRender, 170);
    } else {
      doRender();
    }
  }

  function setFilter(f) {
    state.filter = f;
    saveState();
    hideTip();
    // Only the parts affected by the filter re-render (calm, instant)
    renderBlockCards();
    renderFilterControls();
    renderDelivTable();
    renderRiskTable();
    renderBudget();
  }

  function setCycle(c) {
    if (!DATA.cycles[c]) c = "current";
    state.cycle = c;
    saveState();
    hideTip();
    renderAll(true);
  }

  function initControls() {
    $("#cycleSelect").addEventListener("change", function (ev) { setCycle(ev.target.value); });
    $("#blockFilter").addEventListener("change", function (ev) { setFilter(ev.target.value); });
    $("#clearFilter").addEventListener("click", function () { setFilter("all"); });
    $("#resetBtn").addEventListener("click", function () {
      state.filter = "all";
      state.sortKey = "dueWeek";
      state.sortDir = 1;
      state.cycle = "current";
      try {
        localStorage.removeItem(CONFIG.storagePrefix + "cycle");
        localStorage.removeItem(CONFIG.storagePrefix + "filter");
      } catch (e) { /* ignore */ }
      hideTip();
      renderAll(true);
    });
    $all("#delivTable th[data-sort]").forEach(function (th) {
      th.addEventListener("click", function () {
        var k = th.getAttribute("data-sort");
        if (state.sortKey === k) state.sortDir = -state.sortDir;
        else { state.sortKey = k; state.sortDir = 1; }
        renderDelivTable();
      });
    });
  }

  /* ---------------------------------------------------------- *
   * Boot                                                       *
   * ---------------------------------------------------------- */
  loadState();
  initControls();
  initGate();
})();
