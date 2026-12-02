<p align="center">
  <img src="assets/readme/hero.svg" alt="EPL Analytics Dashboard — Premier League Scouting &amp; Best XI" width="100%" />
</p>

<p align="center">
  <strong>Interactive English Premier League (2025/26 GW1–35) scouting dashboard with 4-3-3 Best XI, Chart.js radar comparisons, and a Wonderkids room.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Chart.js-Radar-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/Python-3.8%2B-3776AB?logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/github/last-commit/aswinkj2006/EPL-Analysis" alt="Last Commit" />
</p>

---

## Overview

**EPL Analytics Dashboard** combines a Python data-enrichment pipeline (`data_generator.py`) with a Premier League–themed web interface (`#37003c` / `#00ff87`). It covers 526 players across all 20 clubs using Kaggle GW1–35 stats enriched with live Fantasy Premier League (FPL) metadata, player headshots, and club badges.

## Screenshots / Preview

<!-- TODO: add screenshots of the 4-3-3 Best XI pitch and Chart.js Radar comparison modal -->

## Features

- **Multi-Metric Player Rankings**: Search, filter, and sort 526 players across 20 clubs by Rating, Goals, Assists, G+A, Appearances, or Minutes in Grid or Table views.
- **4-3-3 Best XI Visualizer**: Automatically builds the league's highest-rated 4-3-3 lineup with a 1,200-minute minimum threshold to filter out small-sample anomalies.
- **Side-by-Side Radar Comparison**: Position-tailored Chart.js radar charts for Forwards (xG, xA, shots, dribbling), Midfielders (key passes, pass accuracy, recoveries), Defenders (tackles, interceptions, clean sheets), and Goalkeepers (saves, goals prevented).
- **Wonderkids Scouting Room**: Filters players aged 22 or under (born 2003+) by position and performance.
- **FPL Metadata Enrichment**: `data_generator.py` fuzzy-matches Kaggle records against the FPL bootstrap-static API and compiles `data.js`.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, Vanilla CSS3, Vanilla JavaScript (`app.js`) |
| Charts & Icons | Chart.js, Google Material Symbols, Outfit font |
| Data Pipeline | Python 3, `pandas`, `requests` (`data_generator.py`) |

## Getting Started

Because the dataset compiles into `data.js`, the dashboard runs with zero backend or database setup:

```bash
git clone https://github.com/aswinkj2006/EPL-Analysis.git
cd EPL-Analysis
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser.

To regenerate `data.js` from `epl_player_stats.csv` and the FPL API:

```bash
pip install pandas requests
python3 data_generator.py
```

## Project Structure

```text
├── assets/readme/          # README hero SVG
├── index.html              # SPA markup & view containers
├── styles.css              # Premier League theme, pitch & glassmorphic styles
├── app.js                  # Routing, sorting, Best XI & Chart.js radar logic
├── data.js                 # Compiled player & club dataset
├── data_generator.py       # Kaggle + FPL API enrichment pipeline
└── epl_player_stats.csv    # Source player stats dataset
```

## License

This project is licensed under the [MIT License](LICENSE).

## Author

**Aswin K J** — [@aswinkj2006](https://github.com/aswinkj2006)
