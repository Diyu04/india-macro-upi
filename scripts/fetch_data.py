#!/usr/bin/env python3
"""Reproducible data pipeline for India Macro & UPI Pulse.

Pulls verified official public data from three primary institutions:
1. National Payments Corporation of India (NPCI):
   - Monthly UPI Product Statistics (Apr 2016 - latest month)
   - UPI Ecosystem Statistics: P2P vs P2M split, Top UPI Apps, Top Member Banks
2. World Bank Open Data API v2 (India / IND, 2015 - latest year):
   - Real GDP growth, Nominal GDP (INR & USD), GDP per capita, CPI inflation,
     Internet penetration, Mobile subscriptions, Exchange rate, Population, Findex account ownership
3. Reserve Bank of India (RBI):
   - Official National Summary Data Page (NSDP / Weekly Statistical Supplement) policy rates

Outputs:
- data/india-macro-upi.json
- data/npci-upi-monthly.csv
- data/worldbank-india-macro.csv
"""

from __future__ import annotations

import calendar
import csv
import json
import re
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

MONTH_MAP = {
    "january": 1, "jan": 1,
    "february": 2, "feb": 2,
    "march": 3, "mar": 3,
    "april": 4, "apr": 4,
    "may": 5,
    "june": 6, "jun": 6,
    "july": 7, "jul": 7,
    "august": 8, "aug": 8,
    "september": 9, "sep": 9, "sept": 9,
    "october": 10, "oct": 10,
    "november": 11, "nov": 11,
    "december": 12, "dec": 12,
}

FISCAL_YEARS = [
    "2016-17", "2017-18", "2018-19", "2019-20", "2020-21",
    "2021-22", "2022-23", "2023-24", "2024-25", "2025-26", "2026-27",
]

WB_INDICATORS = {
    "gdp_growth_pct": ("NY.GDP.MKTP.KD.ZG", "GDP growth (annual %)"),
    "cpi_inflation_pct": ("FP.CPI.TOTL.ZG", "Inflation, consumer prices (annual %)"),
    "gdp_nominal_inr": ("NY.GDP.MKTP.CN", "GDP (current LCU / INR)"),
    "gdp_nominal_usd": ("NY.GDP.MKTP.CD", "GDP (current US$)"),
    "gdp_per_capita_usd": ("NY.GDP.PCAP.CD", "GDP per capita (current US$)"),
    "internet_users_pct": ("IT.NET.USER.ZS", "Individuals using the Internet (% of population)"),
    "mobile_per_100": ("IT.CEL.SETS.P2", "Mobile cellular subscriptions (per 100 people)"),
    "inr_per_usd": ("PA.NUS.FCRF", "Official exchange rate (INR per US$, period average)"),
    "population": ("SP.POP.TOTL", "Population, total"),
    "account_ownership_pct": ("FX.OWN.TOTL.ZS", "Account ownership at a financial institution or mobile-money provider (% age 15+)"),
}


def parse_number(raw: object) -> float | None:
    if raw is None:
        return None
    cleaned = str(raw).replace(",", "").strip()
    if not cleaned or cleaned in {"-", "NA", "N/A", "null"}:
        return None
    return float(cleaned)


def parse_month_label(label: str) -> tuple[int, int]:
    cleaned = label.strip()
    m = re.match(r"^([A-Za-z]+)[\s\-]+(\d{4})$", cleaned)
    if not m:
        raise ValueError(f"Unrecognized NPCI month label: {label!r}")
    month_num = MONTH_MAP[m.group(1).lower()]
    year_num = int(m.group(2))
    return year_num, month_num


def fetch_npci_data() -> dict:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/130.0.0.0 Safari/537.36"
            )
        )

        # 1. Monthly UPI product statistics (all fiscal years 2016-17 through 2026-27)
        page.goto(
            "https://www.npci.org.in/product/upi/product-statistics",
            wait_until="domcontentloaded",
            timeout=45000,
        )
        page.wait_for_timeout(4000)

        raw_monthly = page.evaluate(
            """async (years) => {
                const rows = [];
                for (const yr of years) {
                    const url = `/api/product-statistic/tab/detail?product_name=upi&tab_name=product-statistics-upi&year_range=${yr}&excel_type=monthly&page_no=1&page_size=20&locale=en`;
                    const r = await fetch(url);
                    if (!r.ok) continue;
                    const j = await r.json();
                    for (const item of (j?.data?.results || [])) {
                        rows.push({ fiscal_year: yr, ...item });
                    }
                }
                return rows;
            }""",
            FISCAL_YEARS,
        )

        # 2. Ecosystem statistics: Top UPI Apps, Top Member Banks, P2P vs P2M history
        page.goto(
            "https://www.npci.org.in/product/ecosystem-statistics/upi",
            wait_until="domcontentloaded",
            timeout=45000,
        )
        page.wait_for_timeout(4000)

        eco = page.evaluate(
            """async () => {
                async function getJson(u) {
                    const r = await fetch(u);
                    if (!r.ok) return null;
                    return await r.json();
                }
                const apps = await getJson('/api/ecosystem-statistics/get-statistics?product_name=UPI&tab_name=upi-apps&year=2026&month=Nov&page_no=1&sort_by=asc&size=15&locale=en');
                const banks = await getJson('/api/ecosystem-statistics/get-statistics?product_name=UPI&tab_name=top-50-mem-vol-val&year=2026&month=Nov&page_no=1&sort_by=asc&size=15&locale=en');

                // Fetch Nov snapshot for each year 2020-2026 plus 2026 monthly progression for P2P vs P2M
                const p2pTargets = [
                    ['2021', 'Nov'], ['2022', 'Nov'], ['2023', 'Nov'],
                    ['2024', 'Nov'], ['2025', 'Nov'],
                    ['2026', 'Jan'], ['2026', 'Feb'], ['2026', 'Mar'],
                    ['2026', 'Apr'], ['2026', 'May'], ['2026', 'Jun'],
                    ['2026', 'Jul'], ['2026', 'Aug'], ['2026', 'Sep'],
                    ['2026', 'Oct'], ['2026', 'Nov'],
                ];
                const p2pRows = [];
                for (const [y, m] of p2pTargets) {
                    const j = await getJson(`/api/ecosystem-statistics/get-statistics?product_name=UPI&tab_name=p2p-and-p2m-transactions&year=${y}&month=${m}&page_no=1&sort_by=asc&size=5&locale=en`);
                    const items = j?.data?.results || [];
                    if (items.length > 0) {
                        p2pRows.push({ target_year: y, target_month: m, ...items[0] });
                    }
                }
                return {
                    apps: apps?.data?.results || [],
                    banks: banks?.data?.results || [],
                    p2p: p2pRows,
                };
            }"""
        )

        browser.close()

    # Deduplicate and sort monthly UPI records chronologically
    by_ym: dict[str, dict] = {}
    for row in raw_monthly:
        y, m = parse_month_label(row["month"])
        ym = f"{y:04d}-{m:02d}"
        banks = int(round(parse_number(row["no_of_banks_live_on_upi"]) or 0))
        vol_mn = parse_number(row["volume_in_mn"])
        val_cr = parse_number(row["value_in_cr"])
        if vol_mn is None or val_cr is None:
            continue
        days = calendar.monthrange(y, m)[1]
        avg_ticket_inr = round((val_cr * 1e7) / (vol_mn * 1e6), 2) if vol_mn > 0 else None
        by_ym[ym] = {
            "ym": ym,
            "year": y,
            "month": m,
            "label": f"{calendar.month_abbr[m]} {y}",
            "fiscal_year": row["fiscal_year"],
            "banks_live": banks,
            "volume_mn": round(vol_mn, 2),
            "value_cr": round(val_cr, 2),
            "avg_ticket_inr": avg_ticket_inr,
            "daily_volume_mn": round(vol_mn / days, 2),
            "daily_value_cr": round(val_cr / days, 2),
            "days_in_month": days,
        }

    monthly = [by_ym[k] for k in sorted(by_ym.keys())]

    # Attach exact YoY % changes
    for idx, rec in enumerate(monthly):
        prev_ym = f"{rec['year'] - 1:04d}-{rec['month']:02d}"
        prev = by_ym.get(prev_ym)
        if prev and prev["volume_mn"] > 0 and prev["value_cr"] > 0:
            rec["yoy_volume_pct"] = round(((rec["volume_mn"] - prev["volume_mn"]) / prev["volume_mn"]) * 100, 2)
            rec["yoy_value_pct"] = round(((rec["value_cr"] - prev["value_cr"]) / prev["value_cr"]) * 100, 2)
        else:
            rec["yoy_volume_pct"] = None
            rec["yoy_value_pct"] = None

    # Clean Top UPI Apps (Nov 2026)
    latest_total_vol = monthly[-1]["volume_mn"]
    latest_total_val = monthly[-1]["value_cr"]
    apps_clean = []
    for a in eco["apps"][:10]:
        name = re.sub(r"\s*#\s*$", "", str(a.get("application_name", "")).strip())
        vol = parse_number(a.get("total_volume_mn")) or 0.0
        val = parse_number(a.get("total_value_cr")) or 0.0
        if not name or vol <= 0:
            continue
        apps_clean.append({
            "rank": int(parse_number(a.get("srno")) or (len(apps_clean) + 1)),
            "app": name,
            "volume_mn": round(vol, 2),
            "value_cr": round(val, 2),
            "volume_share_pct": round((vol / latest_total_vol) * 100, 2),
            "value_share_pct": round((val / latest_total_val) * 100, 2),
            "avg_ticket_inr": round((val * 1e7) / (vol * 1e6), 2),
        })

    # Clean Top Remitter Banks (Nov 2026)
    banks_clean = []
    for b in eco["banks"]:
        if b.get("is_total"):
            continue
        name = str(b.get("bank_name", "")).strip()
        vol = parse_number(b.get("volume_mn")) or 0.0
        val = parse_number(b.get("value_cr")) or 0.0
        if not name or vol <= 0:
            continue
        banks_clean.append({
            "rank": int(parse_number(b.get("sr_no")) or (len(banks_clean) + 1)),
            "bank": name,
            "volume_mn": round(vol, 2),
            "value_cr": round(val, 2),
            "volume_share_pct": round((vol / latest_total_vol) * 100, 2),
            "avg_ticket_inr": round((val * 1e7) / (vol * 1e6), 2),
        })
        if len(banks_clean) >= 10:
            break

    # Clean P2P vs P2M split
    p2p_clean = []
    for row in eco["p2p"]:
        y = int(row["target_year"])
        m = MONTH_MAP[row["target_month"].lower()]
        ym = f"{y:04d}-{m:02d}"
        tot_v = parse_number(row.get("total_volume_mn"))
        tot_val = parse_number(row.get("total_value_cr"))
        p2p_v = parse_number(row.get("p_2_p_volume_mn"))
        p2p_val = parse_number(row.get("p_2_p_value_cr"))
        p2m_v = parse_number(row.get("p_2_m_volume_mn"))
        p2m_val = parse_number(row.get("p_2_m_value_cr"))
        if not all([tot_v, tot_val, p2p_v, p2p_val, p2m_v, p2m_val]):
            continue
        p2p_clean.append({
            "ym": ym,
            "label": f"{calendar.month_abbr[m]} {y}",
            "total_volume_mn": round(tot_v, 2),
            "total_value_cr": round(tot_val, 2),
            "p2p_volume_mn": round(p2p_v, 2),
            "p2p_value_cr": round(p2p_val, 2),
            "p2m_volume_mn": round(p2m_v, 2),
            "p2m_value_cr": round(p2m_val, 2),
            "p2m_volume_share_pct": round((p2m_v / tot_v) * 100, 2),
            "p2m_value_share_pct": round((p2m_val / tot_val) * 100, 2),
            "p2p_avg_ticket_inr": round((p2p_val * 1e7) / (p2p_v * 1e6), 2),
            "p2m_avg_ticket_inr": round((p2m_val * 1e7) / (p2m_v * 1e6), 2),
        })
    p2p_clean.sort(key=lambda x: x["ym"])

    return {
        "monthly": monthly,
        "ecosystem_month": monthly[-1]["label"],
        "ecosystem_ym": monthly[-1]["ym"],
        "top_apps": apps_clean,
        "top_banks": banks_clean,
        "p2p_p2m": p2p_clean,
    }


def fetch_world_bank_data() -> dict:
    by_year: dict[int, dict] = {}
    last_updated = None

    for field, (code, _label) in WB_INDICATORS.items():
        url = f"https://api.worldbank.org/v2/country/IND/indicator/{code}?format=json&date=2015:2026&per_page=50"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        if payload and isinstance(payload[0], dict) and payload[0].get("lastupdated"):
            last_updated = payload[0]["lastupdated"]
        for entry in payload[1] or []:
            val = entry.get("value")
            if val is None:
                continue
            yr = int(entry["date"])
            rec = by_year.setdefault(yr, {"year": yr})
            if field in {"gdp_nominal_inr", "gdp_nominal_usd", "population"}:
                rec[field] = round(float(val), 2)
            else:
                rec[field] = round(float(val), 2)

    annual = [by_year[y] for y in sorted(by_year.keys())]
    # Add derived GDP in lakh crore INR for direct Indian macro comparison
    for rec in annual:
        if rec.get("gdp_nominal_inr"):
            rec["gdp_nominal_lakh_cr"] = round(rec["gdp_nominal_inr"] / 1e12, 2)
            rec["gdp_nominal_cr"] = round(rec["gdp_nominal_inr"] / 1e7, 2)
        if rec.get("gdp_nominal_usd"):
            rec["gdp_nominal_usd_trillion"] = round(rec["gdp_nominal_usd"] / 1e12, 3)

    return {
        "last_updated": last_updated,
        "indicators": {k: {"code": v[0], "name": v[1]} for k, v in WB_INDICATORS.items()},
        "annual": annual,
    }


class SimpleTableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.in_cell = False
        self.rows: list[list[str]] = []
        self.cur_row: list[str] = []
        self.cur_cell: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "tr":
            self.cur_row = []
        elif tag in ("td", "th"):
            self.in_cell = True
            self.cur_cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("td", "th") and self.in_cell:
            self.in_cell = False
            self.cur_row.append(re.sub(r"\s+", " ", "".join(self.cur_cell)).strip())
        elif tag == "tr":
            if any(self.cur_row):
                self.rows.append(self.cur_row)

    def handle_data(self, data: str) -> None:
        if self.in_cell:
            self.cur_cell.append(data)


def fetch_rbi_rates() -> dict:
    url = "https://www.rbi.org.in/Scripts/BS_NSDPDisplay.aspx?param=4"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    html = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", errors="ignore")
    tp = SimpleTableParser()
    tp.feed(html)

    nsdp_date = None
    rates: dict[str, dict] = {}
    for row in tp.rows:
        joined = " ".join(row)
        m = re.search(r"Date\s*:\s*([A-Za-z]+\s+\d+,\s+\d{4})", joined)
        if m and not nsdp_date:
            nsdp_date = m.group(1)
        if not row:
            continue
        label = row[0]
        if label == "Policy Repo Rate" and len(row) >= 7:
            rates["policy_repo_rate_pct"] = {"latest": float(row[6]), "year_ago": float(row[1]), "unit": "%"}
        elif label.startswith("Standing Deposit Facility") and len(row) >= 7:
            rates["sdf_rate_pct"] = {"latest": float(row[6]), "year_ago": float(row[1]), "unit": "%"}
        elif label.startswith("Marginal Standing Facility") and len(row) >= 7:
            rates["msf_rate_pct"] = {"latest": float(row[6]), "year_ago": float(row[1]), "unit": "%"}
        elif label == "Cash Reserve Ratio" and len(row) >= 7:
            rates["crr_pct"] = {"latest": float(row[6]), "year_ago": float(row[1]), "unit": "%"}
        elif label == "Statutory Liquidity Ratio" and len(row) >= 7:
            rates["slr_pct"] = {"latest": float(row[6]), "year_ago": float(row[1]), "unit": "%"}
        elif label == "Credit-Deposit Ratio" and len(row) >= 4:
            rates["credit_deposit_ratio_pct"] = {"latest": float(row[3]), "year_ago": float(row[1]), "unit": "%"}

    return {
        "source_url": url,
        "as_of": nsdp_date or "Latest RBI NSDP",
        "rates": rates,
    }


def build_annual_combined(monthly: list[dict], wb_annual: list[dict]) -> list[dict]:
    upi_by_year: dict[int, list[dict]] = {}
    for rec in monthly:
        upi_by_year.setdefault(rec["year"], []).append(rec)

    wb_by_year = {r["year"]: r for r in wb_annual}
    all_years = sorted(set(upi_by_year.keys()) | set(wb_by_year.keys()))

    combined = []
    prev_full_upi: dict | None = None
    for yr in all_years:
        if yr < 2016:
            continue
        m_rows = upi_by_year.get(yr, [])
        wb = wb_by_year.get(yr, {})
        months_covered = len(m_rows)
        is_full_year = months_covered == 12
        vol_mn = round(sum(r["volume_mn"] for r in m_rows), 2) if m_rows else None
        val_cr = round(sum(r["value_cr"] for r in m_rows), 2) if m_rows else None
        avg_ticket = round((val_cr * 1e7) / (vol_mn * 1e6), 2) if vol_mn and vol_mn > 0 else None
        banks_eoy = m_rows[-1]["banks_live"] if m_rows else None

        yoy_vol_pct = None
        yoy_val_pct = None
        if is_full_year and prev_full_upi and prev_full_upi["upi_volume_mn"] > 0:
            yoy_vol_pct = round(((vol_mn - prev_full_upi["upi_volume_mn"]) / prev_full_upi["upi_volume_mn"]) * 100, 2)
            yoy_val_pct = round(((val_cr - prev_full_upi["upi_value_cr"]) / prev_full_upi["upi_value_cr"]) * 100, 2)

        upi_pct_gdp = None
        if is_full_year and val_cr and wb.get("gdp_nominal_cr"):
            upi_pct_gdp = round((val_cr / wb["gdp_nominal_cr"]) * 100, 2)

        txns_per_capita = None
        if is_full_year and vol_mn and wb.get("population"):
            txns_per_capita = round((vol_mn * 1e6) / wb["population"], 2)

        entry = {
            "year": yr,
            "upi_months_covered": months_covered,
            "upi_is_full_year": is_full_year,
            "upi_volume_mn": vol_mn,
            "upi_volume_bn": round(vol_mn / 1000, 3) if vol_mn is not None else None,
            "upi_value_cr": val_cr,
            "upi_value_lakh_cr": round(val_cr / 1e5, 2) if val_cr is not None else None,
            "upi_avg_ticket_inr": avg_ticket,
            "upi_banks_eoy": banks_eoy,
            "upi_yoy_volume_pct": yoy_vol_pct,
            "upi_yoy_value_pct": yoy_val_pct,
            "upi_value_pct_of_gdp": upi_pct_gdp,
            "upi_txns_per_capita": txns_per_capita,
            "gdp_growth_pct": wb.get("gdp_growth_pct"),
            "cpi_inflation_pct": wb.get("cpi_inflation_pct"),
            "gdp_nominal_lakh_cr": wb.get("gdp_nominal_lakh_cr"),
            "gdp_nominal_usd_trillion": wb.get("gdp_nominal_usd_trillion"),
            "gdp_per_capita_usd": wb.get("gdp_per_capita_usd"),
            "internet_users_pct": wb.get("internet_users_pct"),
            "mobile_per_100": wb.get("mobile_per_100"),
            "inr_per_usd": wb.get("inr_per_usd"),
            "population": wb.get("population"),
            "account_ownership_pct": wb.get("account_ownership_pct"),
        }
        combined.append(entry)
        if is_full_year and vol_mn:
            prev_full_upi = entry

    return combined


def write_outputs(npci: dict, wb: dict, rbi: dict, annual: list[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    dataset = {
        "metadata": {
            "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "coverage": {
                "upi_monthly_start": npci["monthly"][0]["ym"],
                "upi_monthly_end": npci["monthly"][-1]["ym"],
                "upi_months_count": len(npci["monthly"]),
                "macro_start_year": wb["annual"][0]["year"],
                "macro_end_year": wb["annual"][-1]["year"],
                "ecosystem_snapshot": npci["ecosystem_month"],
                "rbi_rates_as_of": rbi["as_of"],
            },
            "sources": [
                {
                    "id": "npci_upi_monthly",
                    "name": "National Payments Corporation of India (NPCI) — UPI Product Statistics",
                    "url": "https://www.npci.org.in/product/upi/product-statistics",
                    "coverage": f"{npci['monthly'][0]['label']} – {npci['monthly'][-1]['label']} ({len(npci['monthly'])} monthly observations)",
                },
                {
                    "id": "npci_upi_ecosystem",
                    "name": "National Payments Corporation of India (NPCI) — UPI Ecosystem Statistics (Apps, Banks, P2P/P2M)",
                    "url": "https://www.npci.org.in/product/ecosystem-statistics/upi",
                    "coverage": f"{npci['ecosystem_month']} snapshot & P2P/P2M history",
                },
                {
                    "id": "world_bank_india",
                    "name": "World Bank Open Data API v2 (India WDI: MoSPI National Accounts, IMF IFS CPI, ITU, Global Findex)",
                    "url": "https://api.worldbank.org/v2/country/IND",
                    "coverage": f"{wb['annual'][0]['year']} – {wb['annual'][-1]['year']} (World Bank update: {wb['last_updated']})",
                },
                {
                    "id": "rbi_nsdp",
                    "name": "Reserve Bank of India (RBI) — National Summary Data Page (Weekly Statistical Supplement)",
                    "url": rbi["source_url"],
                    "coverage": f"As of {rbi['as_of']}",
                },
            ],
        },
        "upi_monthly": npci["monthly"],
        "annual_combined": annual,
        "ecosystem": {
            "month": npci["ecosystem_month"],
            "ym": npci["ecosystem_ym"],
            "top_apps": npci["top_apps"],
            "top_banks": npci["top_banks"],
            "p2p_p2m": npci["p2p_p2m"],
        },
        "rbi_snapshot": rbi,
    }

    json_path = DATA_DIR / "india-macro-upi.json"
    json_path.write_text(json.dumps(dataset, indent=2) + "\n", encoding="utf-8")

    # Export clean CSVs for transparency and direct reuse
    upi_csv = DATA_DIR / "npci-upi-monthly.csv"
    with upi_csv.open("w", newline="", encoding="utf-8") as f:
        fields = [
            "ym", "label", "fiscal_year", "banks_live", "volume_mn", "value_cr",
            "avg_ticket_inr", "daily_volume_mn", "daily_value_cr",
            "yoy_volume_pct", "yoy_value_pct",
        ]
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(npci["monthly"])

    macro_csv = DATA_DIR / "worldbank-india-macro.csv"
    with macro_csv.open("w", newline="", encoding="utf-8") as f:
        fields = [
            "year", "gdp_growth_pct", "cpi_inflation_pct", "gdp_nominal_lakh_cr",
            "gdp_nominal_usd_trillion", "gdp_per_capita_usd", "internet_users_pct",
            "mobile_per_100", "inr_per_usd", "population", "account_ownership_pct",
        ]
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(wb["annual"])

    print(f"Wrote {json_path} ({json_path.stat().st_size:,} bytes)")
    print(f"Wrote {upi_csv} ({len(npci['monthly'])} rows)")
    print(f"Wrote {macro_csv} ({len(wb['annual'])} rows)")


def main() -> None:
    print("Fetching NPCI official UPI statistics...")
    npci = fetch_npci_data()
    print(f"  NPCI monthly rows: {len(npci['monthly'])} ({npci['monthly'][0]['ym']} to {npci['monthly'][-1]['ym']})")
    print(f"  NPCI top apps: {len(npci['top_apps'])}, top banks: {len(npci['top_banks'])}, P2P/P2M rows: {len(npci['p2p_p2m'])}")

    print("Fetching World Bank Open Data API (India)...")
    wb = fetch_world_bank_data()
    print(f"  World Bank years: {wb['annual'][0]['year']} to {wb['annual'][-1]['year']} (updated {wb['last_updated']})")

    print("Fetching RBI Official NSDP key policy rates...")
    rbi = fetch_rbi_rates()
    print(f"  RBI NSDP date: {rbi['as_of']}, rates captured: {list(rbi['rates'].keys())}")

    annual = build_annual_combined(npci["monthly"], wb["annual"])
    write_outputs(npci, wb, rbi, annual)


if __name__ == "__main__":
    main()
