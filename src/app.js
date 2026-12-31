/**
 * Main interactive controller for India Macro & UPI Pulse.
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
  renderEcosystemBarChart,
  renderMacroRatesChart,
  renderP2mChart,
  renderTimelineChart,
} from "./charts.js";

const STARTER_QUESTIONS = [
  "How big is UPI compared to India's GDP?",
  "Why did average UPI ticket size fall since 2021?",
  "Compare Nov 2020 and Nov 2026",
  "Which apps and banks dominate UPI?",
  "What happened to India's CPI inflation vs GDP growth?",
  "What is RBI's policy repo rate right now?",
];

const state = {
  dataset: null,
  timelineMetric: "volume",
  timelineLog: false,
  timelineStartIdx: 0,
  timelineEndIdx: 0,
  macroStartYear: 2017,
  macroEndYear: 2025,
  digitalChartMode: "gdp",
  since2020Mode: "annual",
  ecosystemTab: "apps",
  charts: {
    timeline: null,
    macroRates: null,
    digitalShare: null,
    p2m: null,
    ecosystem: null,
  },
};

const $ = (id) => document.getElementById(id);

function renderHeroStrip(dataset) {
  const monthly = dataset.upi_monthly;
  const latest = monthly[monthly.length - 1];
  const peaks = getPeakMonths(monthly);
  const y2020 = dataset.annual_combined.find((r) => r.year === 2020);
  const y2021 = dataset.annual_combined.find((r) => r.year === 2021);
  const y2025 = dataset.annual_combined.find((r) => r.year === 2025);
  const p2pLatest = dataset.ecosystem.p2p_p2m[dataset.ecosystem.p2p_p2m.length - 1];
  const rbiRepo = dataset.rbi_snapshot.rates.policy_repo_rate_pct.latest;
  const tps = Math.round((latest.daily_volume_mn * 1e6) / 86400);

  const cards = [
    {
      kicker: `Latest Volume (${latest.label})`,
      value: formatVolumeMn(latest.volume_mn),
      sub: `${latest.daily_volume_mn.toFixed(1)}M/day (~${tps.toLocaleString("en-IN")}/sec) · +${latest.yoy_volume_pct}% YoY`,
      note: `All-time peak: ${formatVolumeMn(peaks.peakVolume.volume_mn)} (${peaks.peakVolume.label})`,
      accent: "teal",
    },
    {
      kicker: `Latest Value (${latest.label})`,
      value: `₹${(latest.value_cr / 1e5).toFixed(2)}L Cr`,
      sub: `₹${Math.round(latest.daily_value_cr).toLocaleString("en-IN")} Cr/day · +${latest.yoy_value_pct}% YoY`,
      note: `${latest.banks_live} banks live on UPI`,
      accent: "navy",
    },
    {
      kicker: "UPI Value / Nominal GDP",
      value: `${y2025.upi_value_pct_of_gdp.toFixed(1)}%`,
      sub: `Up from ${y2020.upi_value_pct_of_gdp.toFixed(1)}% in 2020 (+${(y2025.upi_value_pct_of_gdp - y2020.upi_value_pct_of_gdp).toFixed(1)} pp)`,
      note: `2025: ₹${y2025.upi_value_lakh_cr.toFixed(1)}L Cr vs ₹${y2025.gdp_nominal_lakh_cr.toFixed(1)}L Cr GDP`,
      accent: "crimson",
    },
    {
      kicker: `Avg Ticket Size (${latest.label})`,
      value: `₹${Math.round(latest.avg_ticket_inr).toLocaleString("en-IN")}`,
      sub: `-31.8% from 2021 peak (₹${Math.round(y2021.upi_avg_ticket_inr).toLocaleString("en-IN")})`,
      note: `Merchant P2M: ${p2pLatest.p2m_volume_share_pct}% vol · ₹${Math.round(p2pLatest.p2m_avg_ticket_inr)} avg`,
      accent: "amber",
    },
    {
      kicker: "India Macro Pulse (2025 / RBI)",
      value: `${y2025.gdp_growth_pct.toFixed(2)}% GDP`,
      sub: `CPI Inflation: ${y2025.cpi_inflation_pct.toFixed(2)}% (2025)`,
      note: `RBI Policy Repo: ${rbiRepo.toFixed(2)}% (${dataset.rbi_snapshot.as_of})`,
      accent: "navy",
    },
  ];

  $("kpi-strip").innerHTML = cards
    .map(
      (c) => `
      <article class="kpi-card kpi-${c.accent}">
        <div class="kpi-kicker">${c.kicker}</div>
        <div class="kpi-value">${c.value}</div>
        <div class="kpi-sub">${c.sub}</div>
        <div class="kpi-note">${c.note}</div>
      </article>
    `
    )
    .join("");
}

function updateTimeline() {
  const monthly = state.dataset.upi_monthly;
  const slice = monthly.slice(state.timelineStartIdx, state.timelineEndIdx + 1);

  $("timeline-range-label").textContent = `${slice[0].label} to ${slice[slice.length - 1].label} (${slice.length} months)`;

  state.charts.timeline = renderTimelineChart(
    $("timeline-chart"),
    state.charts.timeline,
    slice,
    state.timelineMetric,
    state.timelineLog
  );
}

function setupTimelineControls(dataset) {
  const monthly = dataset.upi_monthly;
  state.timelineStartIdx = 0;
  state.timelineEndIdx = monthly.length - 1;

  const startSlider = $("timeline-start-slider");
  const endSlider = $("timeline-end-slider");
  startSlider.min = 0;
  startSlider.max = monthly.length - 2;
  startSlider.value = 0;

  endSlider.min = 1;
  endSlider.max = monthly.length - 1;
  endSlider.value = monthly.length - 1;

  startSlider.addEventListener("input", () => {
    const val = Number(startSlider.value);
    if (val >= state.timelineEndIdx) {
      state.timelineStartIdx = state.timelineEndIdx - 1;
      startSlider.value = state.timelineStartIdx;
    } else {
      state.timelineStartIdx = val;
    }
    document.querySelectorAll("[data-timeline-preset]").forEach((b) => b.classList.remove("active"));
    updateTimeline();
  });

  endSlider.addEventListener("input", () => {
    const val = Number(endSlider.value);
    if (val <= state.timelineStartIdx) {
      state.timelineEndIdx = state.timelineStartIdx + 1;
      endSlider.value = state.timelineEndIdx;
    } else {
      state.timelineEndIdx = val;
    }
    document.querySelectorAll("[data-timeline-preset]").forEach((b) => b.classList.remove("active"));
    updateTimeline();
  });

  document.querySelectorAll("[data-timeline-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.timelineMetric = btn.dataset.timelineMetric;
      document.querySelectorAll("[data-timeline-metric]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateTimeline();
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
      state.timelineStartIdx = idx;
      state.timelineEndIdx = monthly.length - 1;
      startSlider.value = state.timelineStartIdx;
      endSlider.value = state.timelineEndIdx;

      document.querySelectorAll("[data-timeline-preset]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateTimeline();
    });
  });

  $("timeline-log-toggle").addEventListener("change", (e) => {
    state.timelineLog = e.target.checked;
    updateTimeline();
  });

  updateTimeline();
}

function setupComparisonCalculator(dataset) {
  const monthly = dataset.upi_monthly.filter((r) => r.volume_mn > 0);
  const fromSel = $("cmp-from");
  const toSel = $("cmp-to");

  const optionsHtml = monthly
    .map((r) => `<option value="${r.ym}">${r.label}</option>`)
    .join("");
  fromSel.innerHTML = optionsHtml;
  toSel.innerHTML = optionsHtml;

  fromSel.value = "2020-11";
  toSel.value = monthly[monthly.length - 1].ym;

  const renderCmp = () => {
    const fromYm = fromSel.value;
    const toYm = toSel.value;
    const out = $("cmp-results");

    if (fromYm === toYm) {
      out.innerHTML = `<div class="cmp-warn">Select two distinct months to compute YoY/multi-year growth and ticket shift.</div>`;
      return;
    }

    const [a, b] = fromYm < toYm ? [fromYm, toYm] : [toYm, fromYm];
    const cmp = compareUpiMonths(dataset.upi_monthly, a, b);
    if (!cmp) return;

    const yoyLabel = cmp.months_elapsed === 12 ? "Exact 12-Month YoY" : `${cmp.months_elapsed} Months (${cmp.years_elapsed} yrs)`;
    const ticketSign = cmp.ticket_change_inr >= 0 ? "+" : "";

    out.innerHTML = `
      <div class="cmp-period-banner">
        <strong>${cmp.from.label}</strong> to <strong>${cmp.to.label}</strong>
        <span>${yoyLabel}</span>
      </div>
      <div class="cmp-grid">
        <div class="cmp-metric">
          <span class="cmp-label">Volume Growth</span>
          <span class="cmp-val">${cmp.volume_multiple}×</span>
          <span class="cmp-detail">${cmp.volume_change_pct > 0 ? "+" : ""}${cmp.volume_change_pct.toLocaleString("en-IN")}% · CAGR ${cmp.volume_cagr_pct}%</span>
        </div>
        <div class="cmp-metric">
          <span class="cmp-label">Value Growth</span>
          <span class="cmp-val">${cmp.value_multiple}×</span>
          <span class="cmp-detail">${formatIndianCrore(cmp.from.value_cr)} -> ${formatIndianCrore(cmp.to.value_cr)}</span>
        </div>
        <div class="cmp-metric">
          <span class="cmp-label">Avg Ticket Shift</span>
          <span class="cmp-val ${cmp.ticket_change_inr < 0 ? "text-crimson" : "text-teal"}">${ticketSign}₹${Math.round(cmp.ticket_change_inr).toLocaleString("en-IN")}</span>
          <span class="cmp-detail">₹${Math.round(cmp.from.avg_ticket_inr).toLocaleString("en-IN")} -> ₹${Math.round(cmp.to.avg_ticket_inr).toLocaleString("en-IN")} (${cmp.ticket_change_pct}%)</span>
        </div>
        <div class="cmp-metric">
          <span class="cmp-label">Live Banks Added</span>
          <span class="cmp-val">+${cmp.banks_delta}</span>
          <span class="cmp-detail">${cmp.from.banks_live} -> ${cmp.to.banks_live} banks</span>
        </div>
      </div>
    `;
  };

  fromSel.addEventListener("change", renderCmp);
  toSel.addEventListener("change", renderCmp);

  $("cmp-preset-yoy").addEventListener("click", () => {
    const latest = monthly[monthly.length - 1];
    fromSel.value = `${latest.year - 1}-${String(latest.month).padStart(2, "0")}`;
    toSel.value = latest.ym;
    renderCmp();
  });
  $("cmp-preset-2020").addEventListener("click", () => {
    fromSel.value = "2020-11";
    toSel.value = monthly[monthly.length - 1].ym;
    renderCmp();
  });
  $("cmp-preset-covid").addEventListener("click", () => {
    fromSel.value = "2020-04";
    toSel.value = monthly[monthly.length - 1].ym;
    renderCmp();
  });

  renderCmp();
}

function updateMacroSection() {
  const rows = getMacroRange(
    state.dataset.annual_combined,
    state.macroStartYear,
    state.macroEndYear
  );

  $("macro-range-label").textContent = `Full Calendar Years ${state.macroStartYear} to ${state.macroEndYear} (${rows.length} years)`;

  state.charts.macroRates = renderMacroRatesChart(
    $("macro-rates-chart"),
    state.charts.macroRates,
    rows
  );
  state.charts.digitalShare = renderDigitalShareChart(
    $("digital-share-chart"),
    state.charts.digitalShare,
    rows,
    state.digitalChartMode
  );
}

function setupMacroControls(dataset) {
  const startSlider = $("macro-start-slider");
  const endSlider = $("macro-end-slider");
  startSlider.value = state.macroStartYear;
  endSlider.value = state.macroEndYear;

  startSlider.addEventListener("input", () => {
    const val = Number(startSlider.value);
    if (val >= state.macroEndYear - 1) {
      state.macroStartYear = state.macroEndYear - 2;
      startSlider.value = state.macroStartYear;
    } else {
      state.macroStartYear = val;
    }
    updateMacroSection();
  });

  endSlider.addEventListener("input", () => {
    const val = Number(endSlider.value);
    if (val <= state.macroStartYear + 1) {
      state.macroEndYear = state.macroStartYear + 2;
      endSlider.value = state.macroEndYear;
    } else {
      state.macroEndYear = val;
    }
    updateMacroSection();
  });

  document.querySelectorAll("[data-digital-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.digitalChartMode = btn.dataset.digitalMode;
      document.querySelectorAll("[data-digital-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateMacroSection();
    });
  });

  // Render RBI Policy Rates strip
  const rbi = dataset.rbi_snapshot;
  const r = rbi.rates;
  const rbiItems = [
    { label: "Policy Repo Rate", val: `${r.policy_repo_rate_pct.latest.toFixed(2)}%`, prev: `${r.policy_repo_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "Standing Deposit (SDF)", val: `${r.sdf_rate_pct.latest.toFixed(2)}%`, prev: `${r.sdf_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "Marginal Standing (MSF)", val: `${r.msf_rate_pct.latest.toFixed(2)}%`, prev: `${r.msf_rate_pct.year_ago.toFixed(2)}% 1Y ago` },
    { label: "Cash Reserve Ratio (CRR)", val: `${r.crr_pct.latest.toFixed(2)}%`, prev: "Unchanged YoY" },
    { label: "Statutory Liquidity (SLR)", val: `${r.slr_pct.latest.toFixed(2)}%`, prev: "Unchanged YoY" },
    { label: "Credit-Deposit Ratio", val: `${r.credit_deposit_ratio_pct.latest.toFixed(2)}%`, prev: `${r.credit_deposit_ratio_pct.year_ago.toFixed(2)}% 1Y ago` },
  ];
  $("rbi-date-badge").textContent = `Official RBI NSDP · ${rbi.as_of}`;
  $("rbi-rates-grid").innerHTML = rbiItems
    .map(
      (item) => `
      <div class="rbi-cell">
        <div class="rbi-label">${item.label}</div>
        <div class="rbi-val">${item.val}</div>
        <div class="rbi-prev">${item.prev}</div>
      </div>
    `
    )
    .join("");

  // Render clean annual reference table
  const tbody = $("annual-table-body");
  tbody.innerHTML = dataset.annual_combined
    .filter((row) => row.year >= 2017)
    .map((row) => {
      const ytdTag = row.upi_is_full_year ? "" : ` <span class="ytd-pill">${row.upi_months_covered}m YTD</span>`;
      return `
        <tr>
          <td><strong>${row.year}</strong>${ytdTag}</td>
          <td class="num">${row.upi_volume_bn.toFixed(2)} Bn</td>
          <td class="num">₹${row.upi_value_lakh_cr.toFixed(2)} L Cr</td>
          <td class="num">₹${Math.round(row.upi_avg_ticket_inr).toLocaleString("en-IN")}</td>
          <td class="num">${row.upi_value_pct_of_gdp != null ? row.upi_value_pct_of_gdp.toFixed(1) + "%" : "—"}</td>
          <td class="num ${row.gdp_growth_pct < 0 ? "text-crimson" : ""}">${row.gdp_growth_pct != null ? (row.gdp_growth_pct > 0 ? "+" : "") + row.gdp_growth_pct.toFixed(2) + "%" : "—"}</td>
          <td class="num">${row.cpi_inflation_pct != null ? row.cpi_inflation_pct.toFixed(2) + "%" : "—"}</td>
          <td class="num">${row.internet_users_pct != null ? row.internet_users_pct.toFixed(1) + "%" : "—"}</td>
        </tr>
      `;
    })
    .join("");

  updateMacroSection();
}

function renderSince2020Cards() {
  const insights = buildSince2020Insights(state.dataset, state.since2020Mode);
  $("since-2020-grid").innerHTML = insights
    .map(
      (card) => `
      <article class="insight-card insight-${card.accent}">
        <div class="insight-top">
          <span class="insight-kicker">${card.kicker}</span>
          <span class="insight-period">${card.period}</span>
        </div>
        <h3 class="insight-headline">${card.headline}</h3>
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
        <div class="insight-badge">${card.deltaBadge}</div>
        <p class="insight-body">${card.narrative}</p>
        <div class="insight-source">Source: ${card.source}</div>
      </article>
    `
    )
    .join("");
}

function setupSince2020Controls() {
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

function updateEcosystemBar() {
  const eco = state.dataset.ecosystem;
  const items = state.ecosystemTab === "apps" ? eco.top_apps : eco.top_banks;
  const titleEl = $("ecosystem-bar-title");
  const subEl = $("ecosystem-bar-sub");

  if (state.ecosystemTab === "apps") {
    const top2 = (eco.top_apps[0].volume_share_pct + eco.top_apps[1].volume_share_pct).toFixed(1);
    titleEl.textContent = `Top 10 UPI Apps by Transaction Share (${eco.month})`;
    subEl.textContent = `PhonePe (${eco.top_apps[0].volume_share_pct}%) and Google Pay (${eco.top_apps[1].volume_share_pct}%) handle ${top2}% of all UPI volume; hover any bar for value and avg ticket size.`;
  } else {
    titleEl.textContent = `Top 10 Remitter Banks on UPI (${eco.month})`;
    subEl.textContent = `${eco.top_banks[0].bank} alone originates ${eco.top_banks[0].volume_share_pct}% of UPI transactions (${formatVolumeMn(eco.top_banks[0].volume_mn)}), nearly 3.8× #2 ${eco.top_banks[1].bank}.`;
  }

  state.charts.ecosystem = renderEcosystemBarChart(
    $("ecosystem-bar-chart"),
    state.charts.ecosystem,
    items,
    state.ecosystemTab
  );
}

function setupEcosystemSection(dataset) {
  state.charts.p2m = renderP2mChart($("p2m-chart"), state.charts.p2m, dataset.ecosystem.p2p_p2m);

  document.querySelectorAll("[data-eco-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ecosystemTab = btn.dataset.ecoTab;
      document.querySelectorAll("[data-eco-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateEcosystemBar();
    });
  });

  updateEcosystemBar();
}

function renderAnalystResponse(res, fallbackNote = null) {
  const box = $("analyst-output");
  const modePill =
    res.mode === "gemini"
      ? `<span class="mode-pill mode-gemini">Gemini API (Grounded BYOK)</span>`
      : `<span class="mode-pill mode-local">Zero-Key Local Engine</span>`;

  const metricsHtml =
    res.metrics && res.metrics.length > 0
      ? `<div class="analyst-metrics">${res.metrics
          .map(
            (m) => `<div class="analyst-metric"><span>${m.label}</span><strong>${m.value}</strong></div>`
          )
          .join("")}</div>`
      : "";

  const warnHtml = fallbackNote ? `<div class="analyst-fallback-note">${fallbackNote}</div>` : "";

  box.innerHTML = `
    <div class="analyst-answer-header">
      <h4>${res.title}</h4>
      ${modePill}
    </div>
    ${warnHtml}
    <p class="analyst-answer-text">${res.answer}</p>
    ${metricsHtml}
    <div class="analyst-sources">
      <strong>Verified Sources:</strong> ${res.sources.join(" · ")}
    </div>
  `;
}

function setupAnalyst(dataset) {
  const chipsContainer = $("analyst-chips");
  chipsContainer.innerHTML = STARTER_QUESTIONS.map(
    (q) => `<button type="button" class="chip-btn">${q}</button>`
  ).join("");

  const input = $("analyst-input");
  const keyInput = $("gemini-key-input");
  const modeStatus = $("analyst-mode-status");

  const savedKey = window.sessionStorage.getItem("india_macro_gemini_key") || "";
  if (savedKey) {
    keyInput.value = savedKey;
    modeStatus.textContent = "Gemini BYOK Active";
    modeStatus.classList.add("gemini-on");
  }

  $("save-gemini-key").addEventListener("click", () => {
    const val = keyInput.value.trim();
    if (val) {
      window.sessionStorage.setItem("india_macro_gemini_key", val);
      modeStatus.textContent = "Gemini BYOK Active";
      modeStatus.classList.add("gemini-on");
    } else {
      window.sessionStorage.removeItem("india_macro_gemini_key");
      modeStatus.textContent = "Zero-Key Local Mode";
      modeStatus.classList.remove("gemini-on");
    }
  });

  $("clear-gemini-key").addEventListener("click", () => {
    keyInput.value = "";
    window.sessionStorage.removeItem("india_macro_gemini_key");
    modeStatus.textContent = "Zero-Key Local Mode";
    modeStatus.classList.remove("gemini-on");
  });

  const handleQuery = async (questionText) => {
    const q = questionText.trim();
    if (!q) return;
    input.value = q;

    const apiKey = window.sessionStorage.getItem("india_macro_gemini_key") || keyInput.value.trim();
    if (apiKey) {
      $("analyst-output").innerHTML = `<div class="analyst-loading">Querying Gemini with verified NPCI, World Bank & RBI data...</div>`;
      try {
        const res = await askGeminiAnalyst(q, apiKey, dataset);
        renderAnalystResponse(res);
        return;
      } catch (err) {
        const fallback = answerLocally(q, dataset);
        renderAnalystResponse(
          fallback,
          `Gemini call unavailable (${err.message}). Showing verified Zero-Key Local answer instead.`
        );
        return;
      }
    }

    const res = answerLocally(q, dataset);
    renderAnalystResponse(res);
  };

  $("analyst-form").addEventListener("submit", (e) => {
    e.preventDefault();
    handleQuery(input.value);
  });

  chipsContainer.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => handleQuery(btn.textContent));
  });

  // Render an immediate grounded executive brief on page load
  renderAnalystResponse(answerLocally("How big is UPI compared to India's GDP?", dataset));
}

function renderSourcesFooter(dataset) {
  const list = $("sources-list");
  list.innerHTML = dataset.metadata.sources
    .map(
      (s) => `
      <li>
        <a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name}</a>
        <span class="source-cov">${s.coverage}</span>
      </li>
    `
    )
    .join("");

  const cov = dataset.metadata.coverage;
  $("masthead-coverage").textContent =
    `NPCI ${dataset.upi_monthly[0].label} – ${dataset.upi_monthly[dataset.upi_monthly.length - 1].label} (${cov.upi_months_count} mos) · World Bank ${cov.macro_start_year}–${cov.macro_end_year} · RBI ${cov.rbi_rates_as_of}`;
}

async function init() {
  try {
    const resp = await fetch("./data/india-macro-upi.json");
    if (!resp.ok) throw new Error(`Failed to load dataset (HTTP ${resp.status})`);
    const dataset = await resp.json();
    state.dataset = dataset;

    renderSourcesFooter(dataset);
    renderHeroStrip(dataset);
    setupTimelineControls(dataset);
    setupComparisonCalculator(dataset);
    setupMacroControls(dataset);
    setupSince2020Controls();
    setupEcosystemSection(dataset);
    setupAnalyst(dataset);
  } catch (err) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div style="background:#fee2e2;color:#991b1b;padding:16px;font-family:sans-serif;">Data load error: ${err.message}</div>`
    );
  }
}

init();
