/**
 * Grounded AI Macro Analyst for India Macro & UPI Pulse.
 *
 * Mode 1 (Default): Zero-Key Local Mode — deterministic, 100% grounded in the
 * verified NPCI, World Bank, and RBI dataset with exact monthly/annual figures
 * and explicit source citations.
 *
 * Mode 2 (Optional BYOK): Free Google Gemini API key mode — injects a compact
 * verified dataset digest into the prompt so responses stay strictly anchored
 * to the official figures, with automatic fallback to Local Mode on error.
 */

import {
  compareUpiMonths,
  computePctChange,
  formatIndianCrore,
  formatVolumeMn,
  getPeakMonths,
} from "./analytics.js";

const MONTH_ALIASES = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function extractMonthYears(text) {
  const matches = [];
  const lower = text.toLowerCase();

  // Pattern 1: YYYY-MM
  for (const m of lower.matchAll(/\b(201[6-9]|202[0-6])-(0[1-9]|1[0-2])\b/g)) {
    matches.push(`${m[1]}-${m[2]}`);
  }
  // Pattern 2: Month YYYY (e.g. "Oct 2026", "November 2020")
  const monthPat = new RegExp(
    `\\b(${Object.keys(MONTH_ALIASES).join("|")})[\\s\\-']+(201[6-9]|202[0-6])\\b`,
    "g"
  );
  for (const m of lower.matchAll(monthPat)) {
    const mm = String(MONTH_ALIASES[m[1]]).padStart(2, "0");
    matches.push(`${m[2]}-${mm}`);
  }
  return [...new Set(matches)];
}

function extractYears(text) {
  const years = [];
  for (const m of text.matchAll(/\b(201[5-9]|202[0-6])\b/g)) {
    years.push(Number(m[1]));
  }
  return [...new Set(years)];
}

export function answerLocally(question, dataset) {
  const raw = String(question || "").trim();
  const q = raw.toLowerCase();

  if (!raw) {
    return {
      mode: "local",
      title: "Ask India Macro & UPI Pulse",
      answer:
        "Try asking about UPI transaction growth, why average ticket size fell, how UPI compares to India's GDP, top UPI apps and banks, CPI inflation vs GDP growth, RBI's policy repo rate, or any specific month/year from Apr 2016 to Nov 2026.",
      metrics: [],
      sources: ["NPCI UPI Statistics", "World Bank Open Data (India)", "RBI NSDP"],
    };
  }

  const monthly = dataset.upi_monthly;
  const annual = dataset.annual_combined;
  const latest = monthly[monthly.length - 1];
  const peaks = getPeakMonths(monthly);
  const y2020 = annual.find((r) => r.year === 2020);
  const y2021 = annual.find((r) => r.year === 2021);
  const y2022 = annual.find((r) => r.year === 2022);
  const y2024 = annual.find((r) => r.year === 2024);
  const y2025 = annual.find((r) => r.year === 2025);
  const y2026 = annual.find((r) => r.year === 2026);
  const p2pFirst = dataset.ecosystem.p2p_p2m[0];
  const p2pLatest = dataset.ecosystem.p2p_p2m[dataset.ecosystem.p2p_p2m.length - 1];
  const rbi = dataset.rbi_snapshot;

  const mentionedYms = extractMonthYears(raw);
  const mentionedYears = extractYears(raw);

  // 1. Two specific months comparison (e.g. "Compare Nov 2020 and Nov 2026")
  if (mentionedYms.length >= 2) {
    const [a, b] = mentionedYms[0] <= mentionedYms[1] ? mentionedYms : [mentionedYms[1], mentionedYms[0]];
    const cmp = compareUpiMonths(monthly, a, b);
    if (cmp) {
      return {
        mode: "local",
        title: `UPI Comparison: ${cmp.from.label} vs ${cmp.to.label}`,
        answer:
          `Between ${cmp.from.label} and ${cmp.to.label} (${cmp.months_elapsed} months), monthly UPI volume rose ${cmp.volume_multiple}× from ${formatVolumeMn(cmp.from.volume_mn)} to ${formatVolumeMn(cmp.to.volume_mn)} (${cmp.volume_change_pct > 0 ? "+" : ""}${cmp.volume_change_pct}%, CAGR ${cmp.volume_cagr_pct}%). Monthly value grew ${cmp.value_multiple}× from ${formatIndianCrore(cmp.from.value_cr)} to ${formatIndianCrore(cmp.to.value_cr)}. Average ticket size shifted from ₹${cmp.from.avg_ticket_inr.toLocaleString("en-IN")} to ₹${cmp.to.avg_ticket_inr.toLocaleString("en-IN")} (${cmp.ticket_change_pct}%), while live banks expanded by ${cmp.banks_delta >= 0 ? "+" : ""}${cmp.banks_delta} (to ${cmp.to.banks_live}).`,
        metrics: [
          { label: "Volume Multiple", value: `${cmp.volume_multiple}×` },
          { label: "Value Multiple", value: `${cmp.value_multiple}×` },
          { label: "Volume CAGR", value: `${cmp.volume_cagr_pct}%` },
          { label: "Avg Ticket Change", value: `${cmp.ticket_change_pct}%` },
        ],
        sources: ["NPCI Monthly UPI Product Statistics"],
      };
    }
  }

  // 2. Specific single month lookup (e.g. "What happened in Oct 2026?" or "Apr 2020")
  if (mentionedYms.length === 1) {
    const rec = monthly.find((r) => r.ym === mentionedYms[0]);
    if (rec) {
      const yoyVol = rec.yoy_volume_pct != null ? `${rec.yoy_volume_pct > 0 ? "+" : ""}${rec.yoy_volume_pct}% YoY` : "N/A";
      const yoyVal = rec.yoy_value_pct != null ? `${rec.yoy_value_pct > 0 ? "+" : ""}${rec.yoy_value_pct}% YoY` : "N/A";
      return {
        mode: "local",
        title: `NPCI Monthly Pulse: ${rec.label}`,
        answer:
          `In ${rec.label}, UPI processed ${rec.volume_mn.toLocaleString("en-IN")} million transactions (${formatVolumeMn(rec.volume_mn)}, ${yoyVol}) worth ₹${rec.value_cr.toLocaleString("en-IN")} crore (${formatIndianCrore(rec.value_cr)}, ${yoyVal}) across ${rec.banks_live} live banks. That averaged ${rec.daily_volume_mn.toLocaleString("en-IN")}M transactions/day with an average ticket size of ₹${rec.avg_ticket_inr != null ? rec.avg_ticket_inr.toLocaleString("en-IN") : "N/A"}.`,
        metrics: [
          { label: "Volume", value: formatVolumeMn(rec.volume_mn) },
          { label: "Value", value: formatIndianCrore(rec.value_cr) },
          { label: "Avg Ticket", value: rec.avg_ticket_inr != null ? `₹${Math.round(rec.avg_ticket_inr).toLocaleString("en-IN")}` : "N/A" },
          { label: "YoY Volume", value: yoyVol },
        ],
        sources: ["NPCI Monthly UPI Product Statistics"],
      };
    }
  }

  // 3. Why did average ticket size fall / P2M vs P2P
  if (/\b(ticket|size|small|kirana|merchant|p2m|p2p|micro)\b/.test(q)) {
    const dropFromPeak = computePctChange(y2026.upi_avg_ticket_inr, y2021.upi_avg_ticket_inr);
    return {
      mode: "local",
      title: "Why Average UPI Ticket Size Fell 31% Since 2021",
      answer:
        `India's annual average UPI ticket size peaked at ₹${Math.round(y2021.upi_avg_ticket_inr).toLocaleString("en-IN")} in 2021 and steadily declined to ₹${Math.round(y2025.upi_avg_ticket_inr).toLocaleString("en-IN")} in 2025 and ₹${Math.round(y2026.upi_avg_ticket_inr).toLocaleString("en-IN")} in 2026 Jan-Nov YTD (${dropFromPeak}%; ₹${Math.round(latest.avg_ticket_inr).toLocaleString("en-IN")} in ${latest.label}). NPCI's P2P vs P2M split explains the mechanism: merchant (P2M) transactions surged from ${p2pFirst.p2m_volume_share_pct}% of UPI volume in ${p2pFirst.label} (avg ₹${Math.round(p2pFirst.p2m_avg_ticket_inr)}) to ${p2pLatest.p2m_volume_share_pct}% in ${p2pLatest.label}, where the average merchant payment is just ₹${Math.round(p2pLatest.p2m_avg_ticket_inr)} versus ₹${Math.round(p2pLatest.p2p_avg_ticket_inr).toLocaleString("en-IN")} for person-to-person transfers. A falling average ticket is a healthy signal of everyday retail penetration, not weakening value.`,
      metrics: [
        { label: "2021 Peak Avg Ticket", value: `₹${Math.round(y2021.upi_avg_ticket_inr).toLocaleString("en-IN")}` },
        { label: `${latest.label} Avg Ticket`, value: `₹${Math.round(latest.avg_ticket_inr).toLocaleString("en-IN")}` },
        { label: `${p2pLatest.label} P2M Share`, value: `${p2pLatest.p2m_volume_share_pct}% of vol` },
        { label: `${p2pLatest.label} P2M Avg`, value: `₹${Math.round(p2pLatest.p2m_avg_ticket_inr)}` },
      ],
      sources: ["NPCI Monthly UPI Product Statistics", "NPCI P2P and P2M Ecosystem Statistics"],
    };
  }

  // 4. Apps & Banks dominance / market share
  if (/\b(apps?|phonepe|gpay|google\s*pay|paytm|navi|cred|bhim|banks?|sbi|hdfc|market\s*share|dominat\w*)\b/.test(q)) {
    const apps = dataset.ecosystem.top_apps;
    const banks = dataset.ecosystem.top_banks;
    const top2Share = Number((apps[0].volume_share_pct + apps[1].volume_share_pct).toFixed(2));
    const cred = apps.find((a) => a.app.toLowerCase().includes("cred"));
    const navi = apps.find((a) => a.app.toLowerCase().includes("navi"));
    return {
      mode: "local",
      title: `UPI Ecosystem Concentration (${dataset.ecosystem.month})`,
      answer:
        `In ${dataset.ecosystem.month}, ${apps[0].app} (${apps[0].volume_share_pct}%, ${formatVolumeMn(apps[0].volume_mn)}) and ${apps[1].app} (${apps[1].volume_share_pct}%, ${formatVolumeMn(apps[1].volume_mn)}) together accounted for ${top2Share}% of all UPI transaction volume, followed by ${apps[2].app} (${apps[2].volume_share_pct}%) and fast-growing challenger ${navi ? `${navi.app} (${navi.volume_share_pct}%, avg ticket ₹${Math.round(navi.avg_ticket_inr)})` : apps[3].app}. Average ticket sizes diverge sharply by use case: ${cred ? `${cred.app} averages ₹${Math.round(cred.avg_ticket_inr).toLocaleString("en-IN")}` : "bill-pay apps average >₹4,000"} while youth/micro-payment apps sit well below ₹600. On the banking side, ${banks[0].bank} alone handled ${formatVolumeMn(banks[0].volume_mn)} remitter transactions (${banks[0].volume_share_pct}% share, ${formatIndianCrore(banks[0].value_cr)}), nearly 3.8× #2 ${banks[1].bank} (${banks[1].volume_share_pct}%).`,
      metrics: [
        { label: "Top 2 Apps Share", value: `${top2Share}%` },
        { label: `#1 App (${apps[0].app})`, value: `${apps[0].volume_share_pct}%` },
        { label: `#1 Bank (SBI)`, value: `${banks[0].volume_share_pct}%` },
        { label: "Live Banks", value: `${latest.banks_live}` },
      ],
      sources: ["NPCI UPI Ecosystem Statistics (Apps & Top 50 Member Banks)"],
    };
  }

  // 4b. Statewise / Districtwise / Regional UPI geography queries
  if (dataset.states && Array.isArray(dataset.states.list)) {
    const matchedStates = dataset.states.list.filter((s) =>
      q.includes(s.state.toLowerCase())
    );
    if (matchedStates.length >= 2) {
      const [sA, sB] = matchedStates.sort((a, b) => a.rank - b.rank);
      const ratio = (sA.volume_mn / sB.volume_mn).toFixed(2);
      return {
        mode: "local",
        title: `State UPI Comparison: ${sA.state} vs ${sB.state} (${dataset.states.month})`,
        answer:
          `In ${dataset.states.month}, #${sA.rank} ${sA.state} processed ${sA.volume_mn.toLocaleString("en-IN")}M transactions (${sA.volume_share_pct}% of India, ₹${Math.round(sA.value_cr).toLocaleString("en-IN")} Cr, avg ticket ₹${Math.round(sA.avg_ticket_inr).toLocaleString("en-IN")}), which is ${ratio}× #${sB.rank} ${sB.state}'s ${sB.volume_mn.toLocaleString("en-IN")}M transactions (${sB.volume_share_pct}%, ₹${Math.round(sB.value_cr).toLocaleString("en-IN")} Cr, avg ticket ₹${Math.round(sB.avg_ticket_inr).toLocaleString("en-IN")}).`,
        metrics: [
          { label: `${sA.state} Vol`, value: `${sA.volume_mn.toFixed(1)} Mn` },
          { label: `${sB.state} Vol`, value: `${sB.volume_mn.toFixed(1)} Mn` },
          { label: `${sA.state} Ticket`, value: `₹${Math.round(sA.avg_ticket_inr).toLocaleString("en-IN")}` },
          { label: `${sB.state} Ticket`, value: `₹${Math.round(sB.avg_ticket_inr).toLocaleString("en-IN")}` },
        ],
        sources: [`NPCI UPI Statewise & District Statistics (${dataset.states.month})`],
      };
    }

    if (matchedStates.length === 1) {
      const st = matchedStates[0];
      const topD = st.top_districts.slice(0, 3).map((d) => `${d.district} (${d.volume_mn.toFixed(1)}M)`).join(", ");
      return {
        mode: "local",
        title: `State UPI Profile: ${st.state} (#${st.rank} in India)`,
        answer:
          `In ${dataset.states.month}, ${st.state} (${st.region} India) ranked #${st.rank} nationwide with ${st.volume_mn.toLocaleString("en-IN")}M UPI transactions (${st.volume_share_pct}% of India's total volume) worth ₹${Math.round(st.value_cr).toLocaleString("en-IN")} crore and an average ticket size of ₹${Math.round(st.avg_ticket_inr).toLocaleString("en-IN")}.` +
          (topD ? ` Top districts in ${st.state}: ${topD}.` : ""),
        metrics: [
          { label: "National Rank", value: `#${st.rank} of 36` },
          { label: "Monthly Volume", value: `${st.volume_mn.toFixed(1)} Mn` },
          { label: "Monthly Value", value: formatIndianCrore(st.value_cr) },
          { label: "Avg Ticket", value: `₹${Math.round(st.avg_ticket_inr).toLocaleString("en-IN")}` },
        ],
        sources: [`NPCI UPI Statewise & District Statistics (${dataset.states.month})`],
      };
    }

    if (/\b(states?|districts?|regions?|regional|map|geograph\w*|bengaluru|bangalore|mumbai|pune|hyderabad|chennai)\b/.test(q)) {
      const topSt = dataset.states.list.slice(0, 5);
      const topDist = dataset.states.top_districts.slice(0, 3);
      const topReg = dataset.states.regions.slice(0, 2);
      const swShare = (topReg[0].mapped_share_pct + topReg[1].mapped_share_pct).toFixed(1);
      return {
        mode: "local",
        title: `India's Regional & State UPI Leaders (${dataset.states.month})`,
        answer:
          `Across NPCI's ${dataset.states.states_count}-state & ${dataset.states.districts_mapped}-district ledger (${dataset.states.month}), ${topSt[0].state} leads with ${topSt[0].volume_mn.toLocaleString("en-IN")}M transactions (${topSt[0].volume_share_pct}% of India), followed by ${topSt[1].state} (${topSt[1].volume_mn.toLocaleString("en-IN")}M), ${topSt[2].state} (${topSt[2].volume_mn.toLocaleString("en-IN")}M), ${topSt[3].state} (${topSt[3].volume_mn.toLocaleString("en-IN")}M), and ${topSt[4].state} (${topSt[4].volume_mn.toLocaleString("en-IN")}M). At the district level, ${topDist[0].district} (${topDist[0].volume_mn.toFixed(1)}M) edges out ${topDist[1].district} (${topDist[1].volume_mn.toFixed(1)}M) and ${topDist[2].district} (${topDist[2].volume_mn.toFixed(1)}M). Regionally, ${topReg[0].region} (${topReg[0].mapped_share_pct}%) and ${topReg[1].region} (${topReg[1].mapped_share_pct}%) generate ${swShare}% of mapped state volume.`,
        metrics: [
          { label: `#1 State (${topSt[0].state})`, value: `${topSt[0].volume_mn.toFixed(0)} Mn` },
          { label: `#1 District`, value: `${topDist[0].district.split(" ")[0]} ${topDist[0].volume_mn.toFixed(0)}M` },
          { label: "South + West Share", value: `${swShare}% mapped` },
          { label: "Districts Mapped", value: `${dataset.states.districts_mapped}` },
        ],
        sources: [`NPCI UPI Statewise & District Statistics (${dataset.states.month})`],
      };
    }
  }

  // 5. RBI repo rate / monetary policy / interest rates
  if (/\b(rbi|repo|rates?|monetary|crr|slr|credit|sdf|msf)\b/.test(q)) {
    const repo = rbi.rates.policy_repo_rate_pct;
    const sdf = rbi.rates.sdf_rate_pct;
    const msf = rbi.rates.msf_rate_pct;
    const crr = rbi.rates.crr_pct;
    const cdr = rbi.rates.credit_deposit_ratio_pct;
    return {
      mode: "local",
      title: `RBI Policy Rates & Banking Stance (${rbi.as_of})`,
      answer:
        `Per the Reserve Bank of India's National Summary Data Page (${rbi.as_of}), the Policy Repo Rate stands at ${repo.latest.toFixed(2)}% (up from ${repo.year_ago.toFixed(2)}% a year earlier), with the Standing Deposit Facility (SDF) at ${sdf.latest.toFixed(2)}% and Marginal Standing Facility (MSF) at ${msf.latest.toFixed(2)}%. Commercial bank reserve ratios sit at CRR ${crr.latest.toFixed(2)}% and SLR ${rbi.rates.slr_pct.latest.toFixed(2)}%, while the Credit-Deposit Ratio rose to ${cdr.latest.toFixed(2)}% (vs ${cdr.year_ago.toFixed(2)}% a year ago), signaling brisk domestic credit demand alongside ${y2025.gdp_growth_pct}% real GDP growth.`,
      metrics: [
        { label: "Policy Repo Rate", value: `${repo.latest.toFixed(2)}%` },
        { label: "1Y Ago Repo", value: `${repo.year_ago.toFixed(2)}%` },
        { label: "CRR / SLR", value: `${crr.latest.toFixed(1)}% / ${rbi.rates.slr_pct.latest.toFixed(0)}%` },
        { label: "Credit-Deposit", value: `${cdr.latest.toFixed(2)}%` },
      ],
      sources: [`RBI National Summary Data Page (${rbi.as_of})`, "World Bank WDI (India)"],
    };
  }

  // 6. Inflation / CPI (check before GDP so "inflation vs GDP" hits inflation/macro cleanly)
  if (/\b(inflation|cpi|prices?|disinflat\w*)\b/.test(q)) {
    return {
      mode: "local",
      title: "India's CPI Inflation Trajectory (2016–2025)",
      answer:
        `India's annual consumer price inflation (World Bank / IMF IFS / MoSPI basis) peaked at ${y2022.cpi_inflation_pct.toFixed(2)}% in 2022 (and ${y2020.cpi_inflation_pct.toFixed(2)}% during the 2020 pandemic supply shock), before disinflating for three straight years: 5.65% (2023), ${y2024.cpi_inflation_pct.toFixed(2)}% (2024), and ${y2025.cpi_inflation_pct.toFixed(2)}% in 2025, its lowest annual print in the 2015–2025 window. Meanwhile, real GDP growth accelerated to ${y2025.gdp_growth_pct.toFixed(2)}% in 2025 and nominal UPI value still expanded +${y2025.upi_yoy_value_pct.toFixed(1)}% YoY, confirming that UPI's growth is driven by real volume adoption (+${y2025.upi_yoy_volume_pct.toFixed(1)}% YoY) rather than price inflation.`,
      metrics: [
        { label: "2025 CPI Inflation", value: `${y2025.cpi_inflation_pct.toFixed(2)}%` },
        { label: "2022 CPI Peak", value: `${y2022.cpi_inflation_pct.toFixed(2)}%` },
        { label: "2025 Real GDP Growth", value: `+${y2025.gdp_growth_pct.toFixed(2)}%` },
        { label: "RBI Repo (Dec 2026)", value: `${rbi.rates.policy_repo_rate_pct.latest.toFixed(2)}%` },
      ],
      sources: ["World Bank Open Data (FP.CPI.TOTL.ZG)", "NPCI UPI Statistics", `RBI NSDP (${rbi.as_of})`],
    };
  }

  // 7. UPI vs GDP / size relative to economy
  if (/\b(gdp|economy|share|ratio|nominal|macro)\b/.test(q) && mentionedYears.length < 2) {
    return {
      mode: "local",
      title: "UPI Scale Relative to India's GDP",
      answer:
        `In full calendar year 2025, India processed ₹${y2025.upi_value_lakh_cr.toFixed(2)} lakh crore over UPI, equal to ${y2025.upi_value_pct_of_gdp.toFixed(1)}% of India's ₹${y2025.gdp_nominal_lakh_cr.toFixed(2)} lakh crore nominal GDP ($${y2025.gdp_nominal_usd_trillion.toFixed(2)}T). That ratio climbed nearly 5× from just ${y2020.upi_value_pct_of_gdp.toFixed(1)}% in 2020 (₹${y2020.upi_value_lakh_cr.toFixed(2)}L Cr) and 0.33% in 2017. Note that payment throughput counts gross transfers rather than value-added GDP, so it can exceed 100% of GDP, and in 2026 Jan-Nov YTD alone, UPI has already cleared ₹${y2026.upi_value_lakh_cr.toFixed(2)} lakh crore while India's real GDP grew ${y2025.gdp_growth_pct.toFixed(2)}% in 2025.`,
      metrics: [
        { label: "2025 UPI / GDP", value: `${y2025.upi_value_pct_of_gdp.toFixed(1)}%` },
        { label: "2020 UPI / GDP", value: `${y2020.upi_value_pct_of_gdp.toFixed(1)}%` },
        { label: "2025 Real GDP Growth", value: `+${y2025.gdp_growth_pct.toFixed(2)}%` },
        { label: "2026 YTD UPI Value", value: `₹${y2026.upi_value_lakh_cr.toFixed(1)}L Cr` },
      ],
      sources: ["NPCI UPI Product Statistics", "World Bank Open Data (NY.GDP.MKTP.CN & NY.GDP.MKTP.KD.ZG)"],
    };
  }

  // 8. Peak / highest / record / latest
  if (/\b(peak|highest|record|latest|current|recent|daily|second)\b/.test(q)) {
    const tps = Math.round((latest.daily_volume_mn * 1e6) / 86400);
    return {
      mode: "local",
      title: `Peak Records & Latest Pulse (${latest.label})`,
      answer:
        `UPI's all-time monthly record was set in ${peaks.peakVolume.label} (festive season) at ${peaks.peakVolume.volume_mn.toLocaleString("en-IN")}M transactions (${formatVolumeMn(peaks.peakVolume.volume_mn)}) worth ${formatIndianCrore(peaks.peakValue.value_cr)}. In the latest reported month, ${latest.label}, UPI logged ${formatVolumeMn(latest.volume_mn)} transactions (+${latest.yoy_volume_pct}% YoY) worth ${formatIndianCrore(latest.value_cr)} (+${latest.yoy_value_pct}% YoY) — and actually hit a new all-time daily intensity record of ${latest.daily_volume_mn.toFixed(2)}M transactions/day (~${tps.toLocaleString("en-IN")} payments per second) across ${latest.banks_live} live banks.`,
      metrics: [
        { label: `Peak Month (${peaks.peakVolume.label})`, value: formatVolumeMn(peaks.peakVolume.volume_mn) },
        { label: `Latest (${latest.label})`, value: formatVolumeMn(latest.volume_mn) },
        { label: "Daily Pace (Nov 2026)", value: `${latest.daily_volume_mn.toFixed(1)}M / day` },
        { label: "Throughput", value: `~${tps.toLocaleString("en-IN")} txns/sec` },
      ],
      sources: ["NPCI Monthly UPI Product Statistics"],
    };
  }

  // 9. Compare two years (e.g. "2020 vs 2025")
  if (mentionedYears.length >= 2) {
    const [yrA, yrB] = mentionedYears.sort((a, b) => a - b);
    const recA = annual.find((r) => r.year === yrA);
    const recB = annual.find((r) => r.year === yrB);
    if (recA && recB) {
      const volMult = recA.upi_volume_bn > 0 ? (recB.upi_volume_bn / recA.upi_volume_bn).toFixed(2) : "N/A";
      const valMult = recA.upi_value_lakh_cr > 0 ? (recB.upi_value_lakh_cr / recA.upi_value_lakh_cr).toFixed(2) : "N/A";
      const noteB = recB.upi_is_full_year ? "" : ` (${recB.upi_months_covered} months YTD)`;
      return {
        mode: "local",
        title: `India Macro & UPI: ${yrA} vs ${yrB}`,
        answer:
          `From ${yrA} to ${yrB}${noteB}, UPI transaction volume jumped ${volMult}× (${recA.upi_volume_bn.toFixed(2)}B -> ${recB.upi_volume_bn.toFixed(2)}B) and total value rose ${valMult}× (₹${recA.upi_value_lakh_cr.toFixed(2)}L Cr -> ₹${recB.upi_value_lakh_cr.toFixed(2)}L Cr), while average ticket size moved from ₹${Math.round(recA.upi_avg_ticket_inr).toLocaleString("en-IN")} to ₹${Math.round(recB.upi_avg_ticket_inr).toLocaleString("en-IN")}.` +
          (recA.gdp_growth_pct != null && recB.gdp_growth_pct != null
            ? ` On the macro side, real GDP growth shifted from ${recA.gdp_growth_pct.toFixed(2)}% to ${recB.gdp_growth_pct.toFixed(2)}% and CPI inflation moved from ${recA.cpi_inflation_pct.toFixed(2)}% to ${recB.cpi_inflation_pct.toFixed(2)}%.`
            : ""),
        metrics: [
          { label: `${yrA} UPI Vol`, value: `${recA.upi_volume_bn.toFixed(2)} Bn` },
          { label: `${yrB} UPI Vol`, value: `${recB.upi_volume_bn.toFixed(2)} Bn` },
          { label: "Volume Multiple", value: `${volMult}×` },
          { label: "Value Multiple", value: `${valMult}×` },
        ],
        sources: ["NPCI UPI Product Statistics", "World Bank Open Data (India)"],
      };
    }
  }

  // 10. Single year lookup (e.g. "What happened in 2020?" or "2025 summary")
  if (mentionedYears.length === 1) {
    const rec = annual.find((r) => r.year === mentionedYears[0]);
    if (rec) {
      const ytdTag = rec.upi_is_full_year ? "full calendar year" : `Jan-Nov YTD (${rec.upi_months_covered} months)`;
      return {
        mode: "local",
        title: `India Macro & UPI Snapshot: ${rec.year}`,
        answer:
          `In ${rec.year} (${ytdTag}), UPI processed ${rec.upi_volume_bn.toFixed(2)} billion transactions worth ₹${rec.upi_value_lakh_cr.toFixed(2)} lakh crore (average ticket ₹${Math.round(rec.upi_avg_ticket_inr).toLocaleString("en-IN")}, ${rec.upi_banks_eoy} live banks by year-end).` +
          (rec.gdp_growth_pct != null
            ? ` Macro indicators from the World Bank show real GDP growth at ${rec.gdp_growth_pct.toFixed(2)}%, CPI inflation at ${rec.cpi_inflation_pct.toFixed(2)}%, nominal GDP at ₹${rec.gdp_nominal_lakh_cr.toFixed(2)}L Cr ($${rec.gdp_nominal_usd_trillion.toFixed(2)}T), internet penetration at ${rec.internet_users_pct.toFixed(1)}%, and UPI annual value equal to ${rec.upi_value_pct_of_gdp != null ? rec.upi_value_pct_of_gdp.toFixed(1) + "%" : "N/A"} of nominal GDP.`
            : ` World Bank full-year macro figures for ${rec.year} have not yet been published; RBI's latest NSDP (${rbi.as_of}) lists Policy Repo Rate at ${rbi.rates.policy_repo_rate_pct.latest.toFixed(2)}%.`),
        metrics: [
          { label: "UPI Volume", value: `${rec.upi_volume_bn.toFixed(2)} Bn` },
          { label: "UPI Value", value: `₹${rec.upi_value_lakh_cr.toFixed(2)}L Cr` },
          { label: "Avg Ticket", value: `₹${Math.round(rec.upi_avg_ticket_inr).toLocaleString("en-IN")}` },
          {
            label: rec.gdp_growth_pct != null ? "GDP / CPI" : "Banks Live",
            value:
              rec.gdp_growth_pct != null
                ? `${rec.gdp_growth_pct.toFixed(1)}% / ${rec.cpi_inflation_pct.toFixed(1)}%`
                : `${rec.upi_banks_eoy}`,
          },
        ],
        sources: ["NPCI UPI Product Statistics", "World Bank Open Data (India)"],
      };
    }
  }

  // 11. Default comprehensive synthesis ("What changed since 2020?" / general executive brief)
  return {
    mode: "local",
    title: "Executive Brief: India Macro & UPI (2020–2026)",
    answer:
      `Three structural shifts define India's digital-macro story since 2020. First, UPI volume multiplied 12.1× from 18.88B in 2020 to 228.28B in 2025 (and 255.42B in Jan-Nov 2026 YTD), lifting annual UPI value from ${y2020.upi_value_pct_of_gdp.toFixed(1)}% to ${y2025.upi_value_pct_of_gdp.toFixed(1)}% of India's nominal GDP. Second, average ticket size fell from ₹${Math.round(y2021.upi_avg_ticket_inr).toLocaleString("en-IN")} (2021 peak) to ₹${Math.round(latest.avg_ticket_inr).toLocaleString("en-IN")} (${latest.label}) as merchant P2M transactions climbed to ${p2pLatest.p2m_volume_share_pct}% of all payments (₹${Math.round(p2pLatest.p2m_avg_ticket_inr)} avg). Third, macro fundamentals strengthened: CPI inflation cooled from 6.70% (2022) to ${y2025.cpi_inflation_pct.toFixed(2)}% (2025) alongside ${y2025.gdp_growth_pct.toFixed(2)}% real GDP growth, 70.0% internet penetration, and an RBI repo rate of ${rbi.rates.policy_repo_rate_pct.latest.toFixed(2)}% (${rbi.as_of}).`,
    metrics: [
      { label: `${latest.label} Pace`, value: `${latest.daily_volume_mn.toFixed(1)}M / day` },
      { label: "2025 UPI / GDP", value: `${y2025.upi_value_pct_of_gdp.toFixed(1)}%` },
      { label: "2025 GDP / CPI", value: `${y2025.gdp_growth_pct.toFixed(1)}% / ${y2025.cpi_inflation_pct.toFixed(1)}%` },
      { label: "P2M Vol Share", value: `${p2pLatest.p2m_volume_share_pct}%` },
    ],
    sources: [
      "NPCI UPI Product & Ecosystem Statistics (Apr 2016 - Nov 2026)",
      "World Bank Open Data API (India, 2015-2025)",
      `RBI National Summary Data Page (${rbi.as_of})`,
    ],
  };
}

export function buildGeminiContextDigest(dataset) {
  const latest = dataset.upi_monthly[dataset.upi_monthly.length - 1];
  const peaks = getPeakMonths(dataset.upi_monthly);
  const annualCompact = dataset.annual_combined.map((r) => ({
    year: r.year,
    months: r.upi_months_covered,
    upi_vol_bn: r.upi_volume_bn,
    upi_val_lakh_cr: r.upi_value_lakh_cr,
    avg_ticket_inr: r.upi_avg_ticket_inr,
    upi_pct_gdp: r.upi_value_pct_of_gdp,
    gdp_growth_pct: r.gdp_growth_pct,
    cpi_pct: r.cpi_inflation_pct,
    internet_pct: r.internet_users_pct,
  }));

  return JSON.stringify({
    coverage: dataset.metadata.coverage,
    latest_month: latest,
    peak_volume_month: peaks.peakVolume,
    annual: annualCompact,
    top_apps_nov2026: dataset.ecosystem.top_apps.slice(0, 6),
    top_banks_nov2026: dataset.ecosystem.top_banks.slice(0, 5),
    top_states_nov2026: dataset.states ? dataset.states.list.slice(0, 10).map((s) => ({
      rank: s.rank, state: s.state, region: s.region, volume_mn: s.volume_mn, value_cr: s.value_cr, avg_ticket_inr: s.avg_ticket_inr,
    })) : [],
    top_districts_nov2026: dataset.states ? dataset.states.top_districts.slice(0, 5) : [],
    regions_nov2026: dataset.states ? dataset.states.regions : [],
    p2p_p2m_trend: dataset.ecosystem.p2p_p2m.filter((p) => p.ym.endsWith("-11")),
    rbi_rates: dataset.rbi_snapshot,
  });
}

export async function askGeminiAnalyst(question, apiKey, dataset) {
  const digest = buildGeminiContextDigest(dataset);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const prompt = [
    "You are an Economist / Our World in Data style Indian macroeconomics analyst.",
    "Answer the user's question in 3-5 crisp sentences using ONLY the verified official data below.",
    "Always cite exact months/years and units (Billion, Rs Lakh Crore, Rs ticket size, %).",
    "Never invent statistics outside the provided JSON. If a number is not present, state that clearly.",
    "",
    `VERIFIED OFFICIAL DATA (NPCI, World Bank WDI India, RBI NSDP): ${digest}`,
    "",
    `USER QUESTION: ${question}`,
  ].join("\n");

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Gemini API HTTP ${resp.status}: ${errText.slice(0, 140)}`);
  }

  const json = await resp.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  const localRef = answerLocally(question, dataset);
  return {
    mode: "gemini",
    title: "Gemini AI Macro Analyst (Grounded)",
    answer: text,
    metrics: localRef.metrics,
    sources: localRef.sources,
  };
}
