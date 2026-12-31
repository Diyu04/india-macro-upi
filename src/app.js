/**
 * Interactive multi-view controller for India Macro & UPI Pulse.
 * Hash-routed 5-page app (Pulse, India Map, Ecosystem, Macro, AI Desk)
 * with mobile bottom dock and lazy/resized ECharts rendering.
 */

import {
  buildSince2020Insights,
  compareUpiMonths,
  formatIndianCrore,
  formatVolumeMn,
  getMacroRange,
  getPeakMonths,
} from "./analytics.js";
import { answerLocally, askGeminiAnalyst } from "./analyst.js";
import {
  renderDigitalShareChart,
  renderEcosystemChart,
  renderGdpGauge,
  renderIndiaMap,
  renderMacroRatesChart,
  renderP2mChart,
  renderSparkline,
  renderTimelineChart,
} from "./charts.js";

const STARTER_QUESTIONS = [
  "How big is UPI compared to India's GDP?",
  "Which Indian states and districts lead UPI?",
  "Why did average UPI ticket size fall since 2021?",
  "Compare Maharashtra and Karnataka UPI",
  "Which apps and banks dominate UPI?",
  "What is RBI's policy repo rate right now?",
];

const state = {
  dataset: null,
  indiaGeo: null,
  page: document.body.dataset.page || "pulse",
  theme: document.documentElement.getAttribute("data-theme") || "dark",
  timelineMetric: "volume",
  timelineLog: false,
  timelineStartPct: 0,
  timelineEndPct: 100,
  mapMetric: "volume",
  mapSideTab: "states",
  selectedState: null,
  macroStartYear: 2017,
  macroEndYear: 2025,
  digitalChartMode: "gdp",
  since2020Mode: "annual",
  ecosystemTab: "apps",
};

const $ = (id) => document.getElementById(id);

function hydrateIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function resizeVisibleCharts() {
  if (!window.echarts) return;
  document.querySelectorAll(".echarts-box, .gauge-canvas, .kpi-spark").forEach((el) => {
    const inst = window.echarts.getInstanceByDom(el);
    if (inst) inst.resize();
  });
}

function renderActivePageCharts() {
  if (!state.dataset) return;
  if (state.page === "pulse") {
    renderHeroBento(state.dataset);
    drawTimeline();
  } else if (state.page === "map") {
    drawIndiaMapSection();
  } else if (state.page === "ecosystem") {
    drawEcosystemCharts();
  } else if (state.page === "macro") {
    drawMacroCharts();
  }
  window.requestAnimationFrame(resizeVisibleCharts);
}

function startLiveTicker(latest) {
  const txnsPerSec = (latest.daily_volume_mn * 1e6) / 86400;
  const crPerSec = latest.daily_value_cr / 86400;
  const startedAt = performance.now();
  const txEl = $("live-txns-count");
  const valEl = $("live-value-count");

  function tick(now) {
    const elapsedSec = Math.max(0.15, (now - startedAt) / 1000);
    txEl.textContent = Math.round(elapsedSec * txnsPerSec).toLocaleString("en-IN");
    valEl.textContent = `₹${(elapsedSec * crPerSec).toFixed(2)} Cr`;
    window.requestAnimationFrame(tick);
  }
  window.requestAnimationFrame(tick);
}

function renderHeroBento(dataset) {
  const monthly = dataset.upi_monthly;
  const latest = monthly[monthly.length - 1];
  const peaks = getPeakMonths(monthly);
  const y2025 = dataset.annual_combined.find((r) => r.year === 2025);
  const p2pLatest = dataset.ecosystem.p2p_p2m[dataset.ecosystem.p2p_p2m.length - 1];
  const rbiRepo = dataset.rbi_snapshot.rates.policy_repo_rate_pct.latest;

  const recent24 = monthly.slice(-24);
  const annualMacro = dataset.annual_combined.filter((r) => r.gdp_growth_pct != null);

  const cards = [
    {
      id: "spark-vol",
      kicker: `VOLUME (${latest.label.toUpperCase()})`,
      badge: `+${latest.yoy_volume_pct}% YoY`,
      badgeClass: "positive",
      value: formatVolumeMn(latest.volume_mn),
      meta: `Peak ${formatVolumeMn(peaks.peakVolume.volume_mn)} (${peaks.peakVolume.label})`,
      sparkData: recent24.map((r) => r.volume_mn),
      sparkColor: "#10b981",
    },
    {
      id: "spark-val",
      kicker: `VALUE (${latest.label.toUpperCase()})`,
      badge: `+${latest.yoy_value_pct}% YoY`,
      badgeClass: "cyan",
      value: `₹${(latest.value_cr / 1e5).toFixed(2)}L Cr`,
      meta: `${latest.banks_live} live banks`,
      sparkData: recent24.map((r) => r.value_cr),
      sparkColor: "#38bdf8",
    },
    {
      id: "spark-ticket",
      kicker: `AVG TICKET`,
      badge: `-31.8% vs '21`,
      badgeClass: "saffron",
      value: `₹${Math.round(latest.avg_ticket_inr).toLocaleString("en-IN")}`,
      meta: `Merchant P2M: ₹${Math.round(p2pLatest.p2m_avg_ticket_inr)}`,
      sparkData: recent24.map((r) => r.avg_ticket_inr),
      sparkColor: "#f97316",
    },
    {
      id: "spark-macro",
      kicker: "GDP / CPI / RBI",
      badge: `CPI ${y2025.cpi_inflation_pct.toFixed(2)}%`,
      badgeClass: "positive",
      value: `+${y2025.gdp_growth_pct.toFixed(2)}%`,
      meta: `RBI Repo ${rbiRepo.toFixed(2)}% · 70% online`,
      sparkData: annualMacro.map((r) => r.cpi_inflation_pct),
      sparkColor: "#818cf8",
    },
  ];

  $("kpi-strip").innerHTML = cards
    .map(
      (c) => `
      <article class="kpi-card">
        <div class="kpi-top">
          <span class="card-kicker">${c.kicker}</span>
          <span class="delta-chip ${c.badgeClass}">${c.badge}</span>
        </div>
        <div class="kpi-value">${c.value}</div>
        <div class="kpi-meta">${c.meta}</div>
        <div class="kpi-spark" id="${c.id}"></div>
      </article>
    `
    )
    .join("");

  cards.forEach((c) => renderSparkline($(c.id), c.sparkData, c.sparkColor, state.theme));
  renderGdpGauge($("gdp-gauge-chart"), y2025.upi_value_pct_of_gdp, state.theme);
}

function updateTimelineRangeLabel(startPct, endPct) {
  const monthly = state.dataset.upi_monthly;
  const sIdx = Math.max(0, Math.min(monthly.length - 1, Math.round((startPct / 100) * (monthly.length - 1))));
  const eIdx = Math.max(sIdx, Math.min(monthly.length - 1, Math.round((endPct / 100) * (monthly.length - 1))));
  $("timeline-range-label").textContent = `${monthly[sIdx].label} to ${monthly[eIdx].label} (${eIdx - sIdx + 1} mos)`;
}

function drawTimeline() {
  const monthly = state.dataset.upi_monthly;
  updateTimelineRangeLabel(state.timelineStartPct, state.timelineEndPct);

  renderTimelineChart($("timeline-chart"), monthly, state.timelineMetric, {
    useLogScale: state.timelineLog,
    startPct: state.timelineStartPct,
    endPct: state.timelineEndPct,
    theme: state.theme,
    onZoomChange: (s, e) => {
      state.timelineStartPct = s;
      state.timelineEndPct = e;
      updateTimelineRangeLabel(s, e);
    },
  });
}

function setupTimelineControls(dataset) {
  const monthly = dataset.upi_monthly;

  document.querySelectorAll("[data-timeline-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.timelineMetric = btn.dataset.timelineMetric;
      document.querySelectorAll("[data-timeline-metric]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawTimeline();
    });
  });

  document.querySelectorAll("[data-timeline-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.timelinePreset;
      let startYm = monthly[0].ym;
      if (preset === "post2020") startYm = "2020-01";
      else if (preset === "last3y") startYm = "2024-01";
      else if (preset === "ytd2026") startYm = "2026-01";

      const idx = Math.max(0, monthly.findIndex((r) => r.ym >= startYm));
      state.timelineStartPct = Number(((idx / (monthly.length - 1)) * 100).toFixed(2));
      state.timelineEndPct = 100;

      document.querySelectorAll("[data-timeline-preset]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawTimeline();
    });
  });

  $("timeline-log-toggle").addEventListener("change", (e) => {
    state.timelineLog = e.target.checked;
    drawTimeline();
  });
}

function setupComparisonCalculator(dataset) {
  const monthly = dataset.upi_monthly.filter((r) => r.volume_mn > 0);
  const fromSel = $("cmp-from");
  const toSel = $("cmp-to");

  const optionsHtml = monthly.map((r) => `<option value="${r.ym}">${r.label}</option>`).join("");
  fromSel.innerHTML = optionsHtml;
  toSel.innerHTML = optionsHtml;

  fromSel.value = "2020-11";
  toSel.value = monthly[monthly.length - 1].ym;

  const presetBtns = [$("cmp-preset-yoy"), $("cmp-preset-2020"), $("cmp-preset-covid")];
  const markPreset = (activeBtn) => {
    presetBtns.forEach((b) => b.classList.remove("active"));
    if (activeBtn) activeBtn.classList.add("active");
  };

  const renderCmp = () => {
    const fromYm = fromSel.value;
    const toYm = toSel.value;
    const out = $("cmp-results");

    if (fromYm === toYm) {
      out.innerHTML = `<div class="cmp-warn">Select two distinct months.</div>`;
      return;
    }

    const [a, b] = fromYm < toYm ? [fromYm, toYm] : [toYm, fromYm];
    const cmp = compareUpiMonths(dataset.upi_monthly, a, b);
    if (!cmp) return;

    const spanLabel = cmp.months_elapsed === 12 ? "Exact 12-Month YoY" : `${cmp.months_elapsed} mos (${cmp.years_elapsed} yrs)`;
    const ticketSign = cmp.ticket_change_inr >= 0 ? "+" : "";

    out.innerHTML = `
      <div class="cmp-banner">
        <div><strong>${cmp.from.label}</strong> → <strong>${cmp.to.label}</strong></div>
        <span>${spanLabel}</span>
      </div>
      <div class="cmp-grid">
        <div class="cmp-tile">
          <span class="cmp-label">Volume</span>
          <span class="cmp-val accent-emerald">${cmp.volume_multiple}×</span>
          <span class="cmp-detail">CAGR ${cmp.volume_cagr_pct}%</span>
        </div>
        <div class="cmp-tile">
          <span class="cmp-label">Value</span>
          <span class="cmp-val accent-cyan">${cmp.value_multiple}×</span>
          <span class="cmp-detail">${formatIndianCrore(cmp.to.value_cr)}</span>
        </div>
        <div class="cmp-tile">
          <span class="cmp-label">Avg Ticket</span>
          <span class="cmp-val ${cmp.ticket_change_inr < 0 ? "accent-saffron" : "accent-emerald"}">${ticketSign}₹${Math.round(cmp.ticket_change_inr).toLocaleString("en-IN")}</span>
          <span class="cmp-detail">${cmp.ticket_change_pct}% shift</span>
        </div>
        <div class="cmp-tile">
          <span class="cmp-label">Banks Added</span>
          <span class="cmp-val">+${cmp.banks_delta}</span>
          <span class="cmp-detail">${cmp.to.banks_live} live</span>
        </div>
      </div>
    `;
  };

  fromSel.addEventListener("change", () => { markPreset(null); renderCmp(); });
  toSel.addEventListener("change", () => { markPreset(null); renderCmp(); });

  $("cmp-preset-yoy").addEventListener("click", (e) => {
    const latest = monthly[monthly.length - 1];
    fromSel.value = `${latest.year - 1}-${String(latest.month).padStart(2, "0")}`;
    toSel.value = latest.ym;
    markPreset(e.currentTarget);
    renderCmp();
  });
  $("cmp-preset-2020").addEventListener("click", (e) => {
    fromSel.value = "2020-11";
    toSel.value = monthly[monthly.length - 1].ym;
    markPreset(e.currentTarget);
    renderCmp();
  });
  $("cmp-preset-covid").addEventListener("click", (e) => {
    fromSel.value = "2020-04";
    toSel.value = monthly[monthly.length - 1].ym;
    markPreset(e.currentTarget);
    renderCmp();
  });

  renderCmp();
}

function renderMapSidePanel() {
  const statesData = state.dataset.states;
  const nationalEl = $("map-national-view");
  const detailEl = $("map-state-detail");
  const resetBtn = $("map-reset-btn");

  if (state.selectedState) {
    const st = statesData.list.find((s) => s.state === state.selectedState);
    if (st) {
      nationalEl.hidden = true;
      detailEl.hidden = false;
      resetBtn.hidden = false;

      const maxDistVol = st.top_districts[0]?.volume_mn || 1;
      const distRows =
        st.top_districts.length > 0
          ? st.top_districts
              .map((d, idx) => {
                const pct = Math.max(6, Math.round((d.volume_mn / maxDistVol) * 100));
                return `
                  <div class="rank-row">
                    <div class="rank-row-top">
                      <span class="rank-name"><span class="rank-idx">#${idx + 1}</span>${d.district}</span>
                      <span class="rank-nums">${d.volume_mn.toFixed(1)}M <span>₹${Math.round(d.avg_ticket_inr).toLocaleString("en-IN")}</span></span>
                    </div>
                    <div class="rank-bar-bg"><div class="rank-bar-fg" style="width:${pct}%"></div></div>
                  </div>
                `;
              })
              .join("")
          : `<div class="rank-row"><span class="rank-subtag">No district breakdown for this UT.</span></div>`;

      detailEl.innerHTML = `
        <div class="state-dive-head">
          <div>
            <span class="card-kicker">${st.region.toUpperCase()} INDIA · #${st.rank} OF 36</span>
            <h3>${st.state}</h3>
          </div>
          <button type="button" class="seg-btn subtle-reset" id="detail-back-btn">
            <i data-lucide="arrow-left"></i> All India
          </button>
        </div>
        <div class="state-kpis">
          <div class="state-kpi-box"><span>Volume</span><strong class="accent-emerald">${st.volume_mn.toLocaleString("en-IN")}M</strong></div>
          <div class="state-kpi-box"><span>India Share</span><strong class="accent-saffron">${st.volume_share_pct}%</strong></div>
          <div class="state-kpi-box"><span>Value</span><strong class="accent-cyan">₹${Math.round(st.value_cr).toLocaleString("en-IN")} Cr</strong></div>
          <div class="state-kpi-box"><span>Avg Ticket</span><strong>₹${Math.round(st.avg_ticket_inr).toLocaleString("en-IN")}</strong></div>
        </div>
        <div class="state-dist-title">Top Districts (${statesData.month})</div>
        <div class="rank-list">${distRows}</div>
      `;

      $("detail-back-btn").addEventListener("click", () => {
        state.selectedState = null;
        drawIndiaMapSection();
      });
      hydrateIcons();
      return;
    }
  }

  nationalEl.hidden = false;
  detailEl.hidden = true;
  resetBtn.hidden = true;

  const titleEl = $("map-side-title");
  const subEl = $("map-side-sub");
  const listEl = $("map-rank-list");

  if (state.mapSideTab === "states") {
    const metric = state.mapMetric;
    const sorted = [...statesData.list].sort((a, b) =>
      metric === "ticket" ? b.avg_ticket_inr - a.avg_ticket_inr : metric === "value" ? b.value_cr - a.value_cr : b.volume_mn - a.volume_mn
    );
    const top10 = sorted.slice(0, 10);
    const maxVal = metric === "ticket" ? top10[0].avg_ticket_inr : metric === "value" ? top10[0].value_cr : top10[0].volume_mn;

    titleEl.textContent = metric === "ticket" ? "Top 10 by Avg Ticket" : metric === "value" ? "Top 10 by Value" : "Top 10 States";
    subEl.textContent = "Tap any state to view districts";

    listEl.innerHTML = top10
      .map((s, idx) => {
        const val = metric === "ticket" ? s.avg_ticket_inr : metric === "value" ? s.value_cr : s.volume_mn;
        const pct = Math.max(8, Math.round((val / maxVal) * 100));
        const rightText =
          metric === "ticket"
            ? `₹${Math.round(s.avg_ticket_inr).toLocaleString("en-IN")} <span>${s.volume_mn.toFixed(0)}M</span>`
            : metric === "value"
            ? `₹${Math.round(s.value_cr).toLocaleString("en-IN")}Cr <span>${s.value_share_pct}%</span>`
            : `${s.volume_mn.toLocaleString("en-IN")}M <span>${s.volume_share_pct}%</span>`;
        return `
          <div class="rank-row clickable" data-pick-state="${s.state}">
            <div class="rank-row-top">
              <span class="rank-name"><span class="rank-idx">#${idx + 1}</span>${s.state} <span class="rank-subtag">${s.region}</span></span>
              <span class="rank-nums">${rightText}</span>
            </div>
            <div class="rank-bar-bg"><div class="rank-bar-fg" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-pick-state]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedState = row.dataset.pickState;
        drawIndiaMapSection();
      });
    });
  } else if (state.mapSideTab === "districts") {
    const top10 = statesData.top_districts.slice(0, 10);
    const maxVol = top10[0].volume_mn;
    titleEl.textContent = "Top 10 Districts";
    subEl.textContent = "Bengaluru Urban #1 · Mumbai Suburban #2";
    listEl.innerHTML = top10
      .map((d) => {
        const pct = Math.max(8, Math.round((d.volume_mn / maxVol) * 100));
        return `
          <div class="rank-row clickable" data-pick-state="${d.state}">
            <div class="rank-row-top">
              <span class="rank-name"><span class="rank-idx">#${d.rank}</span>${d.district} <span class="rank-subtag">${d.state}</span></span>
              <span class="rank-nums">${d.volume_mn.toFixed(1)}M <span>₹${Math.round(d.avg_ticket_inr)}</span></span>
            </div>
            <div class="rank-bar-bg"><div class="rank-bar-fg" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-pick-state]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedState = row.dataset.pickState;
        drawIndiaMapSection();
      });
    });
  } else {
    const regions = statesData.regions;
    const maxShare = regions[0].mapped_share_pct;
    titleEl.textContent = "6 Regional Zones";
    subEl.textContent = `South + West = ${(regions[0].mapped_share_pct + regions[1].mapped_share_pct).toFixed(1)}% of mapped volume`;
    listEl.innerHTML = regions
      .map((r, idx) => {
        const pct = Math.max(8, Math.round((r.mapped_share_pct / maxShare) * 100));
        return `
          <div class="rank-row">
            <div class="rank-row-top">
              <span class="rank-name"><span class="rank-idx">#${idx + 1}</span>${r.region} <span class="rank-subtag">${r.states_count} states</span></span>
              <span class="rank-nums">${r.mapped_share_pct}% <span>₹${Math.round(r.avg_ticket_inr)} avg</span></span>
            </div>
            <div class="rank-bar-bg"><div class="rank-bar-fg" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");
  }
}

function drawIndiaMapSection() {
  if (!state.indiaGeo || !state.dataset?.states) return;
  renderIndiaMap($("india-map-chart"), state.indiaGeo, state.dataset.states.list, {
    metric: state.mapMetric,
    selectedState: state.selectedState,
    theme: state.theme,
    onSelectState: (name) => {
      state.selectedState = state.selectedState === name ? null : name;
      drawIndiaMapSection();
    },
  });
  renderMapSidePanel();
}

function setupIndiaMapControls() {
  document.querySelectorAll("[data-map-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mapMetric = btn.dataset.mapMetric;
      document.querySelectorAll("[data-map-metric]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawIndiaMapSection();
    });
  });

  document.querySelectorAll("[data-map-side-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mapSideTab = btn.dataset.mapSideTab;
      document.querySelectorAll("[data-map-side-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderMapSidePanel();
    });
  });

  $("map-reset-btn").addEventListener("click", () => {
    state.selectedState = null;
    drawIndiaMapSection();
  });
}

function drawEcosystemCharts() {
  const eco = state.dataset.ecosystem;
  renderP2mChart($("p2m-chart"), eco.p2p_p2m, state.theme);

  const titleEl = $("ecosystem-bar-title");
  const subEl = $("ecosystem-bar-sub");

  if (state.ecosystemTab === "apps") {
    const top2 = (eco.top_apps[0].volume_share_pct + eco.top_apps[1].volume_share_pct).toFixed(1);
    titleEl.textContent = `Top 10 UPI Apps (${eco.month})`;
    subEl.textContent = `PhonePe + Google Pay = ${top2}% share`;
  } else if (state.ecosystemTab === "scatter") {
    titleEl.textContent = `Volume vs Avg Ticket (${eco.month})`;
    subEl.textContent = `CRED ₹4,223 vs Navi ₹515 & FamApp ₹138`;
  } else {
    titleEl.textContent = `Top 10 Remitter Banks (${eco.month})`;
    subEl.textContent = `SBI alone = ${eco.top_banks[0].volume_share_pct}% (${formatVolumeMn(eco.top_banks[0].volume_mn)})`;
  }

  renderEcosystemChart($("ecosystem-bar-chart"), eco, state.ecosystemTab, state.theme);
}

function setupEcosystemControls() {
  document.querySelectorAll("[data-eco-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ecosystemTab = btn.dataset.ecoTab;
      document.querySelectorAll("[data-eco-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawEcosystemCharts();
    });
  });
}

function drawMacroCharts() {
  const rows = getMacroRange(state.dataset.annual_combined, state.macroStartYear, state.macroEndYear);
  $("macro-range-label").textContent = `${state.macroStartYear}–${state.macroEndYear}`;
  renderMacroRatesChart($("macro-rates-chart"), rows, state.theme);
  renderDigitalShareChart($("digital-share-chart"), rows, state.digitalChartMode, state.theme);
}

function setupMacroSection(dataset) {
  const startSlider = $("macro-start-slider");
  const endSlider = $("macro-end-slider");
  startSlider.value = state.macroStartYear;
  endSlider.value = state.macroEndYear;

  startSlider.addEventListener("input", () => {
    const v = Number(startSlider.value);
    state.macroStartYear = v >= state.macroEndYear - 1 ? state.macroEndYear - 2 : v;
    startSlider.value = state.macroStartYear;
    drawMacroCharts();
  });

  endSlider.addEventListener("input", () => {
    const v = Number(endSlider.value);
    state.macroEndYear = v <= state.macroStartYear + 1 ? state.macroStartYear + 2 : v;
    endSlider.value = state.macroEndYear;
    drawMacroCharts();
  });

  document.querySelectorAll("[data-digital-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.digitalChartMode = btn.dataset.digitalMode;
      document.querySelectorAll("[data-digital-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawMacroCharts();
    });
  });

  const rbi = dataset.rbi_snapshot;
  const r = rbi.rates;
  const items = [
    { label: "Repo Rate", val: `${r.policy_repo_rate_pct.latest.toFixed(2)}%`, prev: `${r.policy_repo_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "SDF Rate", val: `${r.sdf_rate_pct.latest.toFixed(2)}%`, prev: `${r.sdf_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "MSF Rate", val: `${r.msf_rate_pct.latest.toFixed(2)}%`, prev: `${r.msf_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "CRR", val: `${r.crr_pct.latest.toFixed(2)}%`, prev: "Unchanged" },
    { label: "SLR", val: `${r.slr_pct.latest.toFixed(2)}%`, prev: "Unchanged" },
    { label: "Credit/Dep", val: `${r.credit_deposit_ratio_pct.latest.toFixed(2)}%`, prev: `${r.credit_deposit_ratio_pct.year_ago.toFixed(2)}% 1Y ago` },
  ];
  $("rbi-date-badge").textContent = `RBI NSDP · ${rbi.as_of}`;
  $("rbi-rates-grid").innerHTML = items
    .map((i) => `<div class="rbi-cell"><div class="rbi-label">${i.label}</div><div class="rbi-val">${i.val}</div><div class="rbi-prev">${i.prev}</div></div>`)
    .join("");

  $("annual-table-body").innerHTML = dataset.annual_combined
    .filter((row) => row.year >= 2017)
    .map((row) => {
      const ytd = row.upi_is_full_year ? "" : `<span class="ytd-pill">${row.upi_months_covered}m</span>`;
      return `
        <tr>
          <td><strong>${row.year}</strong>${ytd}</td>
          <td class="num">${row.upi_volume_bn.toFixed(1)}B</td>
          <td class="num">₹${row.upi_value_lakh_cr.toFixed(1)}L</td>
          <td class="num">₹${Math.round(row.upi_avg_ticket_inr).toLocaleString("en-IN")}</td>
          <td class="num">${row.upi_value_pct_of_gdp != null ? row.upi_value_pct_of_gdp.toFixed(1) + "%" : "—"}</td>
          <td class="num ${row.gdp_growth_pct < 0 ? "accent-rose" : "accent-emerald"}">${row.gdp_growth_pct != null ? (row.gdp_growth_pct > 0 ? "+" : "") + row.gdp_growth_pct.toFixed(1) + "%" : "—"}</td>
          <td class="num">${row.cpi_inflation_pct != null ? row.cpi_inflation_pct.toFixed(1) + "%" : "—"}</td>
          <td class="num">${row.internet_users_pct != null ? row.internet_users_pct.toFixed(0) + "%" : "—"}</td>
        </tr>
      `;
    })
    .join("");

  document.querySelectorAll("[data-since-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.since2020Mode = btn.dataset.sinceMode;
      document.querySelectorAll("[data-since-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderSince2020Cards();
    });
  });
  renderSince2020Cards();
}

function renderSince2020Cards() {
  const insights = buildSince2020Insights(state.dataset, state.since2020Mode);
  const barWidths = { scale: 94, "gdp-share": 87, "ticket-size": 68, "inflation-gdp": 78, "banks-network": 82, "digital-backbone": 70 };

  $("since-2020-grid").innerHTML = insights
    .map(
      (card) => `
      <article class="insight-card insight-${card.accent}">
        <div class="insight-top">
          <span class="insight-kicker">${card.kicker}</span>
        </div>
        <h4 class="insight-headline">${card.headline}</h4>
        <div class="insight-compare">
          <div class="insight-col">
            <span class="insight-col-label">${card.beforeLabel}</span>
            <span class="insight-col-val">${card.beforeValue}</span>
          </div>
          <div class="insight-arrow" aria-hidden="true">→</div>
          <div class="insight-col">
            <span class="insight-col-label">${card.afterLabel}</span>
            <span class="insight-col-val strong">${card.afterValue}</span>
          </div>
        </div>
        <div class="insight-bar-track" aria-hidden="true">
          <div class="insight-bar-fill" style="width:${barWidths[card.id] || 75}%"></div>
        </div>
        <div class="insight-badge">${card.deltaBadge}</div>
      </article>
    `
    )
    .join("");
}

function renderAnalystResponse(res, fallbackNote = null) {
  const modePill =
    res.mode === "gemini"
      ? `<span class="mode-pill mode-gemini">Gemini BYOK</span>`
      : `<span class="mode-pill mode-local">Zero-Key Local</span>`;

  const metricsHtml =
    res.metrics && res.metrics.length > 0
      ? `<div class="analyst-metrics">${res.metrics
          .map((m) => `<div class="analyst-metric"><span>${m.label}</span><strong>${m.value}</strong></div>`)
          .join("")}</div>`
      : "";

  const warnHtml = fallbackNote ? `<div class="analyst-fallback-note">${fallbackNote}</div>` : "";

  $("analyst-output").innerHTML = `
    <div class="analyst-answer-header">
      <h4>${res.title}</h4>
      ${modePill}
    </div>
    ${warnHtml}
    ${metricsHtml}
    <p class="analyst-answer-text">${res.answer}</p>
    <div class="analyst-sources"><strong>Sources:</strong> ${res.sources.join(" · ")}</div>
  `;
}

function setupAnalyst(dataset) {
  $("analyst-chips").innerHTML = STARTER_QUESTIONS.map(
    (q) => `<button type="button" class="chip-btn">${q}</button>`
  ).join("");

  const input = $("analyst-input");
  const keyInput = $("gemini-key-input");
  const statusEl = $("analyst-mode-status");

  const setStatus = (isGemini) => {
    statusEl.innerHTML = isGemini
      ? `<i data-lucide="sparkles"></i> Gemini BYOK`
      : `<i data-lucide="shield-check"></i> Zero-Key Local`;
    statusEl.classList.toggle("gemini-on", isGemini);
    hydrateIcons();
  };

  const savedKey = window.sessionStorage.getItem("india_macro_gemini_key") || "";
  if (savedKey) {
    keyInput.value = savedKey;
    setStatus(true);
  }

  $("save-gemini-key").addEventListener("click", () => {
    const val = keyInput.value.trim();
    if (val) {
      window.sessionStorage.setItem("india_macro_gemini_key", val);
      setStatus(true);
    } else {
      window.sessionStorage.removeItem("india_macro_gemini_key");
      setStatus(false);
    }
  });

  $("clear-gemini-key").addEventListener("click", () => {
    keyInput.value = "";
    window.sessionStorage.removeItem("india_macro_gemini_key");
    setStatus(false);
  });

  const handleQuery = async (questionText) => {
    const q = questionText.trim();
    if (!q) return;
    input.value = q;

    const apiKey = window.sessionStorage.getItem("india_macro_gemini_key") || keyInput.value.trim();
    if (apiKey) {
      $("analyst-output").innerHTML = `<div class="analyst-loading">Querying Gemini with verified data...</div>`;
      try {
        renderAnalystResponse(await askGeminiAnalyst(q, apiKey, dataset));
        return;
      } catch (err) {
        renderAnalystResponse(
          answerLocally(q, dataset),
          `Gemini unavailable (${err.message}). Showing Zero-Key Local answer.`
        );
        return;
      }
    }
    renderAnalystResponse(answerLocally(q, dataset));
  };

  $("analyst-form").addEventListener("submit", (e) => {
    e.preventDefault();
    handleQuery(input.value);
  });

  $("analyst-chips").querySelectorAll(".chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => handleQuery(btn.textContent));
  });

  renderAnalystResponse(answerLocally("How big is UPI compared to India's GDP?", dataset));
}

function renderSources(dataset) {
  const listEl = $("sources-list");
  if (listEl) {
    listEl.innerHTML = dataset.metadata.sources
      .map(
        (s) => `
        <li>
          <a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name}</a>
          <span class="source-cov">${s.coverage}</span>
        </li>
      `
      )
      .join("");
  }

  const covEl = $("masthead-coverage");
  if (covEl) {
    const cov = dataset.metadata.coverage;
    covEl.textContent = `NPCI ${cov.upi_months_count} mos · ${cov.states_count} States · World Bank · RBI ${cov.rbi_rates_as_of}`;
  }
}

function setupThemeToggle() {
  $("theme-toggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    try {
      window.localStorage.setItem("india_macro_theme", state.theme);
    } catch (_e) {
      // Ignore storage restrictions
    }
    renderActivePageCharts();
  });
}

const PAGE_SHARE_META = {
  pulse: {
    url: "https://diyu04.github.io/india-macro-upi/",
    text: "India's UPI surged from 17.1% of nominal GDP (2020) to 86.8% (2025) and now processes ~9,535 transactions every second. Interactive 10-year NPCI + World Bank + RBI explorer:",
  },
  map: {
    url: "https://diyu04.github.io/india-macro-upi/map.html",
    text: "Interactive 36-State & 780-District India UPI Map (official NPCI Nov 2026 data): Bengaluru Urban (#1 at 709.5M txns) edges out Mumbai Suburban (668.4M). Explore your state:",
  },
  ecosystem: {
    url: "https://diyu04.github.io/india-macro-upi/ecosystem.html",
    text: "Why did India's average UPI ticket fall 31% since 2021? Merchant (P2M) scans jumped from 39.1% to 62.6% (avg Rs 620), while PhonePe + GPay hold 76.3% share:",
  },
  macro: {
    url: "https://diyu04.github.io/india-macro-upi/macro.html",
    text: "India Macro vs Digital Reality: CPI inflation cooled from 6.70% (2022) to 2.40% (2025) while real GDP grew 7.82% and UPI hit 86.8% of nominal GDP:",
  },
  analyst: {
    url: "https://diyu04.github.io/india-macro-upi/analyst.html",
    text: "Ask plain-English questions about 10 years of India's UPI, state/district rankings, GDP, inflation & RBI rates (Zero-Key Local AI + open CSVs):",
  },
};

function setupShareMenu() {
  const trigger = $("share-toggle");
  const menu = $("share-menu");
  if (!trigger || !menu) return;

  const meta = PAGE_SHARE_META[state.page] || PAGE_SHARE_META.pulse;
  const shareUrl = window.location.protocol.startsWith("http") && !window.location.hostname.includes("127.0.0.1") && !window.location.hostname.includes("localhost")
    ? window.location.href
    : meta.url;

  const xLink = $("share-x");
  const liLink = $("share-linkedin");
  const copyBtn = $("share-copy");

  if (xLink) {
    xLink.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(meta.text)}&url=${encodeURIComponent(shareUrl)}`;
  }
  if (liLink) {
    liLink.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  }

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = menu.hidden;
    menu.hidden = !isHidden;
    trigger.setAttribute("aria-expanded", isHidden ? "true" : "false");
  });

  document.addEventListener("click", (e) => {
    if (!menu.hidden && !menu.contains(e.target) && e.target !== trigger) {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch (_err) {
        const tmp = document.createElement("textarea");
        tmp.value = shareUrl;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
      const label = copyBtn.querySelector("span");
      if (label) {
        const prev = label.textContent;
        label.textContent = "Link copied!";
        setTimeout(() => { label.textContent = prev; menu.hidden = true; }, 1200);
      }
    });
  }
}

function exportChartPng(chartDomId, titleText, filename) {
  const el = $(chartDomId);
  if (!el || !window.echarts) return;
  const inst = window.echarts.getInstanceByDom(el);
  if (!inst) return;

  const isLight = state.theme === "light";
  const bg = isLight ? "#ffffff" : "#0b1120";
  const fg = isLight ? "#0f172a" : "#f8fafc";
  const muted = isLight ? "#64748b" : "#94a3b8";

  const chartDataUrl = inst.getDataURL({
    type: "png",
    pixelRatio: 2,
    backgroundColor: bg,
  });

  const img = new Image();
  img.onload = () => {
    const padX = 48;
    const headerH = 96;
    const footerH = 56;
    const canvas = document.createElement("canvas");
    canvas.width = img.width + padX * 2;
    canvas.height = img.height + headerH + footerH;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top saffron-emerald accent bar
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, "#f97316");
    grad.addColorStop(1, "#10b981");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, 8);

    ctx.fillStyle = "#f97316";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText("INDIA MACRO & UPI PULSE", padX, 44);

    ctx.fillStyle = fg;
    ctx.font = "800 30px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(titleText, padX, 80);

    ctx.drawImage(img, padX, headerH);

    ctx.fillStyle = muted;
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("Official Data: NPCI · World Bank · RBI", padX, canvas.height - 20);
    ctx.textAlign = "right";
    ctx.fillText("diyu04.github.io/india-macro-upi", canvas.width - padX, canvas.height - 20);

    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  img.src = chartDataUrl;
}

function setupExportButtons() {
  document.querySelectorAll("[data-export-chart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const domId = btn.dataset.exportChart;
      const title = btn.dataset.exportTitle || "India Macro & UPI Pulse";
      const file = btn.dataset.exportFile || "india-macro-upi-chart.png";
      exportChartPng(domId, title, file);
    });
  });
}

function setupResizeHandler() {
  let timer = null;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(resizeVisibleCharts, 120);
  });
}

async function init() {
  try {
    const fetches = [fetch("./data/india-macro-upi.json")];
    if (state.page === "map") {
      fetches.push(fetch("./data/india-states.geojson"));
    }

    const responses = await Promise.all(fetches);
    if (!responses[0].ok) throw new Error(`Dataset HTTP ${responses[0].status}`);
    state.dataset = await responses[0].json();

    if (state.page === "map") {
      if (!responses[1].ok) throw new Error(`GeoJSON HTTP ${responses[1].status}`);
      state.indiaGeo = await responses[1].json();
    }

    renderSources(state.dataset);

    if (state.page === "pulse") {
      renderHeroBento(state.dataset);
      startLiveTicker(state.dataset.upi_monthly[state.dataset.upi_monthly.length - 1]);
      setupTimelineControls(state.dataset);
      drawTimeline();
      setupComparisonCalculator(state.dataset);
    } else if (state.page === "map") {
      setupIndiaMapControls();
      drawIndiaMapSection();
    } else if (state.page === "ecosystem") {
      setupEcosystemControls();
      drawEcosystemCharts();
    } else if (state.page === "macro") {
      setupMacroSection(state.dataset);
      drawMacroCharts();
    } else if (state.page === "analyst") {
      setupAnalyst(state.dataset);
    }

    setupThemeToggle();
    setupShareMenu();
    setupExportButtons();
    setupResizeHandler();
    hydrateIcons();
  } catch (err) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div style="background:#7f1d1d;color:#fecaca;padding:16px;font-family:sans-serif;">Data load error: ${err.message}</div>`
    );
  }
}

init();
