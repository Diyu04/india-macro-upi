/**
 * High-craft Apache ECharts 5 renderers for India Macro & UPI Pulse.
 * Supports live Dark & Light theme switching, gradient fills, milestone pins,
 * in-chart DataZoom brush, radial GDP gauge, sparklines, and bubble maps.
 */

function getThemeTokens(theme = "dark") {
  const isLight = theme === "light";
  return {
    isLight,
    text: isLight ? "#0f172a" : "#f1f5f9",
    muted: isLight ? "#64748b" : "#94a3b8",
    grid: isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.12)",
    axis: isLight ? "rgba(15, 23, 42, 0.2)" : "rgba(148, 163, 184, 0.25)",
    tooltipBg: isLight ? "rgba(15, 23, 42, 0.94)" : "rgba(9, 14, 28, 0.94)",
    tooltipBorder: isLight ? "rgba(15, 23, 42, 0.15)" : "rgba(148, 163, 184, 0.25)",
    saffron: "#f97316",
    emerald: "#10b981",
    cyan: "#38bdf8",
    indigo: "#818cf8",
    rose: "#f43f5e",
    amber: "#f59e0b",
    zoomBg: isLight ? "rgba(15, 23, 42, 0.04)" : "rgba(148, 163, 184, 0.08)",
    zoomFill: isLight ? "rgba(249, 115, 22, 0.16)" : "rgba(249, 115, 22, 0.2)",
  };
}

const APP_BRAND_COLORS = {
  PhonePe: "#8b5cf6",
  GooglePay: "#38bdf8",
  Paytm: "#06b6d4",
  Navi: "#10b981",
  "super.money": "#f59e0b",
  BHIM: "#f97316",
  "FamApp by Trio": "#ec4899",
  Whatsapp: "#22c55e",
  "Kotak Mahindra Bank Apps": "#ef4444",
  Cred: "#eab308",
};

function getOrCreateChart(el) {
  const existing = window.echarts.getInstanceByDom(el);
  if (existing) return existing;
  return window.echarts.init(el, null, { renderer: "canvas" });
}

function baseTooltip(t, trigger = "axis") {
  return {
    trigger,
    backgroundColor: t.tooltipBg,
    borderColor: t.tooltipBorder,
    borderWidth: 1,
    padding: [10, 14],
    textStyle: {
      color: "#f8fafc",
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 12,
    },
    axisPointer: {
      type: "line",
      lineStyle: { color: t.saffron, width: 1.5, type: "dashed" },
    },
  };
}

export function renderSparkline(el, values, colorHex, theme = "dark") {
  const chart = getOrCreateChart(el);
  chart.setOption(
    {
      animationDuration: 700,
      grid: { left: 2, right: 2, top: 6, bottom: 2 },
      xAxis: { type: "category", show: false, data: values.map((_, i) => i) },
      yAxis: { type: "value", show: false, min: "dataMin", max: "dataMax" },
      tooltip: { show: false },
      series: [
        {
          type: "line",
          data: values,
          smooth: 0.35,
          symbol: "none",
          lineStyle: { width: 2.2, color: colorHex },
          areaStyle: {
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${colorHex}55` },
              { offset: 1, color: `${colorHex}02` },
            ]),
          },
        },
      ],
    },
    true
  );
  return chart;
}

export function renderGdpGauge(el, pctValue, theme = "dark") {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);
  chart.setOption(
    {
      animationDuration: 1200,
      series: [
        {
          type: "gauge",
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          radius: "96%",
          center: ["50%", "58%"],
          progress: {
            show: true,
            roundCap: true,
            width: 14,
            itemStyle: {
              color: new window.echarts.graphic.LinearGradient(0, 0, 1, 0, [
                { offset: 0, color: t.saffron },
                { offset: 0.55, color: t.amber },
                { offset: 1, color: t.emerald },
              ]),
            },
          },
          pointer: { show: false },
          axisLine: {
            roundCap: true,
            lineStyle: {
              width: 14,
              color: [[1, t.isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.14)"]],
            },
          },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          title: {
            offsetCenter: [0, "24%"],
            color: t.muted,
            fontSize: 11,
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontWeight: 600,
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "-6%"],
            fontSize: 34,
            fontWeight: 800,
            fontFamily: "'JetBrains Mono', monospace",
            color: t.text,
            formatter: (v) => `${v.toFixed(1)}%`,
          },
          data: [{ value: pctValue, name: "of 2025 Nominal GDP" }],
        },
      ],
    },
    true
  );
  return chart;
}

export function renderTimelineChart(
  el,
  rows,
  metricKey,
  { useLogScale = false, startPct = 0, endPct = 100, theme = "dark", onZoomChange = null } = {}
) {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);

  const configs = {
    volume: {
      name: "Monthly UPI Volume (Billion txns)",
      unit: "Bn",
      color: t.emerald,
      gradEnd: "rgba(16, 185, 129, 0.02)",
      gradStart: "rgba(16, 185, 129, 0.36)",
      values: rows.map((r) => Number((r.volume_mn / 1000).toFixed(3))),
      formatTip: (r) =>
        `<strong>${r.label}</strong><br/>Volume: <span style="color:#10b981;font-weight:700">${(r.volume_mn / 1000).toFixed(2)} Bn</span> (${r.volume_mn.toLocaleString("en-IN")} Mn)` +
        (r.yoy_volume_pct != null ? `<br/>YoY Growth: <strong>${r.yoy_volume_pct > 0 ? "+" : ""}${r.yoy_volume_pct}%</strong>` : "") +
        `<br/>Avg Ticket: ₹${r.avg_ticket_inr != null ? Math.round(r.avg_ticket_inr).toLocaleString("en-IN") : "N/A"}`,
      milestones: [
        { ym: "2020-04", label: "COVID\nLockdown" },
        { ym: "2023-08", label: "10B / mo" },
        { ym: "2026-10", label: "Peak\n25.47B" },
      ],
    },
    value: {
      name: "Monthly UPI Value (₹ Lakh Crore)",
      unit: "₹L Cr",
      color: t.cyan,
      gradStart: "rgba(56, 189, 248, 0.35)",
      gradEnd: "rgba(56, 189, 248, 0.02)",
      values: rows.map((r) => Number((r.value_cr / 1e5).toFixed(3))),
      formatTip: (r) =>
        `<strong>${r.label}</strong><br/>Value: <span style="color:#38bdf8;font-weight:700">₹${(r.value_cr / 1e5).toFixed(2)} Lakh Cr</span>` +
        (r.yoy_value_pct != null ? `<br/>YoY Growth: <strong>${r.yoy_value_pct > 0 ? "+" : ""}${r.yoy_value_pct}%</strong>` : "") +
        `<br/>Daily Avg: ₹${Math.round(r.daily_value_cr).toLocaleString("en-IN")} Cr/day`,
      milestones: [
        { ym: "2020-04", label: "COVID Dip" },
        { ym: "2022-05", label: "₹10L Cr" },
        { ym: "2026-10", label: "Peak\n₹31.5L Cr" },
      ],
    },
    ticket: {
      name: "Average Ticket Size (₹ per txn)",
      unit: "₹",
      color: t.saffron,
      gradStart: "rgba(249, 115, 22, 0.3)",
      gradEnd: "rgba(249, 115, 22, 0.02)",
      values: rows.map((r) => (r.year >= 2017 && r.volume_mn >= 5 ? r.avg_ticket_inr : null)),
      formatTip: (r) =>
        `<strong>${r.label}</strong><br/>Avg Ticket: <span style="color:#f97316;font-weight:700">${r.avg_ticket_inr != null ? "₹" + Math.round(r.avg_ticket_inr).toLocaleString("en-IN") : "N/A"}</span><br/>Volume: ${(r.volume_mn / 1000).toFixed(2)} Bn`,
      milestones: [
        { ym: "2019-05", label: "Peak\n₹2,078" },
        { ym: "2026-11", label: "Nov '26\n₹1,260" },
      ],
    },
    daily: {
      name: "Daily UPI Volume (Million txns / day)",
      unit: "M/day",
      color: t.emerald,
      gradStart: "rgba(16, 185, 129, 0.36)",
      gradEnd: "rgba(16, 185, 129, 0.02)",
      values: rows.map((r) => r.daily_volume_mn),
      formatTip: (r) =>
        `<strong>${r.label}</strong><br/>Daily Pace: <span style="color:#10b981;font-weight:700">${r.daily_volume_mn.toFixed(1)}M / day</span><br/>Throughput: ~${Math.round((r.daily_volume_mn * 1e6) / 86400).toLocaleString("en-IN")} txns/sec`,
      milestones: [{ ym: "2026-11", label: "823.8M/day" }],
    },
    banks: {
      name: "Banks Live on UPI",
      unit: "banks",
      color: t.indigo,
      gradStart: "rgba(129, 140, 248, 0.34)",
      gradEnd: "rgba(129, 140, 248, 0.02)",
      values: rows.map((r) => r.banks_live),
      formatTip: (r) => `<strong>${r.label}</strong><br/>Banks Live: <span style="color:#818cf8;font-weight:700">${r.banks_live}</span>`,
      milestones: [{ ym: "2026-11", label: "763 banks" }],
    },
  };

  const cfg = configs[metricKey] || configs.volume;
  const labels = rows.map((r) => r.label);

  const markPoints = (cfg.milestones || [])
    .map((m) => {
      const idx = rows.findIndex((r) => r.ym === m.ym);
      if (idx === -1 || cfg.values[idx] == null) return null;
      return {
        name: m.label,
        coord: [idx, cfg.values[idx]],
        value: m.label,
      };
    })
    .filter(Boolean);

  const isLog = useLogScale && metricKey !== "ticket";

  chart.setOption(
    {
      animationDuration: 650,
      tooltip: {
        ...baseTooltip(t, "axis"),
        formatter: (params) => {
          const item = Array.isArray(params) ? params[0] : params;
          const row = rows[item.dataIndex];
          return row ? cfg.formatTip(row) : "";
        },
      },
      grid: { left: 58, right: 26, top: 44, bottom: 78 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: t.axis } },
        axisLabel: { color: t.muted, fontSize: 11, fontFamily: "'Plus Jakarta Sans', sans-serif" },
      },
      yAxis: {
        type: isLog ? "log" : "value",
        min: metricKey === "ticket" ? 900 : isLog ? 0.01 : 0,
        max: metricKey === "ticket" ? 2250 : null,
        splitLine: { lineStyle: { color: t.grid } },
        axisLabel: {
          color: t.muted,
          fontSize: 11,
          fontFamily: "'JetBrains Mono', monospace",
          formatter: (v) => (metricKey === "ticket" ? `₹${v}` : v >= 1000 ? `${v / 1000}k` : `${v}`),
        },
      },
      dataZoom: [
        { type: "inside", start: startPct, end: endPct },
        {
          type: "slider",
          start: startPct,
          end: endPct,
          height: 28,
          bottom: 12,
          borderColor: t.axis,
          backgroundColor: t.zoomBg,
          fillerColor: t.zoomFill,
          handleStyle: { color: t.saffron, borderColor: t.saffron },
          moveHandleStyle: { color: t.saffron },
          textStyle: { color: t.muted, fontFamily: "'JetBrains Mono', monospace", fontSize: 10 },
          dataBackground: {
            lineStyle: { color: cfg.color, opacity: 0.5 },
            areaStyle: { color: cfg.color, opacity: 0.14 },
          },
        },
      ],
      series: [
        {
          name: cfg.name,
          type: "line",
          smooth: 0.25,
          showSymbol: false,
          symbolSize: 7,
          data: cfg.values.map((v) => (isLog && v <= 0 ? null : v)),
          lineStyle: { width: 2.8, color: cfg.color, shadowColor: `${cfg.color}55`, shadowBlur: 10 },
          itemStyle: { color: cfg.color },
          areaStyle: {
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: cfg.gradStart },
              { offset: 1, color: cfg.gradEnd },
            ]),
          },
          markPoint: {
            symbol: "pin",
            symbolSize: 52,
            itemStyle: { color: t.saffron },
            label: {
              color: "#ffffff",
              fontSize: 9.5,
              fontWeight: 700,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              lineHeight: 11,
            },
            data: markPoints,
          },
        },
      ],
    },
    true
  );

  chart.off("datazoom");
  if (onZoomChange) {
    chart.on("datazoom", () => {
      const opt = chart.getOption();
      const dz = opt.dataZoom?.[0];
      if (dz) onZoomChange(dz.start, dz.end);
    });
  }

  return chart;
}

export function renderP2mChart(el, p2pRows, theme = "dark") {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);
  const milestones = p2pRows.filter((r) => r.ym.endsWith("-11"));

  chart.setOption(
    {
      animationDuration: 750,
      tooltip: baseTooltip(t, "axis"),
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: t.muted, fontSize: 11.5, fontFamily: "'Plus Jakarta Sans', sans-serif" },
        itemWidth: 12,
        itemHeight: 8,
      },
      grid: { left: 56, right: 48, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: milestones.map((r) => r.label),
        axisLine: { lineStyle: { color: t.axis } },
        axisLabel: { color: t.muted, fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Ticket (₹)",
          nameTextStyle: { color: t.muted, fontSize: 10.5 },
          splitLine: { lineStyle: { color: t.grid } },
          axisLabel: {
            color: t.muted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
            formatter: (v) => `₹${v}`,
          },
        },
        {
          type: "value",
          name: "P2M %",
          min: 0,
          max: 80,
          nameTextStyle: { color: t.emerald, fontSize: 10.5 },
          splitLine: { show: false },
          axisLabel: {
            color: t.emerald,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
            formatter: (v) => `${v}%`,
          },
        },
      ],
      series: [
        {
          name: "Merchant P2M Vol Share (%)",
          type: "bar",
          yAxisIndex: 1,
          barWidth: 26,
          data: milestones.map((r) => r.p2m_volume_share_pct),
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(16, 185, 129, 0.55)" },
              { offset: 1, color: "rgba(16, 185, 129, 0.12)" },
            ]),
          },
        },
        {
          name: "P2P Avg Ticket (₹)",
          type: "line",
          smooth: 0.25,
          symbolSize: 8,
          data: milestones.map((r) => r.p2p_avg_ticket_inr),
          lineStyle: { width: 2.6, color: t.cyan },
          itemStyle: { color: t.cyan },
        },
        {
          name: "Merchant P2M Avg Ticket (₹)",
          type: "line",
          smooth: 0.25,
          symbolSize: 8,
          data: milestones.map((r) => r.p2m_avg_ticket_inr),
          lineStyle: { width: 3, color: t.saffron, shadowColor: "rgba(249,115,22,0.45)", shadowBlur: 8 },
          itemStyle: { color: t.saffron },
        },
      ],
    },
    true
  );
  return chart;
}

export function renderEcosystemChart(el, ecosystem, tab = "apps", theme = "dark") {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);

  if (tab === "scatter") {
    const apps = ecosystem.top_apps;
    chart.setOption(
      {
        animationDuration: 700,
        tooltip: {
          ...baseTooltip(t, "item"),
          formatter: (p) => {
            const a = p.data.raw;
            return (
              `<strong>${a.app}</strong> (#${a.rank})<br/>` +
              `Volume: <strong>${a.volume_mn.toLocaleString("en-IN")} Mn</strong> (${a.volume_share_pct}%)<br/>` +
              `Avg Ticket: <strong style="color:#f97316">₹${Math.round(a.avg_ticket_inr).toLocaleString("en-IN")}</strong><br/>` +
              `Total Value: ₹${Math.round(a.value_cr).toLocaleString("en-IN")} Cr`
            );
          },
        },
        grid: { left: 60, right: 26, top: 28, bottom: 44 },
        xAxis: {
          type: "log",
          name: "Monthly Volume (Mn, log scale)",
          nameLocation: "middle",
          nameGap: 26,
          nameTextStyle: { color: t.muted, fontSize: 11 },
          splitLine: { lineStyle: { color: t.grid } },
          axisLabel: { color: t.muted, fontFamily: "'JetBrains Mono', monospace", fontSize: 10.5 },
        },
        yAxis: {
          type: "value",
          name: "Avg Ticket (₹)",
          nameTextStyle: { color: t.muted, fontSize: 11 },
          splitLine: { lineStyle: { color: t.grid } },
          axisLabel: {
            color: t.muted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
            formatter: (v) => `₹${v}`,
          },
        },
        series: [
          {
            type: "scatter",
            data: apps.map((a) => ({
              value: [a.volume_mn, a.avg_ticket_inr],
              symbolSize: Math.max(18, Math.min(54, Math.sqrt(a.volume_mn) * 0.55)),
              itemStyle: {
                color: APP_BRAND_COLORS[a.app] || t.cyan,
                opacity: 0.88,
                shadowBlur: 12,
                shadowColor: `${APP_BRAND_COLORS[a.app] || t.cyan}66`,
              },
              label: {
                show: true,
                position:
                  a.app === "GooglePay"
                    ? "bottom"
                    : a.app === "Whatsapp"
                    ? "left"
                    : a.app === "super.money" || a.app === "FamApp by Trio"
                    ? "right"
                    : "top",
                formatter:
                  a.app === "Kotak Mahindra Bank Apps"
                    ? "Kotak"
                    : a.app === "FamApp by Trio"
                    ? "FamApp"
                    : a.app,
                color: t.text,
                fontSize: 10.5,
                fontWeight: 600,
              },
              raw: a,
            })),
          },
        ],
      },
      true
    );
    return chart;
  }

  const isApps = tab === "apps";
  const items = [...(isApps ? ecosystem.top_apps : ecosystem.top_banks)].reverse();

  chart.setOption(
    {
      animationDuration: 700,
      tooltip: {
        ...baseTooltip(t, "axis"),
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const item = items[params[0].dataIndex];
          const title = isApps ? item.app : item.bank;
          return (
            `<strong>${title}</strong><br/>` +
            `Volume Share: <strong style="color:#f97316">${item.volume_share_pct}%</strong> (${item.volume_mn.toLocaleString("en-IN")} Mn)<br/>` +
            `Total Value: ₹${Math.round(item.value_cr).toLocaleString("en-IN")} Cr<br/>` +
            `Avg Ticket: ₹${Math.round(item.avg_ticket_inr).toLocaleString("en-IN")}`
          );
        },
      },
      grid: { left: 138, right: 54, top: 12, bottom: 26 },
      xAxis: {
        type: "value",
        splitLine: { lineStyle: { color: t.grid } },
        axisLabel: {
          color: t.muted,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 10.5,
          formatter: (v) => `${v}%`,
        },
      },
      yAxis: {
        type: "category",
        data: items.map((x) =>
          isApps
            ? x.app === "Kotak Mahindra Bank Apps"
              ? "Kotak Bank"
              : x.app
            : x.bank.replace(/ Ltd\.?$/, "").replace("Bank of ", "Bo")
        ),
        axisLine: { lineStyle: { color: t.axis } },
        axisLabel: {
          color: t.text,
          fontSize: 11.5,
          fontWeight: 600,
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 16,
          data: items.map((x, idx) => {
            const rankFromTop = items.length - 1 - idx;
            const color = isApps
              ? APP_BRAND_COLORS[x.app] || t.cyan
              : rankFromTop === 0
              ? t.saffron
              : rankFromTop === 1
              ? t.cyan
              : rankFromTop === 2
              ? t.emerald
              : "#64748b";
            return {
              value: x.volume_share_pct,
              itemStyle: {
                borderRadius: [0, 6, 6, 0],
                color: new window.echarts.graphic.LinearGradient(0, 0, 1, 0, [
                  { offset: 0, color: `${color}aa` },
                  { offset: 1, color },
                ]),
              },
            };
          }),
          label: {
            show: true,
            position: "right",
            formatter: (p) => `${p.value.toFixed(1)}%`,
            color: t.muted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
            fontWeight: 600,
          },
        },
      ],
    },
    true
  );
  return chart;
}

export function renderMacroRatesChart(el, rows, theme = "dark") {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);

  chart.setOption(
    {
      animationDuration: 750,
      tooltip: {
        ...baseTooltip(t, "axis"),
        axisPointer: { type: "shadow" },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: t.muted, fontSize: 11.5 },
      },
      grid: { left: 48, right: 20, top: 42, bottom: 32 },
      xAxis: {
        type: "category",
        data: rows.map((r) => String(r.year)),
        axisLine: { lineStyle: { color: t.axis } },
        axisLabel: { color: t.muted, fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: t.grid } },
        axisLabel: {
          color: t.muted,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 11,
          formatter: (v) => `${v}%`,
        },
      },
      series: [
        {
          name: "Real GDP Growth (%)",
          type: "bar",
          barWidth: 26,
          data: rows.map((r) => ({
            value: r.gdp_growth_pct,
            itemStyle: {
              borderRadius: r.gdp_growth_pct < 0 ? [0, 0, 6, 6] : [6, 6, 0, 0],
              color:
                r.gdp_growth_pct < 0
                  ? new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                      { offset: 0, color: t.rose },
                      { offset: 1, color: "rgba(244,63,94,0.35)" },
                    ])
                  : new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                      { offset: 0, color: t.cyan },
                      { offset: 1, color: "rgba(56,189,248,0.22)" },
                    ]),
            },
          })),
        },
        {
          name: "CPI Inflation (%)",
          type: "line",
          smooth: 0.3,
          symbolSize: 8,
          data: rows.map((r) => r.cpi_inflation_pct),
          lineStyle: { width: 3, color: t.saffron, shadowColor: "rgba(249,115,22,0.45)", shadowBlur: 10 },
          itemStyle: { color: t.saffron },
          markArea: rows.some((r) => r.year === 2025)
            ? {
                silent: true,
                itemStyle: { color: "rgba(16, 185, 129, 0.1)" },
                label: {
                  color: t.emerald,
                  fontSize: 10,
                  fontWeight: 700,
                  position: "insideTop",
                },
                data: [[{ name: "2025\nGoldilocks", xAxis: "2025" }, { xAxis: "2025" }]],
              }
            : undefined,
        },
      ],
    },
    true
  );
  return chart;
}

export function renderDigitalShareChart(el, rows, mode = "gdp", theme = "dark") {
  const t = getThemeTokens(theme);
  const chart = getOrCreateChart(el);
  const isGdp = mode === "gdp";

  chart.setOption(
    {
      animationDuration: 750,
      tooltip: baseTooltip(t, "axis"),
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: t.muted, fontSize: 11.5 },
      },
      grid: { left: 50, right: 50, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: rows.map((r) => String(r.year)),
        axisLine: { lineStyle: { color: t.axis } },
        axisLabel: { color: t.muted, fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          splitLine: { lineStyle: { color: t.grid } },
          axisLabel: {
            color: t.muted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
            formatter: (v) => `${v}%`,
          },
        },
        {
          type: "value",
          splitLine: { show: false },
          axisLabel: {
            color: isGdp ? t.indigo : t.cyan,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
            formatter: (v) => (isGdp ? `${v}%` : `${v}`),
          },
        },
      ],
      series: isGdp
        ? [
            {
              name: "UPI Value (% of Nominal GDP)",
              type: "bar",
              barWidth: 26,
              data: rows.map((r) => r.upi_value_pct_of_gdp),
              itemStyle: {
                borderRadius: [6, 6, 0, 0],
                color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: t.emerald },
                  { offset: 1, color: "rgba(16, 185, 129, 0.2)" },
                ]),
              },
            },
            {
              name: "UPI Volume Growth (% YoY)",
              type: "line",
              yAxisIndex: 1,
              smooth: 0.3,
              symbolSize: 8,
              data: rows.map((r) => (r.year >= 2019 ? r.upi_yoy_volume_pct : null)),
              lineStyle: { width: 2.8, color: t.indigo },
              itemStyle: { color: t.indigo },
            },
          ]
        : [
            {
              name: "Internet Users (% of Pop)",
              type: "line",
              smooth: 0.3,
              symbolSize: 8,
              data: rows.map((r) => r.internet_users_pct),
              lineStyle: { width: 3, color: t.emerald },
              itemStyle: { color: t.emerald },
              areaStyle: {
                color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "rgba(16, 185, 129, 0.3)" },
                  { offset: 1, color: "rgba(16, 185, 129, 0.02)" },
                ]),
              },
            },
            {
              name: "UPI Txns / Indian / Year",
              type: "bar",
              yAxisIndex: 1,
              barWidth: 22,
              data: rows.map((r) => r.upi_txns_per_capita),
              itemStyle: {
                borderRadius: [6, 6, 0, 0],
                color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: t.cyan },
                  { offset: 1, color: "rgba(56, 189, 248, 0.2)" },
                ]),
              },
            },
          ],
    },
    true
  );
  return chart;
}

let indiaMapRegistered = false;

export function renderIndiaMap(
  el,
  geoJson,
  statesList,
  { metric = "volume", selectedState = null, theme = "dark", onSelectState = null } = {}
) {
  const t = getThemeTokens(theme);
  if (!indiaMapRegistered && geoJson) {
    window.echarts.registerMap("india", geoJson);
    indiaMapRegistered = true;
  }

  const chart = getOrCreateChart(el);

  const metricCfg = {
    volume: {
      title: "Monthly Volume (Mn)",
      getVal: (s) => s.volume_mn,
      min: 0,
      max: 2600,
      colors: t.isLight
        ? ["#e2e8f0", "#a7f3d0", "#34d399", "#059669", "#ea580c"]
        : ["#0f1b33", "#115e59", "#10b981", "#f59e0b", "#f97316"],
    },
    value: {
      title: "Monthly Value (₹ Cr)",
      getVal: (s) => s.value_cr,
      min: 0,
      max: 300000,
      colors: t.isLight
        ? ["#e2e8f0", "#bae6fd", "#38bdf8", "#0284c7", "#4f46e5"]
        : ["#0f1b33", "#0c4a6e", "#0284c7", "#38bdf8", "#818cf8"],
    },
    ticket: {
      title: "Avg Ticket Size (₹)",
      getVal: (s) => s.avg_ticket_inr,
      min: 950,
      max: 1850,
      colors: t.isLight
        ? ["#d1fae5", "#fde68a", "#fb923c", "#ea580c", "#be123c"]
        : ["#134e4a", "#0f766e", "#f59e0b", "#f97316", "#f43f5e"],
    },
  };

  const cfg = metricCfg[metric] || metricCfg.volume;

  const seriesData = statesList.map((s) => {
    const isSelected = selectedState === s.state;
    return {
      name: s.state,
      value: cfg.getVal(s),
      raw: s,
      itemStyle: isSelected
        ? {
            borderColor: "#ffffff",
            borderWidth: 2.2,
            shadowColor: "rgba(249, 115, 22, 0.75)",
            shadowBlur: 14,
          }
        : undefined,
    };
  });

  chart.setOption(
    {
      animationDurationUpdate: 450,
      tooltip: {
        ...baseTooltip(t, "item"),
        formatter: (params) => {
          const s = params.data?.raw;
          if (!s) return `<strong>${params.name}</strong><br/>No mapped data`;
          const topDist = s.top_districts?.[0];
          return (
            `<div style="min-width:190px">` +
            `<div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:4px">` +
            `<strong style="font-size:13px;color:#fff">${s.state}</strong>` +
            `<span style="color:#f97316;font-weight:700">#${s.rank}</span>` +
            `</div>` +
            `Region: <span style="color:#94a3b8">${s.region}</span><br/>` +
            `Volume: <strong style="color:#10b981">${s.volume_mn.toLocaleString("en-IN")} Mn</strong> (${s.volume_share_pct}%)<br/>` +
            `Value: <strong style="color:#38bdf8">₹${Math.round(s.value_cr).toLocaleString("en-IN")} Cr</strong><br/>` +
            `Avg Ticket: <strong style="color:#f97316">₹${Math.round(s.avg_ticket_inr).toLocaleString("en-IN")}</strong>` +
            (topDist
              ? `<br/><span style="color:#94a3b8;font-size:11px">#1 District: ${topDist.district} (${topDist.volume_mn.toFixed(1)}M)</span>`
              : "") +
            `<div style="color:#94a3b8;font-size:10.5px;margin-top:5px">Click state to inspect districts</div>` +
            `</div>`
          );
        },
      },
      visualMap: {
        type: "continuous",
        min: cfg.min,
        max: cfg.max,
        left: 14,
        bottom: 14,
        orient: "horizontal",
        itemWidth: 12,
        itemHeight: 130,
        text: ["High", "Low"],
        textStyle: { color: t.muted, fontSize: 11, fontFamily: "'JetBrains Mono', monospace" },
        inRange: { color: cfg.colors },
        calculable: false,
      },
      series: [
        {
          name: cfg.title,
          type: "map",
          map: "india",
          roam: false,
          layoutCenter: ["50%", "48%"],
          layoutSize: "96%",
          selectedMode: false,
          itemStyle: {
            borderColor: t.isLight ? "rgba(15, 23, 42, 0.3)" : "rgba(148, 163, 184, 0.38)",
            borderWidth: 0.85,
            areaColor: t.isLight ? "#e2e8f0" : "#0f172a",
          },
          emphasis: {
            label: { show: false },
            itemStyle: {
              areaColor: "#fbbf24",
              borderColor: "#ffffff",
              borderWidth: 1.6,
              shadowColor: "rgba(251, 191, 36, 0.45)",
              shadowBlur: 12,
            },
          },
          data: seriesData,
        },
      ],
    },
    true
  );

  chart.off("click");
  if (onSelectState) {
    chart.on("click", (params) => {
      if (params?.name) {
        onSelectState(params.name);
      }
    });
  }

  return chart;
}
