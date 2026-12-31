# Launch Posts & Resume Bullets: India Macro & UPI Pulse

---

## X (Twitter) Post / Mini-Thread

**Tweet 1 (Hook + 3 Eye-Opening Real Numbers):**
I pulled all 128 consecutive months of official NPCI UPI data (Apr 2016 to Nov 2026) and paired it with World Bank India macro data + RBI policy rates to build **India Macro & UPI Pulse**.

3 real numbers that stood out:

1. UPI annual value surged from **17.1% of India's nominal GDP in 2020** (Rs 33.88L Cr) to **86.8% in 2025** (Rs 299.75L Cr). In Nov 2026, India averaged **823.8 million UPI payments/day** (~9,535 every second).
2. Average UPI ticket size fell **31.3%** from its 2021 peak (Rs 1,848) to **Rs 1,260** in Nov 2026. Why? Merchant (P2M) payments jumped from **39.1% to 62.6%** of all volume at an average ticket of just **Rs 620**.
3. From 2022 to 2025, India's CPI inflation cooled from **6.70% to 2.40%** while real GDP growth accelerated to **7.82%** and internet penetration hit **70.0%**.

Explore the interactive charts + AI Macro Analyst (100% free, zero API key needed):
https://diyu04.github.io/india-macro-upi/

**Tweet 2 (App & Bank Concentration Bonus):**
Bonus finding from NPCI's Nov 2026 Ecosystem Ledger:
- PhonePe (44.9%) + Google Pay (31.4%) still process **76.3%** of all UPI volume.
- Challengers Navi (5.5%, avg ticket Rs 515) and super.money (1.6%, Rs 525) are growing on micro-payments, while CRED averages **Rs 4,223/txn**.
- State Bank of India alone originates **25.2%** of all UPI transactions (6.23 billion in a single month).

Full reproducible Python data pipeline (`scripts/fetch_data.py`), open CSVs, and automated unit tests on GitHub:
https://github.com/Diyu04/india-macro-upi

---

## LinkedIn Post

India's digital payments story gets quoted constantly, but rarely with the full 10-year monthly ledger lined up directly against macroeconomic reality.

I built **India Macro & UPI Pulse**, an open-data visual explorer inspired by Our World in Data and The Economist. It pulls 128 consecutive months of official NPCI UPI statistics (Apr 2016 to Nov 2026), World Bank India macroeconomic indicators (2015 to 2025), and live RBI National Summary Data Page policy rates (Dec 2026) via a reproducible Python pipeline.

Three verified patterns from the official data:

1. **Macro-scale digital velocity:** Annual UPI value climbed from 17.1% of India's nominal GDP in 2020 (Rs 33.88 lakh crore) to 86.8% in 2025 (Rs 299.75 lakh crore). In 2026 Jan to Nov YTD alone, UPI has already cleared Rs 324.29 lakh crore, averaging 823.8 million transactions per day (~9,535 per second) in Nov 2026.
2. **A shrinking ticket size is a feature, not a bug:** Average UPI ticket size declined 31.3% from its 2021 annual peak of Rs 1,848 to Rs 1,260 in Nov 2026. NPCI's P2P vs P2M breakdown explains why: merchant payments grew from 39.1% of volume in Nov 2021 to 62.6% in Nov 2026, averaging Rs 620 per merchant scan versus Rs 2,331 for peer-to-peer transfers.
3. **Disinflation alongside resilient growth:** India's CPI inflation eased from 6.70% (2022) to 2.40% (2025) while real GDP growth held at 7.82% (2025) and internet penetration reached 70.0% (up from 43.4% in 2020).

What you can explore in the app:
- Interactive 10-year UPI Timeline with dual range sliders, log scale, and a custom YoY / Multi-Year Growth Calculator
- Merchant (P2M) takeover chart + Top 10 UPI Apps and Top 10 Remitter Banks market share
- Macro vs Digital Reality comparison with synchronized year-range sliders and official RBI policy rates
- A grounded Plain-English AI Macro Analyst that works instantly with zero API keys (plus optional free Gemini BYOK mode)

Try it live: https://diyu04.github.io/india-macro-upi/
Code, CSV exports, and fetch script: https://github.com/Diyu04/india-macro-upi

#IndiaEconomy #UPI #Fintech #DataVisualization #OpenData #Macroeconomics #DigitalPublicInfrastructure

---

## Resume Bullets

- **Built India Macro & UPI Pulse**, an open-data economic explorer ingesting 128 consecutive months of official NPCI UPI product/ecosystem statistics (Apr 2016 to Nov 2026), World Bank India macro indicators (GDP, CPI, internet penetration), and live RBI policy rates via a reproducible Python ETL pipeline (`scripts/fetch_data.py`), with zero-build static ES Modules hosted on GitHub Pages.
- **Engineered interactive macro-fintech analytics and a grounded AI Analyst**, featuring custom YoY/CAGR calculators, P2M vs P2P ticket-size decomposition, Top 10 UPI app/bank concentration visuals, a deterministic Zero-Key natural-language query engine (with optional Gemini BYOK), automated `node --test` data-integrity test gates in GitHub Actions, and Playwright visual QA.
