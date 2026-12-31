import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  buildSince2020Insights,
  compareUpiMonths,
  computeAvgTicketInr,
  computeCagrPct,
  computePctChange,
  getMacroRange,
  getPeakMonths,
} from "../src/analytics.js";
import { answerLocally, buildGeminiContextDigest } from "../src/analyst.js";

const dataset = JSON.parse(
  readFileSync(new URL("../data/india-macro-upi.json", import.meta.url), "utf8")
);
const indiaGeo = JSON.parse(
  readFileSync(new URL("../data/india-states.geojson", import.meta.url), "utf8")
);

describe("Official Dataset Integrity (NPCI + World Bank + RBI)", () => {
  it("contains 128 consecutive NPCI monthly observations from 2016-04 to 2026-11 with zero gaps", () => {
    const monthly = dataset.upi_monthly;
    assert.equal(monthly.length, 128);
    assert.equal(monthly[0].ym, "2016-04");
    assert.equal(monthly[monthly.length - 1].ym, "2026-11");

    let year = 2016;
    let month = 4;
    for (const row of monthly) {
      const expectedYm = `${year}-${String(month).padStart(2, "0")}`;
      assert.equal(row.ym, expectedYm, `Expected continuous month ${expectedYm}, found ${row.ym}`);
      assert.ok(row.banks_live >= 21, `Banks live should be >= 21 in ${row.ym}`);
      assert.ok(row.volume_mn >= 0, `Non-negative volume in ${row.ym}`);
      assert.ok(row.value_cr >= 0, `Non-negative value in ${row.ym}`);
      month += 1;
      if (month === 13) {
        month = 1;
        year += 1;
      }
    }
  });

  it("verifies exact crore-vs-million average ticket size arithmetic across all active months", () => {
    for (const row of dataset.upi_monthly) {
      if (row.volume_mn === 0) {
        assert.equal(row.avg_ticket_inr, null);
        continue;
      }
      const recomputed = computeAvgTicketInr(row.value_cr, row.volume_mn);
      assert.ok(
        Math.abs(recomputed - row.avg_ticket_inr) <= 0.02,
        `Ticket mismatch in ${row.ym}: expected ${recomputed}, got ${row.avg_ticket_inr}`
      );
      if (row.year >= 2018) {
        assert.ok(
          row.avg_ticket_inr >= 1000 && row.avg_ticket_inr <= 2200,
          `Out-of-band avg ticket in ${row.ym}: ₹${row.avg_ticket_inr}`
        );
      }
    }
  });

  it("verifies P2P + P2M volumes and values sum to NPCI total for every ecosystem snapshot", () => {
    assert.ok(dataset.ecosystem.p2p_p2m.length >= 10);
    for (const row of dataset.ecosystem.p2p_p2m) {
      const sumVol = row.p2p_volume_mn + row.p2m_volume_mn;
      const sumVal = row.p2p_value_cr + row.p2m_value_cr;
      assert.ok(Math.abs(sumVol - row.total_volume_mn) < 1.0, `P2P+P2M volume mismatch in ${row.ym}`);
      assert.ok(Math.abs(sumVal - row.total_value_cr) < 5.0, `P2P+P2M value mismatch in ${row.ym}`);
      assert.ok(row.p2m_avg_ticket_inr < row.p2p_avg_ticket_inr, `P2M ticket should be smaller than P2P in ${row.ym}`);
    }
  });

  it("includes World Bank macro indicators (2017-2025 full years) and official RBI NSDP rates", () => {
    const macroRows = getMacroRange(dataset.annual_combined, 2017, 2025);
    assert.equal(macroRows.length, 9);
    const y2020 = macroRows.find((r) => r.year === 2020);
    const y2025 = macroRows.find((r) => r.year === 2025);
    assert.ok(y2020.gdp_growth_pct < 0, "2020 COVID GDP growth must be negative");
    assert.ok(y2025.gdp_growth_pct > 5 && y2025.gdp_growth_pct < 12);
    assert.ok(y2025.cpi_inflation_pct > 0 && y2025.cpi_inflation_pct < 10);
    assert.ok(y2025.upi_value_pct_of_gdp > 80 && y2025.upi_value_pct_of_gdp < 100);

    const repo = dataset.rbi_snapshot.rates.policy_repo_rate_pct.latest;
    assert.ok(repo >= 3 && repo <= 10, `RBI repo rate out of expected range: ${repo}`);
    assert.equal(dataset.ecosystem.top_apps.length, 10);
    assert.equal(dataset.ecosystem.top_banks.length, 10);
  });

  it("matches all 36 NPCI states/UTs 1-to-1 with India GeoJSON features and validates districts/regions", () => {
    assert.equal(dataset.states.states_count, 36);
    assert.equal(dataset.states.list.length, 36);
    assert.equal(indiaGeo.features.length, 36);

    const geoNames = new Set(indiaGeo.features.map((f) => f.properties.name));
    for (const s of dataset.states.list) {
      assert.ok(geoNames.has(s.state), `State ${s.state} missing from India GeoJSON`);
      assert.ok(s.volume_mn > 0 && s.value_cr > 0);
      const recomputed = computeAvgTicketInr(s.value_cr, s.volume_mn);
      assert.ok(
        Math.abs(recomputed - s.avg_ticket_inr) / s.avg_ticket_inr < 0.005,
        `Ticket mismatch for ${s.state}: ${recomputed} vs ${s.avg_ticket_inr}`
      );
    }

    assert.equal(dataset.states.list[0].state, "Maharashtra");
    assert.match(dataset.states.top_districts[0].district, /Bengaluru/i);
    const regionPctSum = dataset.states.regions.reduce((acc, r) => acc + r.mapped_share_pct, 0);
    assert.ok(Math.abs(regionPctSum - 100) < 0.2, `Region shares should sum to ~100%, got ${regionPctSum}`);
  });
});

describe("Analytics Calculations (YoY, Multi-Year Compare, CAGR, Insights)", () => {
  it("matches exact YoY percentage change for Nov 2025 -> Nov 2026", () => {
    const cmp = compareUpiMonths(dataset.upi_monthly, "2025-11", "2026-11");
    assert.ok(cmp);
    assert.equal(cmp.months_elapsed, 12);
    assert.equal(cmp.years_elapsed, 1);
    const nov26 = dataset.upi_monthly.find((r) => r.ym === "2026-11");
    assert.equal(cmp.volume_change_pct, nov26.yoy_volume_pct);
    assert.equal(cmp.value_change_pct, nov26.yoy_value_pct);
  });

  it("computes multi-year Nov 2020 -> Nov 2026 scale jump and negative ticket delta", () => {
    const cmp = compareUpiMonths(dataset.upi_monthly, "2020-11", "2026-11");
    assert.equal(cmp.months_elapsed, 72);
    assert.ok(cmp.volume_multiple > 10, `Expected >10x volume growth since Nov 2020, got ${cmp.volume_multiple}x`);
    assert.ok(cmp.ticket_change_inr < 0, "Average ticket size should have declined since Nov 2020");
    assert.ok(cmp.volume_cagr_pct > 40, `Expected >40% 6-year volume CAGR, got ${cmp.volume_cagr_pct}%`);
  });

  it("handles edge cases safely in math helpers", () => {
    assert.equal(computeAvgTicketInr(1000, 0), null);
    assert.equal(computePctChange(100, 0), null);
    assert.equal(computeCagrPct(0, 100, 5), null);
    assert.equal(computeCagrPct(100, 400, 2), 100);
    assert.equal(computePctChange(150, 100), 50);
  });

  it("identifies Oct 2026 peak volume and builds 6 What Changed Since 2020 insight cards", () => {
    const peaks = getPeakMonths(dataset.upi_monthly);
    assert.equal(peaks.peakVolume.ym, "2026-10");
    assert.equal(peaks.peakValue.ym, "2026-10");

    const annualCards = buildSince2020Insights(dataset, "annual");
    const monthlyCards = buildSince2020Insights(dataset, "monthly");
    assert.equal(annualCards.length, 6);
    assert.equal(monthlyCards.length, 6);
    assert.notEqual(annualCards[0].headline, monthlyCards[0].headline);
  });
});

describe("Grounded AI Macro Analyst (Zero-Key Local Mode)", () => {
  it("answers UPI vs GDP with exact 2025 percentage of nominal GDP", () => {
    const res = answerLocally("How big is UPI compared to India's GDP?", dataset);
    assert.equal(res.mode, "local");
    assert.match(res.answer, /86\.8%/);
    assert.match(res.answer, /17\.1%/);
    assert.ok(res.sources.length >= 2);
  });

  it("answers why average ticket size fell using P2M merchant share data", () => {
    const res = answerLocally("Why did average UPI ticket size fall?", dataset);
    assert.match(res.answer, /62\.64%|62\.6%/);
    assert.match(res.answer, /₹620/);
    assert.match(res.answer, /₹1,848/);
  });

  it("answers month comparisons accurately (Nov 2020 vs Nov 2026)", () => {
    const res = answerLocally("Compare Nov 2020 and Nov 2026", dataset);
    assert.match(res.title, /Nov 2020 vs Nov 2026/);
    assert.match(res.answer, /72 months/);
    assert.match(res.answer, /24\.72 Bn/);
  });

  it("answers specific month lookup, app dominance, RBI rates, and inflation", () => {
    const oct = answerLocally("What happened in Oct 2026?", dataset);
    assert.match(oct.answer, /25,466\.7/);

    const apps = answerLocally("Which apps and banks dominate UPI?", dataset);
    assert.match(apps.answer, /PhonePe/);
    assert.match(apps.answer, /GooglePay/);
    assert.match(apps.answer, /State Bank of India/);

    const rbi = answerLocally("What is RBI's policy repo rate?", dataset);
    assert.match(rbi.answer, /6\.00%/);

    const cpi = answerLocally("What happened to CPI inflation?", dataset);
    assert.match(cpi.answer, /2\.40%/);
    assert.match(cpi.answer, /6\.70%/);

    const statesQ = answerLocally("Which Indian states and districts lead UPI?", dataset);
    assert.match(statesQ.answer, /Maharashtra/);
    assert.match(statesQ.answer, /Bengaluru/i);

    const stateCmp = answerLocally("Compare Maharashtra and Karnataka UPI", dataset);
    assert.match(stateCmp.title, /Maharashtra vs Karnataka/);
    assert.match(stateCmp.answer, /2,534\.34M|2,534\.3/);
  });

  it("builds a valid compact JSON context digest for optional Gemini BYOK mode", () => {
    const digest = JSON.parse(buildGeminiContextDigest(dataset));
    assert.equal(digest.latest_month.ym, "2026-11");
    assert.equal(digest.top_apps_nov2026.length, 6);
    assert.ok(digest.rbi_rates.rates.policy_repo_rate_pct.latest > 0);
  });
});
