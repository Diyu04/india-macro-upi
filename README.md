# India Macro & UPI Pulse

An interactive, publication-grade open-data explorer pairing **128 consecutive months of official NPCI UPI payment statistics (Apr 2016 to Nov 2026)** with **World Bank India macroeconomic data (2015 to 2025)** and **live Reserve Bank of India (RBI) policy rates (Dec 2026)**.

Live site (GitHub Pages): [https://diyu04.github.io/india-macro-upi/](https://diyu04.github.io/india-macro-upi/)

## Key Highlights

- **UPI Explosion Timeline (128 months, zero gaps):** Apache ECharts 5 interactive gradient area curve with milestone pins (`COVID Lockdown`, `10B/mo`, `Peak 25.47B`), in-chart DataZoom brush, log-scale toggle, and a **YoY & Multi-Year Growth Calculator**.
- **Interactive India 36-State & 780-District Choropleth Map:** Official NPCI Nov 2026 state and district data rendered on a 36-state/UT India map (switchable across Volume, Value, and Avg Ticket Size), with click-to-drill-down district leaderboards (Bengaluru Urban #1 at 709.5M, Mumbai Suburban #2 at 668.4M) and a 6-region zone breakdown.
- **Merchant (P2M) Takeover & Ecosystem Concentration:** Interactive chart showing why UPI's average ticket size dropped 31.3% from its 2021 peak (Rs 1,848 to Rs 1,260 in Nov 2026) as merchant P2M share jumped from 39.1% to 62.6% (Rs 620 avg), alongside Top 10 UPI Apps bars, a Volume-vs-Ticket Bubble Map, and Top 10 Remitter Banks.
- **Macro vs Digital Reality (2017 to 2025):** Synchronized GDP growth vs CPI inflation and UPI Value as % of Nominal GDP charts with interactive year-range sliders, official RBI Weekly Statistical Supplement policy rates, and a full annual reference ledger.
- **"What Changed Since 2020?" Insight Cards:** Toggle between full-year (2020 vs 2025) and latest monthly (Nov 2020 vs Nov 2026) structural comparisons.
- **Grounded AI Macro Analyst:** Works out of the box in **Zero-Key Local Mode** with exact monthly/annual figures and citations, plus an optional browser-only Google Gemini API key mode (BYOK).

## Official Data Sources & Coverage

All numbers are fetched reproducibly by `scripts/fetch_data.py` with zero fabricated or manually typed rows:

| Dataset | Official Institution | Endpoint / Reference | Coverage |
|---|---|---|---|
| Monthly UPI Product Statistics | National Payments Corporation of India (NPCI) | `https://www.npci.org.in/product/upi/product-statistics` | Apr 2016 to Nov 2026 (128 consecutive months) |
| UPI Ecosystem & Regional Statistics (Apps, Banks, P2P/P2M, 36 States & 780 Districts) | National Payments Corporation of India (NPCI) | `https://www.npci.org.in/product/ecosystem-statistics/upi` | Nov 2026 Apps, Banks, States & Districts; Nov 2021 to Nov 2026 P2P/P2M |
| India Macro & Digital Indicators | World Bank Open Data API v2 (MoSPI, IMF IFS, ITU, Global Findex) | `https://api.worldbank.org/v2/country/IND` (`NY.GDP.MKTP.KD.ZG`, `FP.CPI.TOTL.ZG`, `NY.GDP.MKTP.CN`, `NY.GDP.MKTP.CD`, `IT.NET.USER.ZS`, `FX.OWN.TOTL.ZS`, `SP.POP.TOTL`) | 2015 to 2025 (World Bank update: Dec 16, 2026) |
| Monetary Policy & Banking Ratios | Reserve Bank of India (RBI) | `https://www.rbi.org.in/Scripts/BS_NSDPDisplay.aspx?param=4` (National Summary Data Page) | As of Dec 25, 2026 |

### Methodology & Unit Checks

- **Average Ticket Size (INR):** `(value_cr * 1e7) / (volume_mn * 1e6)`
- **UPI Annual Value as % of Nominal GDP:** `(annual_upi_value_cr / (gdp_nominal_inr / 1e7)) * 100` (full 12-month calendar years only; 2026 Jan to Nov YTD is explicitly badged `11m YTD` and never compared against full-year totals).
- Clean open exports are committed in `data/npci-upi-monthly.csv`, `data/worldbank-india-macro.csv`, and `data/india-macro-upi.json`.

## Running Locally & Reproducing Data

Zero build step and zero npm runtime dependencies:

```bash
# 1. Run unit tests (data integrity, arithmetic, YoY, AI Analyst)
npm test

# 2. Serve locally
python3 -m http.server 8773
# Open http://localhost:8773/

# 3. Refresh datasets from live NPCI, World Bank, and RBI sources (requires Python 3.10+ & Playwright)
python3 scripts/fetch_data.py
```

## Author

Built by **Diya Bajaj** ([GitHub @Diyu04](https://github.com/Diyu04)).
