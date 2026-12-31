# Launch Posts & Resume Bullets: India Macro & UPI Pulse

---

## X (Twitter) Thread

**Tweet 1 (Hook + 3 Real Verified Numbers):**
I pulled all 128 consecutive months of official NPCI UPI data (Apr 2016 to Nov 2026) + 36 states & 780 districts + World Bank macro & RBI policy rates to build **India Macro & UPI Pulse**.

3 real numbers that jumped out:

1. UPI annual value surged from **17.1% of India's nominal GDP in 2020** (Rs 33.88L Cr) to **86.8% in 2025** (Rs 299.75L Cr), hitting **~9,535 transactions every second** in Nov 2026.
2. Average UPI ticket size fell **31.3%** from its 2021 peak (Rs 1,848) to **Rs 1,260** as merchant (P2M) scans jumped from **39.1% to 62.6%** of all payments (avg **Rs 620**).
3. At the district level, **Bengaluru Urban (#1 at 709.5M txns/month)** edges out **Mumbai Suburban (#2 at 668.4M)** and **Pune (#3 at 427.5M)**.

Explore the live interactive dashboard + AI Analyst (free, zero API key needed):
https://diyu04.github.io/india-macro-upi/

**Tweet 2 (Interactive India Map + App Share):**
Two more wild visuals inside the app:
- **Interactive 36-State India Map** (click any state for top districts, or flip to Avg Ticket Size to see how Maharashtra's Rs 1,155 micro-scans contrast with Punjab's Rs 1,805):
  https://diyu04.github.io/india-macro-upi/map.html
- **UPI App Landscape**: PhonePe (44.9%) + Google Pay (31.4%) control **76.3%** of volume, Navi (5.5%, Rs 515 avg) grows on micro-payments, while CRED averages **Rs 4,223/txn**:
  https://diyu04.github.io/india-macro-upi/ecosystem.html

Full reproducible Python pipeline (`scripts/fetch_data.py`), open CSVs, and automated CI tests on GitHub:
https://github.com/Diyu04/india-macro-upi

---

## LinkedIn Post

India's digital payments story gets quoted everywhere, but rarely with the full 10-year monthly ledger, all 36 states and 780 districts, and macroeconomic reality lined up in one interactive workspace.

I built **India Macro & UPI Pulse**, a multi-page open-data app powered by Apache ECharts 5 and a reproducible Python ETL pipeline (`scripts/fetch_data.py`) pulling directly from NPCI, the World Bank Open Data API, and the Reserve Bank of India (RBI).

Four verified findings from the official data:

1. **Macro-scale digital velocity:** Annual UPI value grew from 17.1% of India's nominal GDP in 2020 (Rs 33.88 lakh crore) to 86.8% in 2025 (Rs 299.75 lakh crore). In Nov 2026 alone, India averaged 823.8 million UPI transactions per day (~9,535 per second).
2. **Everyday merchant adoption drove ticket sizes down:** Average UPI ticket size fell 31.3% from its 2021 peak (Rs 1,848) to Rs 1,260 in Nov 2026 because merchant (P2M) scans rose from 39.1% to 62.6% of all volume at an average ticket of just Rs 620.
3. **Geography of UPI (36 States & 780 Districts):** Maharashtra leads all states (2.53B txns, 10.25% share), while at the district level Bengaluru Urban (#1 at 709.5M) edges out Mumbai Suburban (668.4M) and Pune (427.5M). South (31.2%) + West (26.8%) drive 58.0% of mapped volume.
4. **Disinflation with strong growth:** CPI inflation cooled from 6.70% (2022) to 2.40% (2025) while real GDP growth accelerated to 7.82% (2025) and internet penetration reached 70.0%.

Explore each interactive page directly (dark/light mode + 1-click PNG chart export for sharing):
- Live Pulse & 10-Year Timeline: https://diyu04.github.io/india-macro-upi/
- 36-State & 780-District India Map: https://diyu04.github.io/india-macro-upi/map.html
- UPI Apps, Ticket Map & P2M Split: https://diyu04.github.io/india-macro-upi/ecosystem.html
- Macro vs Digital & RBI Rates: https://diyu04.github.io/india-macro-upi/macro.html
- Grounded AI Macro Analyst & CSVs: https://diyu04.github.io/india-macro-upi/analyst.html

GitHub repository: https://github.com/Diyu04/india-macro-upi

#IndiaEconomy #UPI #Fintech #DataVisualization #OpenData #Macroeconomics #DigitalPublicInfrastructure

---

## Resume Bullets

- **Built India Macro & UPI Pulse**, a multi-page open-data web app ingesting 128 consecutive months of official NPCI UPI statistics (Apr 2016 to Nov 2026), 36-state/780-district regional volumes, World Bank India macro series (GDP, CPI, internet penetration), and live RBI policy rates via a reproducible Python ETL pipeline (`scripts/fetch_data.py`), hosted zero-build on GitHub Pages.
- **Engineered interactive Apache ECharts 5 analytics and a grounded AI Macro Analyst**, including a 36-state clickable India choropleth map with district drill-down, P2M vs P2P ticket-size decomposition, Volume-vs-Ticket app bubble map, 1-click PNG chart exports, a Zero-Key natural-language analyst (with optional Gemini BYOK), `node --test` CI data-integrity gates, and Playwright desktop/mobile QA.
