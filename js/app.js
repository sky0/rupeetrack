(() => {
  "use strict";

  const {
    PAYMENT_METHODS, PM_META, CATEGORIES, CAT_MAP, SAMPLE_VOICE_PHRASES,
    detectCategory, parseVoiceExpense, parseVoiceExpenses, toISODate, addDays, todayISO
  } = window.RupeeData;

  const parseISODate = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const fmtINR = (n) => "₹" + (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const fmtCompact = (n) => {
    const v = Math.abs(Number(n) || 0);
    if (v >= 100000) return "₹" + (v / 100000).toFixed(1) + "L";
    if (v >= 1000) return "₹" + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + "k";
    return "₹" + Math.round(v);
  };
  const fmtFriendly = (iso) => {
    if (iso === todayISO()) return "Today";
    if (iso === toISODate(addDays(new Date(), -1))) return "Yesterday";
    return parseISODate(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  };
  const fmtShort = (iso) => parseISODate(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const catSVG = (id, sz = 16) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${(CAT_MAP[id] || CAT_MAP.Other).icon}"/></svg>`;
  const genId = () => "exp_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);

  let state = {
    tab: "dashboard",
    range: "month",
    granularity: "day",
    expenses: [],
    settings: { ...window.DEFAULT_SETTINGS },
    filters: { search: "", pm: "ALL", cat: "ALL", sort: "date_desc" },
    form: { entryMode: "manual", paymentMethod: "UPI", category: "Food" },
    recognition: null,
    isListening: false,
    micSessionId: 0,
    micMaxTimer: null,
    micSilenceTimer: null,
    micAbortFallback: null,
    micTranscript: "",
    voiceBatch: [],
    consecutiveNoSpeech: 0,
    toastTimer: null
  };

  function getBounds(range) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === "today") {
      const iso = toISODate(today), yIso = toISODate(addDays(today, -1));
      return { start: iso, end: iso, prevStart: yIso, prevEnd: yIso, days: 1, label: "Today" };
    }
    if (range === "7d") {
      return {
        start: toISODate(addDays(today, -6)), end: toISODate(today),
        prevStart: toISODate(addDays(today, -13)), prevEnd: toISODate(addDays(today, -7)),
        days: 7, label: "Last 7 Days"
      };
    }
    if (range === "month") {
      const prevEndDay = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate());
      return {
        start: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), end: toISODate(today),
        prevStart: toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        prevEnd: toISODate(new Date(now.getFullYear(), now.getMonth() - 1, prevEndDay)),
        days: Math.max(1, now.getDate()),
        label: now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
      };
    }
    if (range === "last_month") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      return {
        start: toISODate(first), end: toISODate(last),
        prevStart: toISODate(new Date(now.getFullYear(), now.getMonth() - 2, 1)),
        prevEnd: toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 0)),
        days: last.getDate(),
        label: first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
      };
    }
    const dates = state.expenses.map((e) => e.date).sort();
    const start = dates[0] || todayISO(), end = todayISO();
    const days = Math.max(1, Math.round((parseISODate(end) - parseISODate(start)) / 86400000) + 1);
    return { start, end, prevStart: null, prevEnd: null, days, label: "All Time" };
  }

  const inRange = (s, e) => state.expenses.filter((x) => (!s || x.date >= s) && (!e || x.date <= e));

  function showToast(msg, undoFn = null) {
    const el = document.getElementById("toast");
    document.getElementById("toastMsg").textContent = msg;
    const ub = document.getElementById("toastUndo");
    if (undoFn) { ub.classList.remove("hidden"); ub.onclick = () => { undoFn(); el.classList.add("hidden"); }; }
    else { ub.classList.add("hidden"); ub.onclick = null; }
    el.classList.remove("hidden");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), undoFn ? 5000 : 2600);
  }

  function rowHTML(exp) {
    const cat = CAT_MAP[exp.category] || CAT_MAP.Other;
    const pm = PM_META[exp.paymentMethod] || PM_META.UPI;
    return `
      <button type="button" class="exp-row" data-edit-id="${esc(exp.id)}">
        <div class="exp-left">
          <div class="exp-icon" style="background:color-mix(in srgb,${cat.color} 15%,transparent);color:${cat.color}">${catSVG(exp.category, 16)}</div>
          <div style="min-width:0">
            <p class="exp-title truncate">${esc(exp.title)}</p>
            <div class="exp-meta">
              <span>${esc(cat.label)}</span>
              <span class="tag ${pm.tintClass}">${esc(exp.paymentMethod)}</span>
              ${exp.source === "voice" ? `<span class="tag tint-primary">Voice</span>` : ""}
            </div>
          </div>
        </div>
        <div class="exp-right">
          <p class="exp-amt tabular">${fmtINR(exp.amount)}</p>
          <p class="exp-date">${fmtShort(exp.date)}</p>
        </div>
      </button>`;
  }

  function buildSeries(list, bounds, gran) {
    const map = new Map();
    const ensure = (k, label) => {
      if (!map.has(k)) map.set(k, { key: k, label, total: 0, count: 0, pm: { UPI: 0, "Credit Card": 0, Cash: 0 } });
      return map.get(k);
    };
    if (gran === "day" && bounds.days <= 35) {
      const endD = parseISODate(bounds.end);
      for (let i = Math.min(bounds.days, 31) - 1; i >= 0; i--) {
        const d = addDays(endD, -i);
        ensure(toISODate(d), d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
      }
    }
    list.forEach((e) => {
      const d = parseISODate(e.date);
      let key = e.date, label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      if (gran === "month") { key = e.date.slice(0, 7); label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }); }
      else if (gran === "week") {
        const mon = addDays(d, d.getDay() === 0 ? -6 : 1 - d.getDay());
        key = toISODate(mon); label = mon.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      }
      const b = ensure(key, label);
      b.total += e.amount; b.count++; b.pm[e.paymentMethod] += e.amount;
    });
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }

  function renderBarSVG(id, series, { height = 220, compact = false, tooltipId = null } = {}) {
    const el = document.getElementById(id);
    if (!series.length) { el.innerHTML = `<p class="card-sub" style="text-align:center;padding:30px 0">No data to display yet.</p>`; return; }
    const padL = 44, padR = 10, padT = 14, padB = 30;
    const cw = Math.max(el.clientWidth || 320, padL + padR + series.length * (compact ? 26 : 38));
    const pw = cw - padL - padR, ph = height - padT - padB;
    const maxV = Math.max(100, ...series.map((s) => s.total));
    const unit = maxV >= 5000 ? 1000 : maxV >= 1000 ? 500 : 100;
    const niceMax = Math.ceil(maxV / unit) * unit;
    const sw = pw / series.length, bw = Math.max(10, Math.min(34, sw * 0.62));
    const stride = series.length > 16 ? 3 : series.length > 9 ? 2 : 1;

    const grid = [0, 0.5, 1].map((f) => {
      const y = padT + ph - f * ph;
      return `<line x1="${padL}" y1="${y}" x2="${cw - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${f ? "3 3" : ""}"/>
              <text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="var(--muted)" font-size="12">${fmtCompact(niceMax * f)}</text>`;
    }).join("");

    const bars = series.map((s, i) => {
      const x = padL + i * sw + (sw - bw) / 2;
      let cy = padT + ph;
      const segs = s.total > 0 ? PAYMENT_METHODS.filter((p) => s.pm[p] > 0).map((p) => {
        const sh = (s.pm[p] / niceMax) * ph;
        cy -= sh;
        return `<rect x="${x}" y="${cy}" width="${bw}" height="${Math.max(1.5, sh)}" rx="3" fill="${PM_META[p].color}"/>`;
      }).join("") : `<rect x="${x}" y="${padT + ph - 2}" width="${bw}" height="2" rx="1" fill="var(--border)"/>`;
      const lbl = compact && series.length > 8 ? s.label.split(" ")[0] : s.label;
      return `<g class="bar-hit" style="cursor:pointer" data-label="${esc(s.label)}" data-total="${s.total}" data-count="${s.count}" data-upi="${s.pm.UPI}" data-card="${s.pm["Credit Card"]}" data-cash="${s.pm.Cash}">
                <rect x="${padL + i * sw}" y="${padT}" width="${sw}" height="${ph}" fill="transparent"/>
                ${segs}
                ${i % stride === 0 || i === series.length - 1 ? `<text x="${x + bw / 2}" y="${height - 8}" text-anchor="middle" fill="var(--muted)" font-size="12">${esc(lbl)}</text>` : ""}
              </g>`;
    }).join("");

    el.innerHTML = `<svg width="${cw}" height="${height}" viewBox="0 0 ${cw} ${height}" style="display:block">${grid}${bars}</svg>
      <div class="legend">${PAYMENT_METHODS.map((p) => `<span><i class="dot" style="background:${PM_META[p].color}"></i>${p}</span>`).join("")}</div>`;

    if (tooltipId) {
      const tip = document.getElementById(tooltipId);
      el.querySelectorAll(".bar-hit").forEach((g) => {
        const show = () => {
          const t = Number(g.dataset.total);
          tip.innerHTML = t > 0
            ? `<strong style="color:var(--fg)">${esc(g.dataset.label)}</strong>: <strong class="tabular" style="color:var(--fg)">${fmtINR(t)}</strong> (${g.dataset.count} txns) · UPI ${fmtINR(g.dataset.upi)} · Card ${fmtINR(g.dataset.card)} · Cash ${fmtINR(g.dataset.cash)}`
            : `<strong style="color:var(--fg)">${esc(g.dataset.label)}</strong>: ₹0`;
        };
        g.addEventListener("mouseenter", show);
        g.addEventListener("click", show);
      });
    }
  }

  function renderTabs() {
    document.querySelectorAll(".tab-btn, .mob-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));
    document.querySelectorAll(".range-btn").forEach((b) => b.classList.toggle("active", b.dataset.range === state.range));
    const showRange = state.tab === "dashboard" || state.tab === "analytics";
    document.getElementById("timeframeBarDesktop").style.display = showRange ? "" : "none";
    document.getElementById("timeframeBarMobile").style.display = showRange ? "" : "none";
    ["dashboard", "expenses", "analytics", "settings"].forEach((v) => document.getElementById("view-" + v).classList.toggle("hidden", v !== state.tab));
  }

  function renderDashboard() {
    const b = getBounds(state.range);
    const list = inRange(b.start, b.end);
    const prevList = b.prevStart ? inRange(b.prevStart, b.prevEnd) : [];
    const total = list.reduce((s, e) => s + e.amount, 0);
    const prevTotal = prevList.reduce((s, e) => s + e.amount, 0);

    let delta = `${list.length} transactions`;
    if (b.prevStart && prevTotal > 0) {
      const pct = ((total - prevTotal) / prevTotal) * 100;
      delta = `<span style="color:${pct > 0 ? "var(--error)" : "var(--success)"};font-weight:700">${pct > 0 ? "↑" : "↓"} ${Math.abs(pct).toFixed(0)}%</span> vs prior`;
    }

    const catTotals = {}, pmTotals = { UPI: 0, "Credit Card": 0, Cash: 0 }, pmCounts = { UPI: 0, "Credit Card": 0, Cash: 0 };
    list.forEach((e) => {
      catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
      pmTotals[e.paymentMethod] += e.amount;
      pmCounts[e.paymentMethod]++;
    });
    const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
    const topPm = PAYMENT_METHODS.slice().sort((a, b) => pmTotals[b] - pmTotals[a])[0];

    document.getElementById("kpiGrid").innerHTML = `
      <div class="card"><p class="kpi-label">Total Spent</p><p class="kpi-value tabular">${fmtINR(total)}</p><p class="kpi-meta">${delta}</p></div>
      <div class="card"><p class="kpi-label">Daily Average</p><p class="kpi-value tabular">${fmtINR(total / b.days)}</p><p class="kpi-meta tabular">Avg ticket ${fmtINR(list.length ? total / list.length : 0)}</p></div>
      <div class="card"><p class="kpi-label">Top Category</p><p class="kpi-value truncate" style="font-size:19px">${topCat ? esc(CAT_MAP[topCat[0]]?.label || topCat[0]) : "—"}</p><p class="kpi-meta tabular">${topCat ? `${fmtINR(topCat[1])} · ${Math.round((topCat[1] / total) * 100)}%` : "No data"}</p></div>
      <div class="card"><p class="kpi-label">Top Payment Mode</p><p class="kpi-value" style="font-size:19px">${total ? topPm : "—"}</p><p class="kpi-meta tabular">${total ? `${fmtINR(pmTotals[topPm])} · ${Math.round((pmTotals[topPm] / total) * 100)}%` : "No data"}</p></div>`;

    document.getElementById("pmTotalCount").textContent = `${list.length} txn${list.length === 1 ? "" : "s"}`;
    document.getElementById("pmStackedBar").innerHTML = total ? PAYMENT_METHODS.filter((p) => pmTotals[p] > 0).map((p) => `<div style="width:${(pmTotals[p] / total) * 100}%;background:${PM_META[p].color}"></div>`).join("") : "";
    document.getElementById("pmCards").innerHTML = PAYMENT_METHODS.map((p) => `
      <button type="button" class="pm-card quick-pm" data-pm="${p}">
        <span style="display:flex;justify-content:space-between;width:100%;font-size:12px;font-weight:700">
          <span style="display:inline-flex;align-items:center;gap:6px"><i class="dot" style="background:${PM_META[p].color}"></i>${p}</span>
          <span class="tabular" style="color:var(--muted)">${total ? Math.round((pmTotals[p] / total) * 100) : 0}%</span>
        </span>
        <strong class="tabular" style="font-size:17px">${fmtINR(pmTotals[p])}</strong>
        <span class="tabular" style="font-size:12px;color:var(--muted)">${pmCounts[p]} txns</span>
      </button>`).join("");

    // Monthly Budget
    const mb = getBounds("month");
    const mSpent = inRange(mb.start, mb.end).reduce((s, e) => s + e.amount, 0);
    const limit = Math.max(1, Number(state.settings.monthlyBudget) || 35000);
    const pct = (mSpent / limit) * 100;
    const now = new Date();
    const proj = (mSpent / Math.max(1, now.getDate())) * new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    document.getElementById("budgetMonthLabel").textContent = mb.label;
    document.getElementById("budgetSpentVal").textContent = fmtINR(mSpent);
    document.getElementById("budgetLimitVal").textContent = `of ${fmtINR(limit)}`;
    const fill = document.getElementById("budgetBarFill");
    fill.style.width = Math.min(100, pct) + "%";
    fill.style.background = pct >= 100 ? "var(--error)" : pct >= 80 ? "var(--warning)" : "var(--success)";
    const rem = limit - mSpent;
    const st = document.getElementById("budgetStatusText");
    st.textContent = rem >= 0 ? `${fmtINR(rem)} left (${Math.round(pct)}%)` : `${fmtINR(Math.abs(rem))} over budget`;
    st.style.color = rem < 0 ? "var(--error)" : pct >= 80 ? "var(--warning)" : "var(--success)";
    document.getElementById("budgetPaceText").textContent = `Pace: ~${fmtCompact(proj)}/mo`;

    document.getElementById("dashTrendSub").textContent = b.label;
    renderBarSVG("dashTrendChart", buildSeries(list, b, "day").slice(-14), { height: 185, compact: true });

    const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    document.getElementById("dashTopCats").innerHTML = topCats.length ? topCats.map(([id, amt]) => {
      const c = CAT_MAP[id] || CAT_MAP.Other, p = Math.round((amt / total) * 100);
      return `<button type="button" class="quick-cat" data-cat="${esc(id)}" style="background:none;border:none;padding:0;width:100%;text-align:left;cursor:pointer">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px"><strong>${esc(c.label)}</strong><span class="tabular"><strong>${fmtINR(amt)}</strong> <span style="color:var(--muted)">(${p}%)</span></span></div>
        <div class="progress-track" style="height:8px"><div class="progress-fill" style="width:${Math.max(4, p)}%;background:${c.color}"></div></div>
      </button>`;
    }).join("") : `<p class="card-sub" style="text-align:center;padding:24px 0">No expenses yet.</p>`;

    const recent = list.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6);
    document.getElementById("dashRecentList").innerHTML = recent.length ? recent.map(rowHTML).join("") : `<p class="card-sub" style="text-align:center;padding:26px 0">No expenses recorded in this period.</p>`;
  }

  function renderExpenses() {
    const sel = document.getElementById("expCatFilter");
    if (sel.options.length <= 1) CATEGORIES.forEach((c) => { const o = document.createElement("option"); o.value = c.id; o.textContent = c.label; sel.appendChild(o); });
    sel.value = state.filters.cat;
    document.getElementById("expSearch").value = state.filters.search;
    document.getElementById("expSort").value = state.filters.sort;
    document.querySelectorAll(".pm-filter-btn").forEach((b) => b.classList.toggle("active", b.dataset.pmFilter === state.filters.pm));
    document.getElementById("btnResetFilters").classList.toggle("hidden", !(state.filters.search || state.filters.pm !== "ALL" || state.filters.cat !== "ALL"));

    let list = state.expenses.slice();
    if (state.filters.pm !== "ALL") list = list.filter((e) => e.paymentMethod === state.filters.pm);
    if (state.filters.cat !== "ALL") list = list.filter((e) => e.category === state.filters.cat);
    const q = state.filters.search.trim().toLowerCase();
    if (q) list = list.filter((e) => [e.title, e.note, e.category, CAT_MAP[e.category]?.label, e.paymentMethod].join(" ").toLowerCase().includes(q));

    if (state.filters.sort === "date_desc") list.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    else if (state.filters.sort === "date_asc") list.sort((a, b) => a.date.localeCompare(b.date));
    else if (state.filters.sort === "amt_desc") list.sort((a, b) => b.amount - a.amount);
    else list.sort((a, b) => a.amount - b.amount);

    document.getElementById("expSummaryCount").textContent = `${list.length} expense${list.length === 1 ? "" : "s"}`;
    document.getElementById("expSummaryTotal").textContent = `Total: ${fmtINR(list.reduce((s, e) => s + e.amount, 0))}`;

    const wrap = document.getElementById("expGroupedList");
    if (!list.length) { wrap.innerHTML = `<div class="card" style="text-align:center;color:var(--muted)">No matching expenses found.</div>`; return; }
    if (state.filters.sort.startsWith("amt_")) { wrap.innerHTML = `<div class="card exp-list">${list.map(rowHTML).join("")}</div>`; return; }

    const groups = new Map();
    list.forEach((e) => { if (!groups.has(e.date)) groups.set(e.date, []); groups.get(e.date).push(e); });
    wrap.innerHTML = Array.from(groups.entries()).map(([date, items]) => `
      <div class="card" style="padding:12px 16px">
        <div style="display:flex;justify-content:space-between;padding-bottom:8px;margin-bottom:4px;border-bottom:1px solid var(--border);font-size:12px">
          <strong>${fmtFriendly(date)}</strong>
          <span class="tabular" style="color:var(--muted);font-weight:700">${fmtINR(items.reduce((s, e) => s + e.amount, 0))}</span>
        </div>
        <div class="exp-list">${items.map(rowHTML).join("")}</div>
      </div>`).join("");
  }

  function renderAnalytics() {
    const b = getBounds(state.range);
    const list = inRange(b.start, b.end);
    const total = list.reduce((s, e) => s + e.amount, 0);
    document.querySelectorAll(".gran-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.gran === state.granularity));

    const dowSum = [0,0,0,0,0,0,0], dowDays = Array.from({ length: 7 }, () => new Set());
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    let wdSum = 0, weSum = 0, wdD = new Set(), weD = new Set(), biggest = null;
    list.forEach((e) => {
      const d = parseISODate(e.date), dow = d.getDay();
      dowSum[dow] += e.amount; dowDays[dow].add(e.date);
      if (dow === 0 || dow === 6) { weSum += e.amount; weD.add(e.date); } else { wdSum += e.amount; wdD.add(e.date); }
      if (!biggest || e.amount > biggest.amount) biggest = e;
    });
    const wdAvg = wdD.size ? wdSum / wdD.size : 0, weAvg = weD.size ? weSum / weD.size : 0;
    const peakIdx = dowSum.indexOf(Math.max(...dowSum));
    const pmStats = PAYMENT_METHODS.map((pm) => {
      const items = list.filter((e) => e.paymentMethod === pm);
      const sum = items.reduce((s, e) => s + e.amount, 0);
      return { pm, sum, count: items.length, avg: items.length ? sum / items.length : 0 };
    });
    const hiPm = pmStats.slice().sort((a, b) => b.avg - a.avg)[0];
    const fqPm = pmStats.slice().sort((a, b) => b.count - a.count)[0];

    document.getElementById("insightCards").innerHTML = `
      <div class="card"><p class="kpi-label">Weekend vs Weekday</p><p class="kpi-value tabular">${fmtINR(Math.max(weAvg, wdAvg))}</p><p class="kpi-meta">${total ? (weAvg >= wdAvg ? `Weekends ${wdAvg ? Math.round(((weAvg - wdAvg) / wdAvg) * 100) : 0}% higher` : "Weekdays higher") : "No data"}</p></div>
      <div class="card"><p class="kpi-label">Biggest Expense</p><p class="kpi-value tabular">${biggest ? fmtINR(biggest.amount) : "—"}</p><p class="kpi-meta truncate">${biggest ? `${esc(biggest.title)} (${biggest.paymentMethod})` : "No data"}</p></div>
      <div class="card"><p class="kpi-label">Peak Spending Day</p><p class="kpi-value">${total ? dayNames[peakIdx] : "—"}</p><p class="kpi-meta tabular">${total ? fmtINR(dowSum[peakIdx]) + " total" : "No data"}</p></div>
      <div class="card"><p class="kpi-label">Ticket Insight</p><p class="kpi-value" style="font-size:19px">${hiPm.count ? hiPm.pm : "—"}</p><p class="kpi-meta tabular">${hiPm.count ? `Avg ${fmtINR(hiPm.avg)} · Most used: ${fqPm.pm}` : "No data"}</p></div>`;

    renderBarSVG("analyticsTrendChart", buildSeries(list, b, state.granularity), { height: 235, tooltipId: "analyticsTrendTooltip" });

    const catAgg = {};
    list.forEach((e) => {
      if (!catAgg[e.category]) catAgg[e.category] = { sum: 0, count: 0, pm: { UPI: 0, "Credit Card": 0, Cash: 0 } };
      catAgg[e.category].sum += e.amount; catAgg[e.category].count++; catAgg[e.category].pm[e.paymentMethod] += e.amount;
    });
    const entries = Object.entries(catAgg).sort((a, b) => b[1].sum - a[1].sum);

    // Donut
    const dw = document.getElementById("donutChartWrap");
    if (!entries.length) dw.innerHTML = `<p class="card-sub" style="padding:36px 0">No data yet.</p>`;
    else {
      const sz = 205, c = sz / 2, r = 72, sw = 24, circ = 2 * Math.PI * r;
      let off = 0;
      const slices = entries.map(([id, v]) => {
        const len = Math.max(2, (v.sum / total) * circ);
        const s = `<circle class="quick-cat" data-cat="${esc(id)}" style="cursor:pointer" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${(CAT_MAP[id] || CAT_MAP.Other).color}" stroke-width="${sw}" stroke-dasharray="${Math.max(1, len - 2)} ${circ}" stroke-dashoffset="${-off}" transform="rotate(-90 ${c} ${c})"/>`;
        off += len; return s;
      }).join("");
      dw.innerHTML = `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">${slices}
        <text x="${c}" y="${c - 5}" text-anchor="middle" fill="var(--muted)" font-size="12">Total</text>
        <text x="${c}" y="${c + 16}" text-anchor="middle" fill="var(--fg)" font-size="18" font-weight="800">${fmtCompact(total)}</text></svg>`;
    }

    document.getElementById("categoryStatsList").innerHTML = entries.map(([id, v]) => {
      const cat = CAT_MAP[id] || CAT_MAP.Other, pct = total ? Math.round((v.sum / total) * 100) : 0;
      return `<button type="button" class="pm-card quick-cat" data-cat="${esc(id)}" style="width:100%">
        <div style="display:flex;justify-content:space-between;width:100%;font-size:12px"><strong>${esc(cat.label)}</strong><strong class="tabular">${fmtINR(v.sum)}</strong></div>
        <div class="progress-track" style="height:6px;width:100%;margin:4px 0"><div class="progress-fill" style="width:${Math.max(3, pct)}%;background:${cat.color}"></div></div>
        <div style="display:flex;justify-content:space-between;width:100%;font-size:12px;color:var(--muted)" class="tabular"><span>${v.count} txns · Avg ${fmtINR(v.sum / v.count)}</span><span>${pct}%</span></div>
      </button>`;
    }).join("") || `<p class="card-sub">No data yet.</p>`;

    // Matrix
    const maxCell = Math.max(1, ...entries.flatMap(([, v]) => PAYMENT_METHODS.map((p) => v.pm[p])));
    document.getElementById("matrixTable").innerHTML = entries.length
      ? `<thead><tr><th>Category</th>${PAYMENT_METHODS.map((p) => `<th>${p}</th>`).join("")}<th>Total</th></tr></thead>
         <tbody>${entries.map(([id, v]) => `<tr>
           <td style="font-weight:600;white-space:nowrap">${esc((CAT_MAP[id] || CAT_MAP.Other).label)}</td>
           ${PAYMENT_METHODS.map((p) => {
             const val = v.pm[p];
             const bg = val ? `background:color-mix(in srgb,${PM_META[p].color} ${12 + Math.round((val / maxCell) * 30)}%,transparent)` : "";
             return `<td><button type="button" class="matrix-cell tabular" data-cat="${esc(id)}" data-pm="${p}" style="${bg};color:${val ? "var(--fg)" : "var(--muted)"}">${val ? fmtINR(val) : "—"}</button></td>`;
           }).join("")}
           <td class="tabular" style="text-align:right;font-weight:800">${fmtINR(v.sum)}</td>
         </tr>`).join("")}</tbody>`
      : `<tr><td style="text-align:center;padding:24px;color:var(--muted)">No data for this period.</td></tr>`;

    // Day of week
    const dowAvg = dowSum.map((s, i) => ({ d: dayNames[i], a: dowDays[i].size ? s / dowDays[i].size : 0, wk: i === 0 || i === 6 }));
    const maxD = Math.max(100, ...dowAvg.map((x) => x.a));
    document.getElementById("dowChart").innerHTML = `<div class="dow-grid">${dowAvg.map((x) => `
      <div class="dow-col">
        <span class="tabular" style="font-size:11px;color:var(--muted)">${x.a ? fmtCompact(x.a) : "—"}</span>
        <div class="dow-bar-wrap"><div class="dow-bar" style="height:${x.a ? Math.max(8, (x.a / maxD) * 100) : 2}%;background:${x.a ? (x.wk ? "var(--chart-2)" : "var(--chart-1)") : "var(--border)"}"></div></div>
        <span style="font-size:12px;font-weight:700;color:${x.wk ? "var(--fg)" : "var(--muted)"}">${x.d}</span>
      </div>`).join("")}</div>`;

    document.getElementById("pmDeepDive").innerHTML = pmStats.map((s) => {
      const ap = total ? Math.round((s.sum / total) * 100) : 0;
      const cp = list.length ? Math.round((s.count / list.length) * 100) : 0;
      return `<div style="padding:11px;border-radius:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:7px;font-size:12px">
        <div style="display:flex;justify-content:space-between"><strong><i class="dot" style="background:${PM_META[s.pm].color};margin-right:6px"></i>${s.pm}</strong><strong class="tabular">${fmtINR(s.sum)} · Avg ${fmtINR(s.avg)}</strong></div>
        <div style="display:flex;align-items:center;gap:8px"><span style="width:62px;color:var(--muted)">Amount</span><div class="progress-track" style="flex:1;height:7px"><div class="progress-fill" style="width:${ap}%;background:${PM_META[s.pm].color}"></div></div><span class="tabular" style="width:32px;text-align:right;font-weight:700">${ap}%</span></div>
        <div style="display:flex;align-items:center;gap:8px"><span style="width:62px;color:var(--muted)">Txns (${s.count})</span><div class="progress-track" style="flex:1;height:7px"><div class="progress-fill" style="width:${cp}%;background:${PM_META[s.pm].color};opacity:0.55"></div></div><span class="tabular" style="width:32px;text-align:right">${cp}%</span></div>
      </div>`;
    }).join("");
  }

  function renderSettings() {
    document.getElementById("setBudget").value = state.settings.monthlyBudget;
    document.getElementById("setDefaultPm").value = state.settings.defaultPaymentMethod;
    document.getElementById("setVoiceLang").value = state.settings.voiceLang;
  }

  function bindDynamic() {
    document.querySelectorAll(".exp-row").forEach((el) => {
      el.onclick = () => {
        const exp = state.expenses.find((x) => x.id === el.dataset.editId);
        if (exp) openModal({ mode: "manual", expense: exp });
      };
    });
    document.querySelectorAll(".quick-pm").forEach((el) => {
      el.onclick = () => { state.filters.pm = el.dataset.pm; state.filters.cat = "ALL"; state.tab = "expenses"; render(); };
    });
    document.querySelectorAll(".quick-cat").forEach((el) => {
      el.onclick = () => { state.filters.cat = el.dataset.cat; state.filters.pm = "ALL"; state.tab = "expenses"; render(); };
    });
    document.querySelectorAll(".matrix-cell").forEach((el) => {
      el.onclick = () => { state.filters.cat = el.dataset.cat; state.filters.pm = el.dataset.pm; state.tab = "expenses"; render(); };
    });
  }

  function render() {
    renderTabs();
    if (state.tab === "dashboard") renderDashboard();
    else if (state.tab === "expenses") renderExpenses();
    else if (state.tab === "analytics") renderAnalytics();
    else renderSettings();
    bindDynamic();
  }

  function syncModalUI() {
    document.querySelectorAll(".entry-mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.entryMode === state.form.entryMode));
    document.getElementById("voicePanel").classList.toggle("hidden", state.form.entryMode !== "voice");
    document.querySelectorAll(".pm-opt").forEach((b) => {
      const on = b.dataset.pm === state.form.paymentMethod, c = PM_META[b.dataset.pm].color;
      b.style.borderColor = on ? c : "";
      b.style.color = on ? c : "";
      b.style.background = on ? `color-mix(in srgb,${c} 12%,transparent)` : "";
    });
    document.querySelectorAll(".cat-opt").forEach((b) => {
      const on = b.dataset.cat === state.form.category, c = CAT_MAP[b.dataset.cat].color;
      b.style.borderColor = on ? c : "";
      b.style.color = on ? "var(--fg)" : "";
      b.style.background = on ? `color-mix(in srgb,${c} 14%,transparent)` : "";
      b.style.fontWeight = on ? "700" : "500";
    });
  }

  function clearMicTimers() {
    if (state.micMaxTimer) { clearTimeout(state.micMaxTimer); state.micMaxTimer = null; }
    if (state.micSilenceTimer) { clearTimeout(state.micSilenceTimer); state.micSilenceTimer = null; }
    if (state.micAbortFallback) { clearTimeout(state.micAbortFallback); state.micAbortFallback = null; }
  }

  function mergeSpeechResults(results) {
    // Handles both disjoint chunks (Chrome) and overlapping cumulative chunks (iOS Safari WebKit).
    const parts = [];
    for (let i = 0; i < results.length; i++) {
      const res = results[i];
      const txt = (res && res[0] && res[0].transcript ? res[0].transcript : "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      if (!parts.length) {
        parts.push(txt);
        continue;
      }
      const prev = parts[parts.length - 1];
      const prevL = prev.toLowerCase();
      const txtL = txt.toLowerCase();
      if (txtL === prevL) continue;
      if (txtL.startsWith(prevL)) {
        parts[parts.length - 1] = txt; // cumulative update from iOS Safari
      } else if (prevL.startsWith(txtL)) {
        continue; // stale shorter interim chunk
      } else {
        parts.push(txt);
      }
    }
    return parts.join(" ").trim();
  }

  function finalizeMicUI(statusText = "Tap mic and speak") {
    state.isListening = false;
    const micBtn = document.getElementById("btnMicRecord");
    if (micBtn) micBtn.classList.remove("listening");
    const statusEl = document.getElementById("voiceStatus");
    if (statusEl) statusEl.textContent = statusText;
  }

  function stopMic({ abort = false, statusText = "Tap mic and speak" } = {}) {
    clearMicTimers();
    state.micSessionId += 1;
    const rec = state.recognition;
    state.recognition = null;
    if (rec) {
      try {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.onspeechend = null;
        rec.onnomatch = null;
        if (abort) rec.abort();
        else rec.stop();
      } catch {}
    }
    finalizeMicUI(statusText);
  }

  // Graceful stop: asks iOS Safari to emit final accurate words before closing, with a hard abort fallback.
  function requestGracefulStop(sessionId) {
    if (state.micSessionId !== sessionId) return;
    if (state.micSilenceTimer) { clearTimeout(state.micSilenceTimer); state.micSilenceTimer = null; }
    const statusEl = document.getElementById("voiceStatus");
    if (statusEl) statusEl.textContent = "Finishing…";
    if (state.recognition) {
      try { state.recognition.stop(); } catch {}
    }
    if (state.micAbortFallback) clearTimeout(state.micAbortFallback);
    state.micAbortFallback = setTimeout(() => {
      if (state.micSessionId !== sessionId) return;
      stopMic({
        abort: true,
        statusText: state.micTranscript ? "Captured — tap Save or edit below" : "Tap mic and speak"
      });
    }, 2200);
  }

  function syncVoiceLangUI() {
    const cur = state.settings.voiceLang || "auto";
    document.querySelectorAll(".voice-lang-chip").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === cur);
    });
  }

  function setHeardBadge(text) {
    const el = document.getElementById("voiceHeard");
    if (!el) return;
    if (text) {
      el.textContent = `Heard: “${text}”`;
      el.classList.remove("hidden");
    } else {
      el.textContent = "";
      el.classList.add("hidden");
    }
  }

  function toggleMic() {
    if (state.isListening) {
      requestGracefulStop(state.micSessionId);
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const notice = document.getElementById("voiceNotice");
    const kbdBtn = document.getElementById("btnKbdDictate");
    if (!SR) {
      notice.textContent = "This browser doesn't support in-page mic capture. Tap 'Use iPhone Keyboard Mic' below to dictate right into the box!";
      notice.classList.remove("hidden");
      if (kbdBtn) kbdBtn.classList.add("btn-kbd-highlight");
      return;
    }

    // Only tear down if an old session is actually still alive — calling abort() unconditionally
    // right before start() leaves iOS Safari's CoreAudio input muted on retry #2+.
    if (state.recognition) {
      stopMic({ abort: false });
    } else {
      clearMicTimers();
      state.micSessionId += 1;
    }

    const sessionId = state.micSessionId;
    state.micTranscript = "";
    setHeardBadge("");
    notice.classList.add("hidden");
    if (kbdBtn) kbdBtn.classList.remove("btn-kbd-highlight");

    const micBtn = document.getElementById("btnMicRecord");
    const statusEl = document.getElementById("voiceStatus");

    try {
      const rec = new SR();
      const lang = state.settings.voiceLang || "auto";
      if (lang !== "auto") rec.lang = lang; // 'auto' uses the iPhone's exact active Dictation language
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      state.recognition = rec;
      state.isListening = true;
      micBtn.classList.add("listening");
      statusEl.textContent = "Listening… speak now";

      // Hard max timer (15s) so iOS Safari can never stay stuck pulsing forever
      state.micMaxTimer = setTimeout(() => {
        if (state.micSessionId !== sessionId) return;
        if (state.micTranscript) {
          requestGracefulStop(sessionId);
        } else {
          state.consecutiveNoSpeech += 1;
          stopMic({ abort: true, statusText: "No speech detected — tap Keyboard Mic" });
          notice.textContent = "iOS stopped hearing the in-page mic. Tap the highlighted 'Use iPhone Keyboard Mic' button below — Apple's native dictation works reliably every single time (even for multiple expenses in one sentence!).";
          notice.classList.remove("hidden");
          if (kbdBtn) kbdBtn.classList.add("btn-kbd-highlight");
        }
      }, 15000);

      rec.onstart = () => {
        if (state.micSessionId !== sessionId) return;
        statusEl.textContent = "Listening… tap mic when done";
      };

      rec.onspeechend = () => {
        if (state.micSessionId !== sessionId) return;
        statusEl.textContent = "Finishing…";
        if (state.micAbortFallback) clearTimeout(state.micAbortFallback);
        state.micAbortFallback = setTimeout(() => {
          if (state.micSessionId !== sessionId) return;
          stopMic({
            abort: true,
            statusText: state.micTranscript ? "Captured — tap Save or edit below" : "Tap mic and speak"
          });
        }, 4000);
      };

      rec.onnomatch = () => {
        if (state.micSessionId !== sessionId) return;
        stopMic({ abort: false, statusText: "Didn't catch that — try again" });
      };

      rec.onresult = (ev) => {
        if (state.micSessionId !== sessionId) return;
        const text = mergeSpeechResults(ev.results);
        if (!text) return;

        state.consecutiveNoSpeech = 0;
        if (kbdBtn) kbdBtn.classList.remove("btn-kbd-highlight");
        state.micTranscript = text;
        setHeardBadge(text);
        document.getElementById("voiceTranscript").value = text;
        applyVoice(text);

        // Give the user 3.2s of pause before gracefully finalizing via stop()
        if (state.micSilenceTimer) clearTimeout(state.micSilenceTimer);
        state.micSilenceTimer = setTimeout(() => {
          requestGracefulStop(sessionId);
        }, 3200);
      };

      rec.onerror = (err) => {
        if (state.micSessionId !== sessionId) return;
        const code = err?.error || "unknown";
        // Use graceful stop on no-speech so iOS Safari cleanly releases CoreAudio for future retries
        stopMic({ abort: code !== "no-speech" && code !== "aborted" });
        if (code === "aborted") return;
        if (code === "no-speech") {
          state.consecutiveNoSpeech += 1;
          notice.textContent = state.consecutiveNoSpeech >= 2
            ? "iOS Safari often mutes the in-page mic after the first capture. Tap the highlighted 'Use iPhone Keyboard Mic' button below — it uses Apple's native 🎙️ dictation and works every time!"
            : "No speech detected. Speak clearly, or tap 'Use iPhone Keyboard Mic' below for reliable iPhone dictation.";
          if (kbdBtn && state.consecutiveNoSpeech >= 1) kbdBtn.classList.add("btn-kbd-highlight");
        } else {
          const msgs = {
            "not-allowed": "Mic permission blocked. Allow Microphone for Safari in iPhone Settings → Safari, or tap 'Use iPhone Keyboard Mic'.",
            "service-not-allowed": "In-page dictation is blocked by iOS here. Tap 'Use iPhone Keyboard Mic' below to use Apple's native 🎙️ dictation instead.",
            "audio-capture": "Microphone unavailable. Make sure no other app is using it.",
            "network": "Connection hiccup during speech recognition. Try again or tap 'Use iPhone Keyboard Mic'.",
            "language-not-supported": "This language pack isn't available. Tap 'Auto' above to match your iPhone's dictation language."
          };
          notice.textContent = msgs[code] || `Mic error (${code}). Tap 'Use iPhone Keyboard Mic' below for reliable dictation.`;
        }
        notice.classList.remove("hidden");
      };

      rec.onend = () => {
        if (state.micSessionId !== sessionId) return;
        const hadText = Boolean(state.micTranscript);
        clearMicTimers();
        state.recognition = null;
        finalizeMicUI(hadText ? "Captured — tap Save or edit below" : "Tap mic and speak");
        if (!hadText) {
          state.consecutiveNoSpeech += 1;
          if (kbdBtn && state.consecutiveNoSpeech >= 2) kbdBtn.classList.add("btn-kbd-highlight");
        }
      };

      rec.start();
    } catch {
      stopMic({ abort: false });
      notice.textContent = "Couldn't start mic here. Tap 'Use iPhone Keyboard Mic' below to dictate directly into the text box.";
      notice.classList.remove("hidden");
      if (kbdBtn) kbdBtn.classList.add("btn-kbd-highlight");
    }
  }

  function renderVoicePreview() {
    const card = document.getElementById("voicePreviewCard");
    const summary = document.getElementById("voicePreviewSummary");
    const quickBtn = document.getElementById("btnVoiceQuickSave");
    const items = state.voiceBatch || [];

    if (!items.length) {
      card.classList.add("hidden");
      if (quickBtn) quickBtn.classList.add("hidden");
      return;
    }

    if (items.length >= 2) {
      const total = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
      summary.innerHTML = `<div class="batch-list">${items.map((it, idx) => {
        const pmMeta = PM_META[it.paymentMethod] || PM_META.UPI;
        const catLabel = (CAT_MAP[it.category] || CAT_MAP.Other).label;
        return `
          <div class="batch-row">
            <div class="batch-main">
              <span class="batch-title">${esc(it.title)}</span>
              <div class="batch-meta">
                <span>${esc(catLabel)}</span>
                <button type="button" class="batch-pm ${pmMeta.tintClass}" data-batch-pm="${idx}" title="Tap to switch payment mode">${esc(it.paymentMethod)}</button>
                <span>${fmtFriendly(it.date)}</span>
              </div>
            </div>
            <div class="batch-right">
              <strong class="tabular" style="font-size:14px">${fmtINR(it.amount)}</strong>
              <button type="button" class="batch-rm" data-batch-rm="${idx}" aria-label="Remove">×</button>
            </div>
          </div>`;
      }).join("")}</div>`;

      summary.querySelectorAll("[data-batch-pm]").forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.batchPm);
          const curIdx = PAYMENT_METHODS.indexOf(state.voiceBatch[i].paymentMethod);
          state.voiceBatch[i].paymentMethod = PAYMENT_METHODS[(curIdx + 1) % PAYMENT_METHODS.length];
          renderVoicePreview();
        };
      });
      summary.querySelectorAll("[data-batch-rm]").forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.batchRm);
          state.voiceBatch.splice(i, 1);
          if (state.voiceBatch.length === 1) {
            const p = state.voiceBatch[0];
            if (p.amount !== null) document.getElementById("formAmount").value = p.amount;
            if (p.title) document.getElementById("formTitle").value = p.title;
            document.getElementById("formDate").value = p.date;
            state.form.paymentMethod = p.paymentMethod;
            state.form.category = p.category;
            syncModalUI();
          }
          renderVoicePreview();
        };
      });

      card.classList.remove("hidden");
      if (quickBtn) {
        quickBtn.textContent = `Save All ${items.length} Expenses (${fmtINR(total)})`;
        quickBtn.classList.remove("hidden");
      }
      return;
    }

    const p = items[0];
    summary.innerHTML = `
      <span class="tag tint-primary tabular">${p.amount !== null ? fmtINR(p.amount) : "Amount needed"}</span>
      <span class="tag ${PM_META[p.paymentMethod].tintClass}">${esc(p.paymentMethod)}</span>
      <span class="tag" style="background:var(--card);border:1px solid var(--border)">${esc((CAT_MAP[p.category] || CAT_MAP.Other).label)}</span>
      <span class="tag" style="background:var(--card);border:1px solid var(--border)">${fmtFriendly(p.date)}</span>
      <span class="tag" style="background:var(--card);border:1px solid var(--border)">${esc(p.title)}</span>`;
    card.classList.remove("hidden");
    if (quickBtn) {
      if (p.amount !== null && p.amount > 0) {
        quickBtn.textContent = `Save ${fmtINR(p.amount)} (${p.paymentMethod})`;
        quickBtn.classList.remove("hidden");
      } else {
        quickBtn.classList.add("hidden");
      }
    }
  }

  function applyVoice(text) {
    const items = parseVoiceExpenses(text, state.settings.defaultPaymentMethod);
    state.voiceBatch = items;
    if (items.length === 1) {
      const p = items[0];
      if (p.amount !== null) document.getElementById("formAmount").value = p.amount;
      if (p.title) document.getElementById("formTitle").value = p.title;
      document.getElementById("formDate").value = p.date;
      state.form.paymentMethod = p.paymentMethod;
      state.form.category = p.category;
      syncModalUI();
    } else if (items.length >= 2) {
      const first = items[0];
      document.getElementById("formAmount").value = first.amount;
      document.getElementById("formTitle").value = first.title;
      document.getElementById("formDate").value = first.date;
      state.form.paymentMethod = first.paymentMethod;
      state.form.category = first.category;
      syncModalUI();
    }
    renderVoicePreview();
  }

  function openModal({ mode = "manual", expense = null } = {}) {
    if (state.recognition) stopMic({ abort: false });
    state.micTranscript = "";
    state.voiceBatch = [];
    setHeardBadge("");
    syncVoiceLangUI();
    const kbdBtn = document.getElementById("btnKbdDictate");
    if (kbdBtn) kbdBtn.classList.remove("btn-kbd-highlight");
    document.getElementById("voiceTranscript").value = "";
    document.getElementById("voicePreviewCard").classList.add("hidden");
    const qb = document.getElementById("btnVoiceQuickSave");
    if (qb) qb.classList.add("hidden");
    document.getElementById("voiceNotice").classList.add("hidden");
    document.getElementById("autoCatHint").classList.add("hidden");
    if (expense) {
      document.getElementById("modalTitle").textContent = "Edit Expense";
      document.getElementById("editExpenseId").value = expense.id;
      document.getElementById("formAmount").value = expense.amount;
      document.getElementById("formTitle").value = expense.title;
      document.getElementById("formDate").value = expense.date;
      document.getElementById("formNote").value = expense.note || "";
      state.form = { entryMode: "manual", paymentMethod: expense.paymentMethod, category: expense.category };
      document.getElementById("modalModeWrap").classList.add("hidden");
      document.getElementById("btnDeleteExpense").classList.remove("hidden");
      document.getElementById("btnSubmitExpense").textContent = "Update Expense";
    } else {
      document.getElementById("modalTitle").textContent = mode === "voice" ? "Voice Add Expense" : "Add Expense";
      document.getElementById("editExpenseId").value = "";
      document.getElementById("formAmount").value = "";
      document.getElementById("formTitle").value = "";
      document.getElementById("formDate").value = todayISO();
      document.getElementById("formNote").value = "";
      state.form = { entryMode: mode, paymentMethod: state.settings.defaultPaymentMethod || "UPI", category: "Food" };
      document.getElementById("modalModeWrap").classList.remove("hidden");
      document.getElementById("btnDeleteExpense").classList.add("hidden");
      document.getElementById("btnSubmitExpense").textContent = "Save Expense";
    }
    syncModalUI();
    document.getElementById("expenseModal").classList.remove("hidden");
  }

  function closeModal() { if (state.recognition) stopMic({ abort: false }); document.getElementById("expenseModal").classList.add("hidden"); }

  function download(content, name, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a"); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function init() {
    state.settings = await window.storageAdapter.getSettings();
    const loaded = await window.storageAdapter.listExpenses();
    if (loaded === null) {
      state.expenses = [];
    } else {
      const cleaned = loaded.filter((e) => !(typeof e.id === "string" && e.id.startsWith("seed_")));
      state.expenses = cleaned;
      if (cleaned.length !== loaded.length) {
        await window.storageAdapter.saveExpenses(cleaned);
      }
    }

    document.getElementById("catSelectGroup").innerHTML = CATEGORIES.map((c) => `
      <button type="button" class="cat-opt" data-cat="${c.id}">
        <span style="color:${c.color};display:flex">${catSVG(c.id, 14)}</span>
        <span class="truncate">${esc(c.label)}</span>
      </button>`).join("");
    document.querySelectorAll(".cat-opt").forEach((b) => (b.onclick = () => { state.form.category = b.dataset.cat; syncModalUI(); }));

    document.getElementById("samplePhrases").innerHTML = SAMPLE_VOICE_PHRASES.map((p) => `<button type="button" class="sample-chip">“${esc(p)}”</button>`).join("");
    document.querySelectorAll(".sample-chip").forEach((b, i) => (b.onclick = () => {
      const phrase = SAMPLE_VOICE_PHRASES[i];
      state.micTranscript = phrase;
      document.getElementById("voiceTranscript").value = phrase;
      setHeardBadge(phrase);
      applyVoice(phrase);
    }));

    document.querySelectorAll(".voice-lang-chip").forEach((b) => {
      b.onclick = async () => {
        if (state.isListening) stopMic({ abort: false });
        state.settings.voiceLang = b.dataset.lang;
        await window.storageAdapter.saveSettings(state.settings);
        syncVoiceLangUI();
        showToast(`Voice language: ${b.dataset.lang === "auto" ? "Auto (iPhone)" : b.dataset.lang}`);
      };
    });

    document.querySelectorAll(".tab-btn, .mob-btn, .goto-btn").forEach((b) => (b.onclick = () => { state.tab = b.dataset.tab || b.dataset.goto; render(); window.scrollTo({ top: 0 }); }));
    document.querySelectorAll(".range-btn").forEach((b) => (b.onclick = () => { state.range = b.dataset.range; render(); }));
    document.querySelectorAll(".gran-btn").forEach((b) => (b.onclick = () => { state.granularity = b.dataset.gran; renderAnalytics(); bindDynamic(); }));
    document.getElementById("btnHeaderAdd").onclick = () => openModal({ mode: "manual" });
    document.getElementById("btnMobAdd").onclick = () => openModal({ mode: "manual" });
    document.getElementById("btnHeaderVoice").onclick = () => openModal({ mode: "voice" });
    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("expenseModal").onclick = (e) => { if (e.target.id === "expenseModal") closeModal(); };
    document.querySelectorAll(".entry-mode-btn").forEach((b) => (b.onclick = () => { state.form.entryMode = b.dataset.entryMode; if (state.form.entryMode !== "voice" && state.recognition) stopMic({ abort: false }); syncModalUI(); }));
    document.querySelectorAll(".pm-opt").forEach((b) => (b.onclick = () => { state.form.paymentMethod = b.dataset.pm; syncModalUI(); }));
    document.getElementById("btnMicRecord").onclick = toggleMic;
    document.getElementById("btnKbdDictate").onclick = () => {
      if (state.recognition) stopMic({ abort: false });
      const ta = document.getElementById("voiceTranscript");
      ta.focus();
      try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch {}
    };
    document.getElementById("btnClearVoice").onclick = () => {
      if (state.recognition) stopMic({ abort: false });
      state.micTranscript = "";
      state.voiceBatch = [];
      setHeardBadge("");
      document.getElementById("voiceTranscript").value = "";
      document.getElementById("voicePreviewCard").classList.add("hidden");
      document.getElementById("voiceNotice").classList.add("hidden");
      const qb = document.getElementById("btnVoiceQuickSave");
      if (qb) qb.classList.add("hidden");
      const kbdBtn = document.getElementById("btnKbdDictate");
      if (kbdBtn) kbdBtn.classList.remove("btn-kbd-highlight");
    };
    document.getElementById("voiceTranscript").oninput = (e) => {
      state.micTranscript = e.target.value.trim();
      setHeardBadge("");
      applyVoice(e.target.value);
    };
    const quickSaveBtn = document.getElementById("btnVoiceQuickSave");
    if (quickSaveBtn) {
      quickSaveBtn.onclick = async () => {
        if (state.voiceBatch && state.voiceBatch.length >= 2) {
          const valid = state.voiceBatch.filter((it) => it.amount !== null && it.amount > 0);
          if (!valid.length) return;
          const nowTs = Date.now();
          const newItems = valid.map((it, idx) => ({
            id: genId() + "_" + idx,
            amount: it.amount,
            title: it.title || "Expense",
            date: it.date || todayISO(),
            note: "",
            category: it.category || "Other",
            paymentMethod: it.paymentMethod || state.settings.defaultPaymentMethod || "UPI",
            source: "voice",
            createdAt: nowTs - idx
          }));
          state.expenses.unshift(...newItems);
          await window.storageAdapter.saveExpenses(state.expenses);
          const total = valid.reduce((s, it) => s + Number(it.amount), 0);
          closeModal();
          render();
          showToast(`Added ${valid.length} expenses (${fmtINR(total)})`);
          return;
        }
        const form = document.getElementById("expenseForm");
        if (typeof form.requestSubmit === "function") form.requestSubmit();
        else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      };
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden && state.recognition) stopMic({ abort: false }); });
    window.addEventListener("pagehide", () => { if (state.recognition) stopMic({ abort: false }); });
    document.getElementById("formTitle").oninput = (e) => {
      if (document.getElementById("editExpenseId").value) return;
      const g = detectCategory(e.target.value), h = document.getElementById("autoCatHint");
      if (e.target.value.length >= 3 && g !== "Other") { state.form.category = g; syncModalUI(); h.textContent = `Auto-categorized: ${CAT_MAP[g].label}`; h.classList.remove("hidden"); }
      else h.classList.add("hidden");
    };

    document.getElementById("expenseForm").onsubmit = async (e) => {
      e.preventDefault();
      const id = document.getElementById("editExpenseId").value;
      const amount = parseFloat(document.getElementById("formAmount").value);
      const title = document.getElementById("formTitle").value.trim();
      const date = document.getElementById("formDate").value;
      const note = document.getElementById("formNote").value.trim();
      if (!amount || !title || !date) return;
      if (id) {
        const i = state.expenses.findIndex((x) => x.id === id);
        if (i > -1) state.expenses[i] = { ...state.expenses[i], amount, title, date, note, category: state.form.category, paymentMethod: state.form.paymentMethod };
        showToast("Expense updated");
      } else {
        state.expenses.unshift({ id: genId(), amount, title, date, note, category: state.form.category, paymentMethod: state.form.paymentMethod, source: state.form.entryMode === "voice" ? "voice" : "manual", createdAt: Date.now() });
        showToast(`Added ${fmtINR(amount)} via ${state.form.paymentMethod}`);
      }
      await window.storageAdapter.saveExpenses(state.expenses);
      closeModal(); render();
    };

    document.getElementById("btnDeleteExpense").onclick = async () => {
      const id = document.getElementById("editExpenseId").value;
      const i = state.expenses.findIndex((x) => x.id === id);
      if (i === -1) return;
      const [rem] = state.expenses.splice(i, 1);
      await window.storageAdapter.saveExpenses(state.expenses);
      closeModal(); render();
      showToast(`Deleted "${rem.title}"`, async () => { state.expenses.splice(i, 0, rem); await window.storageAdapter.saveExpenses(state.expenses); render(); });
    };

    document.getElementById("expSearch").oninput = (e) => { state.filters.search = e.target.value; renderExpenses(); bindDynamic(); };
    document.getElementById("expSort").onchange = (e) => { state.filters.sort = e.target.value; renderExpenses(); bindDynamic(); };
    document.getElementById("expCatFilter").onchange = (e) => { state.filters.cat = e.target.value; renderExpenses(); bindDynamic(); };
    document.querySelectorAll(".pm-filter-btn").forEach((b) => (b.onclick = () => { state.filters.pm = b.dataset.pmFilter; renderExpenses(); bindDynamic(); }));
    document.getElementById("btnResetFilters").onclick = () => { state.filters = { search: "", pm: "ALL", cat: "ALL", sort: state.filters.sort }; renderExpenses(); bindDynamic(); };
    document.getElementById("btnEditBudget").onclick = () => { state.tab = "settings"; render(); };
    document.getElementById("btnSaveSettings").onclick = async () => {
      state.settings.monthlyBudget = Math.max(100, Number(document.getElementById("setBudget").value) || 35000);
      state.settings.defaultPaymentMethod = document.getElementById("setDefaultPm").value;
      state.settings.voiceLang = document.getElementById("setVoiceLang").value;
      await window.storageAdapter.saveSettings(state.settings);
      showToast("Preferences saved");
    };
    document.getElementById("btnExportCsv").onclick = () => {
      const hdr = ["Date", "Title", "Category", "Payment Method", "Amount (INR)", "Note", "Source"];
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = state.expenses.map((e) => [e.date, e.title, CAT_MAP[e.category]?.label || e.category, e.paymentMethod, e.amount, e.note || "", e.source || "manual"].map(q).join(","));
      download([hdr.join(","), ...rows].join("\n"), `rupeetrack-${todayISO()}.csv`, "text/csv;charset=utf-8");
      showToast("CSV exported");
    };
    document.getElementById("btnExportJson").onclick = () => {
      download(JSON.stringify({ version: 1, settings: state.settings, expenses: state.expenses }, null, 2), `rupeetrack-backup-${todayISO()}.json`, "application/json");
      showToast("Backup downloaded");
    };
    document.getElementById("inputImportJson").onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        try {
          const p = JSON.parse(r.result), list = Array.isArray(p) ? p : p.expenses;
          if (!Array.isArray(list)) throw new Error();
          state.expenses = list;
          if (p.settings) state.settings = { ...state.settings, ...p.settings };
          await window.storageAdapter.saveExpenses(list);
          await window.storageAdapter.saveSettings(state.settings);
          render(); showToast(`Imported ${list.length} expenses`);
        } catch { showToast("Invalid backup JSON"); }
        e.target.value = "";
      };
      r.readAsText(f);
    };
    document.getElementById("btnClearAll").onclick = async () => {
      const prev = state.expenses.slice(); state.expenses = [];
      await window.storageAdapter.saveExpenses([]);
      render(); showToast("Cleared all expenses", async () => { state.expenses = prev; await window.storageAdapter.saveExpenses(prev); render(); });
    };

    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (state.tab === "dashboard" || state.tab === "analytics") render(); }, 160); });
    render();
  }

  init();
})();
