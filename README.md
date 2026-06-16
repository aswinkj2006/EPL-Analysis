# EPL Analytics Dashboard (2025/26 Season)

A premium, interactive English Premier League statistics and scouting dashboard built using the player stats dataset (GW1-35). This application is designed with the official Premier League visual identity, featuring a sleek dark-purple glassmorphic interface, a dynamic tactical Best XI visualizer, a side-by-side player comparison tool with radar charts, and a wonderkid scouting room.

---

## 🌟 Key Features

1. **Player Rankings (Multi-Metric)**
   - View, search, and filter all 526 Premier League players across all 20 clubs.
   - Dynamically sort by Rating, Goals, Assists, Goals + Assists, Appearances, or Minutes Played.
   - Supports both a high-fidelity Grid card view and a compact Table list view.

2. **Best XI Visualizer (4-3-3 Formation)**
   - Automatically computes and places the league's top-performing players into a visual **4-3-3 football pitch** based on average match ratings.
   - Enforces a **1,200-minute minimum game time threshold** to filter out small sample size anomalies (e.g. backup players with only a few matches).
   - Display includes official player photos and club badges. Click any node to open the full season scouting card.

3. **Side-by-Side Player Comparison**
   - Search and select any two players to compare their tactical profiles.
   - Uses **Chart.js** to render responsive, custom-styled radar charts based on player position:
     - **Forwards**: Goals, assists, expected goals (xG), expected assists (xA), shots, and dribbling.
     - **Midfielders**: Key passes, pass accuracy, big chances created, recoveries, assists, and rating.
     - **Defenders**: Tackles won, interceptions, clearances, aerial wins, clean sheets, and rating.
     - **Goalkeepers**: Saves, clean sheets, goals prevented, high claims, saves caught, and rating.
   - Features a detailed comparison table with green highlight tags marking the "winner" of each category.

4. **Wonderkids Scouting Room**
   - Filter and view players aged **22 or under** (born in 2003 or later).
   - Easily spot upcoming talents, filter by position, and sort by performance metrics.
   - Highlighted with a custom "Wonderkid" ribbon.

5. **Official Branding & Dynamic Media**
   - Designed around the official Premier League deep purple (`#37003c`) and neon green (`#00ff87`) brand scheme.
   - Integrates live player headshots and club badges fetched directly from the official Premier League CDN via persistent player codes.
   - Uses an offline-capable inline SVG silhouette face avatar if a player's official image is missing.

---

## 🛠️ Technical Stack & Architecture

- **Front-end**: HTML5, Vanilla CSS3 (Custom variables, linear-gradient turf design, glassmorphism), Vanilla JavaScript (ES6+).
- **Data Visualizations**: [Chart.js](https://www.chartjs.org/) (Radar/Spider Chart configurations).
- **Icons**: Google Material Symbols.
- **Typography**: Google Fonts (Outfit).
- **Data Pipeline (`data_generator.py`)**: A Python pipeline that ingests the raw Kaggle CSV, hits the live FPL API static endpoints, matches names using a team-aware fuzzy normalization filter, computes players' ages, extracts CDN codes, and minifies the output into a static `data.js` database.

---

## 🚀 How to Run Locally

Since the dashboard compiles into a static data file, it has **zero database dependencies or CORS issues**, meaning it runs instantly in any browser.

### Option A: Double-Click
Simply open `index.html` in your web browser of choice.

### Option B: Local Server
For the best experience (smooth loading of CDN media assets), spin up a simple local server:

**Using Python:**
```bash
python -m http.server 8000
```
Then visit `http://localhost:8000` in your browser.

**Using Node.js (npx):**
```bash
npx serve .
```

---

## 📂 Repository Structure

* `index.html` - Main dashboard markup and SPA view containers.
* `styles.css` - Responsive grid rules, layout, pitch markings, and animations.
* `app.js` - Routing, statistical sorting, autocomplete dropdowns, Chart.js loaders, and modal templates.
* `data.js` - Minified player stats and team metadata database.
* `data_generator.py` - Ingestion and enrichment script.
* `premier_league_complete_stats_until35thGameDayOnSeason2025-26.csv` - Ingested database source.
* `README.md` - Documentation.
