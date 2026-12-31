/**
 * Editorial Chart.js renderers inspired by Our World in Data and The Economist.
 * Requires Chart.js v4 loaded globally via CDN.
 */

const PALETTE = {
  crimson: "#C81E1E",
  crimsonSoft: "rgba(200, 30, 30, 0.12)",
  navy: "#102A43",
  navySoft: "rgba(16, 42, 67, 0.10)",
  teal: "#0F766E",
  tealSoft: "rgba(15, 118, 110, 0.14)",
  amber: "#B45309",
  amberSoft: "rgba(180, 83, 9, 0.14)",
  slate: "#627D98",
  grid: "#E8E4DC",
  ink: "#1E293B",
};

const FONT_SANS = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

function baseOptions(yTitle, extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        display: true,
        position: "top",
        align: "start",
        labels: {
          boxWidth: 12,
          boxHeight: 12,
          usePointStyle: true,
          pointStyle: "circle",
          padding: 16,
          color: PALETTE.ink,
          font: { family: FONT_SANS, size: 12, weight: "600" },
        },
      },
      tooltip: {
        backgroundColor: "#102A43",
        titleColor: "#FFFFFF",
        bodyColor: "#F1F5F9",
        borderColor: "#334E68",
        borderWidth: 1,
        padding: 12,
        cornerRadius: 6,
        titleFont: { family: FONT_SANS, size: 12, weight: "700" },
        bodyFont: { family: FONT_MONO, size: 12 },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: "#CBD5E1" },
        ticks: {
          color: PALETTE.slate,
          font: { family: FONT_SANS, size: 11 },
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 10,
        },
      },
      y: {
        grid: { color: PALETTE.grid, drawTicks: false },
        border: { display: false },
        title: {
          display: Boolean(yTitle),
          text: yTitle,
          color: PALETTE.slate,
          font: { family: FONT_SANS, size: 11, weight: "600" },
        },
        ticks: {
          color: PALETTE.slate,
          font: { family: FONT_MONO, size: 11 },
          padding: 8,
        },
      },
    },
    ...extra,
  };
}

export function renderTimelineChart(canvas, existingChart, rows, metricKey, useLogScale = false) {
  if (existingChart) existingChart.destroy();

  const configs = {
    volume: {
      label: "Monthly UPI Volume (Billion txns)",
      yTitle: "Billion Transactions",
      color: PALETTE.teal,
      fill: PALETTE.tealSoft,
      values: rows.map((r) => Number((r.volume_mn / 1000).toFixed(3))),
      fmt: (v, r) => `${v.toFixed(2)} Bn (${r.volume_mn.toLocaleString("en-IN")} Mn)${r.yoy_volume_pct != null ? ` · ${r.yoy_volume_pct > 0 ? "+" : ""}${r.yoy_volume_pct}% YoY` : ""}`,
    },
    value: {
      label: "Monthly UPI Value (₹ Lakh Crore)",
      yTitle: "₹ Lakh Crore",
      color: PALETTE.navy,
      fill: PALETTE.navySoft,
      values: rows.map((r) => Number((r.value_cr / 1e5).toFixed(3))),
      fmt: (v, r) => `₹${v.toFixed(2)} L Cr (₹${Math.round(r.value_cr).toLocaleString("en-IN")} Cr)${r.yoy_value_pct != null ? ` · ${r.yoy_value_pct > 0 ? "+" : ""}${r.yoy_value_pct}% YoY` : ""}`,
    },
    ticket: {
      label: "Average Ticket Size (₹ per txn)",
      yTitle: "INR (₹)",
      color: PALETTE.crimson,
      fill: PALETTE.crimsonSoft,
      values: rows.map((r) => (r.year >= 2017 && r.volume_mn >= 5 ? r.avg_ticket_inr : null)),
      fmt: (v, r) => (v != null ? `₹${Math.round(v).toLocaleString("en-IN")} / txn (${r.label})` : "Early launch outlier omitted"),
    },
    daily: {
      label: "Average Daily Volume (Million txns / day)",
      yTitle: "Million / Day",
      color: PALETTE.teal,
      fill: PALETTE.tealSoft,
      values: rows.map((r) => r.daily_volume_mn),
      fmt: (v, r) => `${v.toFixed(2)}M / day (~${Math.round((v * 1e6) / 86400).toLocaleString("en-IN")} txns/sec)`,
    },
    banks: {
      label: "Banks Live on UPI",
      yTitle: "Live Banks",
      color: PALETTE.amber,
      fill: PALETTE.amberSoft,
      values: rows.map((r) => r.banks_live),
      fmt: (v) => `${v} banks live on UPI`,
    },
  };

  const cfg = configs[metricKey] || configs.volume;
  const opts = baseOptions(cfg.yTitle);
  opts.scales.y.type = useLogScale && metricKey !== "ticket" ? "logarithmic" : "linear";
  if (metricKey === "ticket") {
    opts.scales.y.suggestedMin = 900;
    opts.scales.y.suggestedMax = 2200;
  }
  opts.plugins.tooltip.callbacks = {
    label: (ctx) => {
      const row = rows[ctx.dataIndex];
      return ` ${cfg.fmt(ctx.parsed.y, row)}`;
    },
  };

  return new window.Chart(canvas, {
    type: "line",
    data: {
      labels: rows.map((r) => r.label),
      datasets: [
        {
          label: cfg.label,
          data: cfg.values,
          borderColor: cfg.color,
          backgroundColor: cfg.fill,
          borderWidth: 2.5,
          pointRadius: rows.length <= 24 ? 3 : 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: cfg.color,
          fill: metricKey !== "ticket",
          tension: 0.22,
          spanGaps: true,
        },
      ],
    },
    options: opts,
  });
}

export function renderMacroRatesChart(canvas, existingChart, rows) {
  if (existingChart) existingChart.destroy();

  const opts = baseOptions("Annual %");
  opts.scales.y.ticks.callback = (v) => `${v}%`;
  opts.plugins.tooltip.callbacks = {
    label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y > 0 ? "+" : ""}${ctx.parsed.y.toFixed(2)}%`,
  };

  return new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: rows.map((r) => String(r.year)),
      datasets: [
        {
          type: "bar",
          label: "Real GDP Growth (%)",
          data: rows.map((r) => r.gdp_growth_pct),
          backgroundColor: rows.map((r) => (r.gdp_growth_pct < 0 ? "rgba(200, 30, 30, 0.78)" : "rgba(16, 42, 67, 0.85)")),
          borderRadius: 3,
          barPercentage: 0.62,
        },
        {
          type: "line",
          label: "CPI Inflation (%)",
          data: rows.map((r) => r.cpi_inflation_pct),
          borderColor: PALETTE.amber,
          backgroundColor: PALETTE.amber,
          borderWidth: 2.8,
          pointRadius: 4.5,
          pointHoverRadius: 6,
          tension: 0.2,
        },
      ],
    },
    options: opts,
  });
}

export function renderDigitalShareChart(canvas, existingChart, rows, mode = "gdp") {
  if (existingChart) existingChart.destroy();

  const isGdpMode = mode === "gdp";
  const opts = baseOptions(isGdpMode ? "% of Nominal GDP" : "% of Population / Txns per Capita");

  if (isGdpMode) {
    opts.scales.y.ticks.callback = (v) => `${v}%`;
    opts.scales.y1 = {
      position: "right",
      grid: { display: false },
      border: { display: false },
      title: {
        display: true,
        text: "UPI YoY Volume Growth (%)",
        color: PALETTE.crimson,
        font: { family: FONT_SANS, size: 11, weight: "600" },
      },
      ticks: {
        color: PALETTE.crimson,
        font: { family: FONT_MONO, size: 11 },
        callback: (v) => `${v}%`,
      },
    };
    opts.plugins.tooltip.callbacks = {
      label: (ctx) => {
        if (ctx.datasetIndex === 0) return ` UPI Value / Nominal GDP: ${ctx.parsed.y.toFixed(1)}%`;
        return ctx.parsed.y != null ? ` UPI Volume YoY Growth: +${ctx.parsed.y.toFixed(1)}%` : " N/A";
      },
    };
  } else {
    opts.scales.y.ticks.callback = (v) => `${v}%`;
    opts.scales.y1 = {
      position: "right",
      grid: { display: false },
      border: { display: false },
      title: {
        display: true,
        text: "UPI Txns per Person / Yr",
        color: PALETTE.navy,
        font: { family: FONT_SANS, size: 11, weight: "600" },
      },
      ticks: {
        color: PALETTE.navy,
        font: { family: FONT_MONO, size: 11 },
      },
    };
  }

  return new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: rows.map((r) => String(r.year)),
      datasets: isGdpMode
        ? [
            {
              type: "bar",
              label: "UPI Annual Value (% of Nominal GDP)",
              data: rows.map((r) => r.upi_value_pct_of_gdp),
              backgroundColor: "rgba(15, 118, 110, 0.85)",
              borderRadius: 3,
              barPercentage: 0.6,
              yAxisID: "y",
            },
            {
              type: "line",
              label: "UPI Volume Growth (% YoY)",
              data: rows.map((r) => (r.year >= 2019 ? r.upi_yoy_volume_pct : null)),
              borderColor: PALETTE.crimson,
              backgroundColor: PALETTE.crimson,
              borderWidth: 2.5,
              pointRadius: 4,
              tension: 0.25,
              spanGaps: true,
              yAxisID: "y1",
            },
          ]
        : [
            {
              type: "line",
              label: "Internet Penetration (% of Pop)",
              data: rows.map((r) => r.internet_users_pct),
              borderColor: PALETTE.teal,
              backgroundColor: PALETTE.tealSoft,
              borderWidth: 2.6,
              pointRadius: 4,
              fill: true,
              tension: 0.25,
              yAxisID: "y",
            },
            {
              type: "bar",
              label: "UPI Txns per Indian / Year",
              data: rows.map((r) => r.upi_txns_per_capita),
              backgroundColor: "rgba(16, 42, 67, 0.78)",
              borderRadius: 3,
              barPercentage: 0.55,
              yAxisID: "y1",
            },
          ],
    },
    options: opts,
  });
}

export function renderP2mChart(canvas, existingChart, p2pRows) {
  if (existingChart) existingChart.destroy();

  // Pick clean annual November milestones + latest progression (2021-11 .. 2026-11)
  const milestones = p2pRows.filter((r) => r.ym.endsWith("-11"));
  const opts = baseOptions("Avg Ticket Size (₹)");
  opts.scales.y.ticks.callback = (v) => `₹${v.toLocaleString("en-IN")}`;
  opts.scales.y1 = {
    position: "right",
    min: 0,
    max: 80,
    grid: { display: false },
    border: { display: false },
    title: {
      display: true,
      text: "Merchant (P2M) Share of Volume (%)",
      color: PALETTE.teal,
      font: { family: FONT_SANS, size: 11, weight: "600" },
    },
    ticks: {
      color: PALETTE.teal,
      font: { family: FONT_MONO, size: 11 },
      callback: (v) => `${v}%`,
    },
  };

  return new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: milestones.map((r) => r.label),
      datasets: [
        {
          type: "bar",
          label: "P2M Vol Share (%)",
          data: milestones.map((r) => r.p2m_volume_share_pct),
          backgroundColor: "rgba(15, 118, 110, 0.24)",
          borderColor: PALETTE.teal,
          borderWidth: 1.5,
          borderRadius: 4,
          barPercentage: 0.52,
          yAxisID: "y1",
        },
        {
          type: "line",
          label: "P2P Avg Ticket (₹)",
          data: milestones.map((r) => r.p2p_avg_ticket_inr),
          borderColor: PALETTE.navy,
          backgroundColor: PALETTE.navy,
          borderWidth: 2.5,
          pointRadius: 4.5,
          tension: 0.2,
          yAxisID: "y",
        },
        {
          type: "line",
          label: "P2M Avg Ticket (₹)",
          data: milestones.map((r) => r.p2m_avg_ticket_inr),
          borderColor: PALETTE.crimson,
          backgroundColor: PALETTE.crimson,
          borderWidth: 2.8,
          pointRadius: 4.5,
          tension: 0.2,
          yAxisID: "y",
        },
      ],
    },
    options: opts,
  });
}

export function renderEcosystemBarChart(canvas, existingChart, items, kind = "apps") {
  if (existingChart) existingChart.destroy();

  const isApps = kind === "apps";
  const labels = items.map((x) => (isApps ? x.app : x.bank.replace(/ Ltd\.?$/, "")));
  const shares = items.map((x) => x.volume_share_pct);

  const colors = items.map((_, i) => {
    if (i === 0) return PALETTE.crimson;
    if (i === 1) return PALETTE.navy;
    if (i === 2) return PALETTE.teal;
    return "#64748B";
  });

  const opts = baseOptions("");
  opts.indexAxis = "y";
  opts.plugins.legend.display = false;
  opts.scales = {
    x: {
      grid: { color: PALETTE.grid },
      border: { display: false },
      ticks: {
        color: PALETTE.slate,
        font: { family: FONT_MONO, size: 11 },
        callback: (v) => `${v}%`,
      },
      title: {
        display: true,
        text: "Share of Total UPI Transaction Volume (%)",
        color: PALETTE.slate,
        font: { family: FONT_SANS, size: 11, weight: "600" },
      },
    },
    y: {
      grid: { display: false },
      border: { color: "#CBD5E1" },
      ticks: {
        color: PALETTE.ink,
        font: { family: FONT_SANS, size: 12, weight: "600" },
      },
    },
  };
  opts.plugins.tooltip.callbacks = {
    label: (ctx) => {
      const item = items[ctx.dataIndex];
      return [
        ` Volume Share: ${item.volume_share_pct}% (${item.volume_mn.toLocaleString("en-IN")} Mn)`,
        ` Total Value: ₹${Math.round(item.value_cr).toLocaleString("en-IN")} Cr`,
        ` Avg Ticket: ₹${Math.round(item.avg_ticket_inr).toLocaleString("en-IN")}`,
      ];
    },
  };

  return new window.Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: isApps ? "UPI App Volume Share (%)" : "Remitter Bank Volume Share (%)",
          data: shares,
          backgroundColor: colors,
          borderRadius: 4,
          barThickness: 20,
        },
      ],
    },
    options: opts,
  });
}
