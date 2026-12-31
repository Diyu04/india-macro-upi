/**
 * Pure analytics functions for India Macro & UPI Pulse.
 * Shared across the browser UI, Zero-Key AI Analyst, and Node unit tests.
 */

export function computeAvgTicketInr(valueCr, volumeMn) {
  if (!Number.isFinite(valueCr) || !Number.isFinite(volumeMn) || volumeMn <= 0) {
    return null;
  }
  return Number(((valueCr * 1e7) / (volumeMn * 1e6)).toFixed(2));
}

export function computePctChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) {
    return null;
  }
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(2));
}

export function computeCagrPct(startVal, endVal, years) {
  if (
    !Number.isFinite(startVal) ||
    !Number.isFinite(endVal) ||
    !Number.isFinite(years) ||
    startVal <= 0 ||
    endVal <= 0 ||
    years <= 0
  ) {
    return null;
  }
  return Number(((Math.pow(endVal / startVal, 1 / years) - 1) * 100).toFixed(2));
}

export function monthsBetween(ymA, ymB) {
  const [yA, mA] = ymA.split("-").map(Number);
  const [yB, mB] = ymB.split("-").map(Number);
  return (yB - yA) * 12 + (mB - mA);
}

export function compareUpiMonths(monthly, fromYm, toYm) {
  const start = monthly.find((r) => r.ym === fromYm);
  const end = monthly.find((r) => r.ym === toYm);
  if (!start || !end) {
    return null;
  }
  const monthDiff = monthsBetween(start.ym, end.ym);
  const years = monthDiff / 12;

  return {
    from: start,
    to: end,
    months_elapsed: monthDiff,
    years_elapsed: Number(years.toFixed(2)),
    volume_multiple:
      start.volume_mn > 0 ? Number((end.volume_mn / start.volume_mn).toFixed(2)) : null,
    value_multiple:
      start.value_cr > 0 ? Number((end.value_cr / start.value_cr).toFixed(2)) : null,
    volume_change_pct: computePctChange(end.volume_mn, start.volume_mn),
    value_change_pct: computePctChange(end.value_cr, start.value_cr),
    ticket_change_inr:
      start.avg_ticket_inr != null && end.avg_ticket_inr != null
        ? Number((end.avg_ticket_inr - start.avg_ticket_inr).toFixed(2))
        : null,
    ticket_change_pct: computePctChange(end.avg_ticket_inr, start.avg_ticket_inr),
    banks_delta: end.banks_live - start.banks_live,
    volume_cagr_pct: years > 0 ? computeCagrPct(start.volume_mn, end.volume_mn, years) : null,
    value_cagr_pct: years > 0 ? computeCagrPct(start.value_cr, end.value_cr, years) : null,
  };
}

export function getPeakMonths(monthly) {
  if (!Array.isArray(monthly) || monthly.length === 0) {
    return null;
  }
  let peakVolume = monthly[0];
  let peakValue = monthly[0];
  let peakDailyVolume = monthly[0];
  let peakTicketPost2018 = null;
  let lowestTicketPost2018 = null;

  for (const row of monthly) {
    if (row.volume_mn > peakVolume.volume_mn) peakVolume = row;
    if (row.value_cr > peakValue.value_cr) peakValue = row;
    if (row.daily_volume_mn > peakDailyVolume.daily_volume_mn) peakDailyVolume = row;
    if (row.year >= 2018 && row.avg_ticket_inr != null) {
      if (!peakTicketPost2018 || row.avg_ticket_inr > peakTicketPost2018.avg_ticket_inr) {
        peakTicketPost2018 = row;
      }
      if (!lowestTicketPost2018 || row.avg_ticket_inr < lowestTicketPost2018.avg_ticket_inr) {
        lowestTicketPost2018 = row;
      }
    }
  }

  return {
    peakVolume,
    peakValue,
    peakDailyVolume,
    peakTicketPost2018,
    lowestTicketPost2018,
  };
}

export function getMacroRange(annualCombined, startYear, endYear) {
  return annualCombined.filter(
    (r) => r.year >= startYear && r.year <= endYear && r.upi_is_full_year && r.gdp_growth_pct != null
  );
}

export function buildSince2020Insights(dataset, mode = "annual") {
  const annual = dataset.annual_combined;
  const monthly = dataset.upi_monthly;
  const y2020 = annual.find((r) => r.year === 2020);
  const y2021 = annual.find((r) => r.year === 2021);
  const y2025 = annual.find((r) => r.year === 2025);
  const y2026 = annual.find((r) => r.year === 2026);
  const y2024 = annual.find((r) => r.year === 2024);

  const nov2020 = monthly.find((r) => r.ym === "2020-11");
  const latest = monthly[monthly.length - 1];
  const p2pFirst = dataset.ecosystem.p2p_p2m[0];
  const p2pLatest = dataset.ecosystem.p2p_p2m[dataset.ecosystem.p2p_p2m.length - 1];

  const isMonthly = mode === "monthly";

  const volBefore = isMonthly ? nov2020.volume_mn / 1000 : y2020.upi_volume_bn;
  const volAfter = isMonthly ? latest.volume_mn / 1000 : y2025.upi_volume_bn;
  const volMult = Number((volAfter / volBefore).toFixed(1));

  const valBefore = isMonthly ? nov2020.value_cr / 1e5 : y2020.upi_value_lakh_cr;
  const valAfter = isMonthly ? latest.value_cr / 1e5 : y2025.upi_value_lakh_cr;
  const valMult = Number((valAfter / valBefore).toFixed(1));

  const tixBefore = isMonthly ? nov2020.avg_ticket_inr : y2020.upi_avg_ticket_inr;
  const tixAfter = isMonthly ? latest.avg_ticket_inr : y2025.upi_avg_ticket_inr;
  const tixDropPct = computePctChange(tixAfter, tixBefore);

  const banksBefore = isMonthly ? nov2020.banks_live : y2020.upi_banks_eoy;
  const banksAfter = isMonthly ? latest.banks_live : y2025.upi_banks_eoy;

  const periodTag = isMonthly ? `${nov2020.label} -> ${latest.label}` : "2020 -> 2025 (Full Year)";

  return [
    {
      id: "scale",
      kicker: isMonthly ? "Monthly Transaction Surge" : "Annual Transaction Surge",
      period: periodTag,
      headline: `${volMult}× more UPI payments`,
      beforeLabel: isMonthly ? nov2020.label : "2020",
      beforeValue: `${volBefore.toFixed(2)} Bn`,
      afterLabel: isMonthly ? latest.label : "2025",
      afterValue: `${volAfter.toFixed(2)} Bn`,
      deltaBadge: isMonthly
        ? `${latest.daily_volume_mn.toFixed(1)}M txns/day`
        : `${Math.round(y2025.upi_txns_per_capita)} txns/Indian`,
      narrative: isMonthly
        ? `Monthly UPI volume jumped from ${nov2020.volume_mn.toLocaleString("en-IN")}M in ${nov2020.label} to ${latest.volume_mn.toLocaleString("en-IN")}M in ${latest.label}, averaging ${Math.round((latest.daily_volume_mn * 1e6) / 86400).toLocaleString("en-IN")} payments every second.`
        : `Full-year UPI volume leaped from ${y2020.upi_volume_bn.toFixed(2)}B in 2020 to ${y2025.upi_volume_bn.toFixed(2)}B in 2025, and 2026 Jan-Nov YTD already reached ${y2026.upi_volume_bn.toFixed(2)}B.`,
      source: "NPCI UPI Product Statistics",
      accent: "teal",
    },
    {
      id: "gdp-share",
      kicker: "Macro Footprint",
      period: "2020 -> 2025 (Nominal GDP)",
      headline: `${y2025.upi_value_pct_of_gdp.toFixed(1)}% of nominal GDP`,
      beforeLabel: "2020 Share",
      beforeValue: `${y2020.upi_value_pct_of_gdp.toFixed(1)}%`,
      afterLabel: "2025 Share",
      afterValue: `${y2025.upi_value_pct_of_gdp.toFixed(1)}%`,
      deltaBadge: `+${(y2025.upi_value_pct_of_gdp - y2020.upi_value_pct_of_gdp).toFixed(1)} pp`,
      narrative: `Annual UPI value expanded ${valMult}× from ₹${valBefore.toFixed(2)}L Cr to ₹${valAfter.toFixed(2)}L Cr. By 2025, UPI throughput equaled ${y2025.upi_value_pct_of_gdp.toFixed(1)}% of India's ₹${y2025.gdp_nominal_lakh_cr.toFixed(1)}L Cr nominal GDP.`,
      source: "NPCI & World Bank WDI (NY.GDP.MKTP.CN)",
      accent: "crimson",
    },
    {
      id: "ticket-size",
      kicker: "Everyday Kirana Adoption",
      period: periodTag,
      headline: `${tixDropPct.toFixed(1)}% smaller avg ticket`,
      beforeLabel: isMonthly ? nov2020.label : "2020 Avg",
      beforeValue: `₹${Math.round(tixBefore).toLocaleString("en-IN")}`,
      afterLabel: isMonthly ? latest.label : "2025 Avg",
      afterValue: `₹${Math.round(tixAfter).toLocaleString("en-IN")}`,
      deltaBadge: `Merchant P2M: ₹${Math.round(p2pLatest.p2m_avg_ticket_inr)}`,
      narrative: `Down from its 2021 annual peak of ₹${Math.round(y2021.upi_avg_ticket_inr).toLocaleString("en-IN")}, average ticket size shrank as merchant (P2M) volume grew from ${p2pFirst.p2m_volume_share_pct}% (${p2pFirst.label}) to ${p2pLatest.p2m_volume_share_pct}% (${p2pLatest.label}).`,
      source: "NPCI Product & P2P/P2M Ecosystem Stats",
      accent: "amber",
    },
    {
      id: "inflation-gdp",
      kicker: "Macro Stabilization",
      period: "2020 -> 2025 (World Bank)",
      headline: `CPI fell to ${y2025.cpi_inflation_pct.toFixed(2)}%`,
      beforeLabel: "2020 CPI / GDP",
      beforeValue: `${y2020.cpi_inflation_pct.toFixed(1)}% / ${y2020.gdp_growth_pct.toFixed(1)}%`,
      afterLabel: "2025 CPI / GDP",
      afterValue: `${y2025.cpi_inflation_pct.toFixed(2)}% / +${y2025.gdp_growth_pct.toFixed(2)}%`,
      deltaBadge: `GDP +${y2025.gdp_growth_pct.toFixed(2)}% in 2025`,
      narrative: `After COVID's -5.78% contraction and a 6.70% inflation peak in 2022, India disinflated steadily to ${y2025.cpi_inflation_pct.toFixed(2)}% CPI in 2025 while real GDP growth accelerated to ${y2025.gdp_growth_pct.toFixed(2)}%.`,
      source: "World Bank Open Data (MoSPI / IMF IFS)",
      accent: "navy",
    },
    {
      id: "banks-network",
      kicker: "Banking Rail Expansion",
      period: periodTag,
      headline: `${(banksAfter / banksBefore).toFixed(1)}× more live banks`,
      beforeLabel: isMonthly ? nov2020.label : "Dec 2020",
      beforeValue: `${banksBefore} banks`,
      afterLabel: isMonthly ? latest.label : "Dec 2025",
      afterValue: `${banksAfter} banks`,
      deltaBadge: `+${banksAfter - banksBefore} institutions`,
      narrative: `Cooperative, regional rural, small finance, and payments banks joined the rail alongside majors. By ${latest.label}, ${latest.banks_live} banks were live on UPI, with SBI alone routing ${dataset.ecosystem.top_banks[0].volume_share_pct}% of volume.`,
      source: "NPCI UPI Product & Member Stats",
      accent: "teal",
    },
    {
      id: "digital-backbone",
      kicker: "Digital Inclusion Backbone",
      period: "2020 -> 2025 (ITU & Findex)",
      headline: `${y2025.internet_users_pct.toFixed(0)}% online in India`,
      beforeLabel: "2020 Internet",
      beforeValue: `${y2020.internet_users_pct.toFixed(1)}%`,
      afterLabel: "2025 Internet",
      afterValue: `${y2025.internet_users_pct.toFixed(1)}%`,
      deltaBadge: `${y2024.account_ownership_pct.toFixed(1)}% banked (2024)`,
      narrative: `Cheap mobile data lifted Indian internet penetration by +${(y2025.internet_users_pct - y2020.internet_users_pct).toFixed(1)} percentage points since 2020, while Global Findex account ownership reached ${y2024.account_ownership_pct.toFixed(1)}% of adults in 2024.`,
      source: "World Bank WDI (ITU & Global Findex)",
      accent: "navy",
    },
  ];
}

export function formatIndianCrore(cr) {
  if (!Number.isFinite(cr)) return "—";
  if (cr >= 1e5) {
    return `₹${(cr / 1e5).toFixed(2)} Lakh Cr`;
  }
  return `₹${Math.round(cr).toLocaleString("en-IN")} Cr`;
}

export function formatVolumeMn(mn) {
  if (!Number.isFinite(mn)) return "—";
  if (mn >= 1000) {
    return `${(Math.round((mn / 1000) * 100) / 100).toFixed(2)} Bn`;
  }
  return `${mn.toFixed(1)} Mn`;
}
