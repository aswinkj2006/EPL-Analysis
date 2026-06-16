import json
import sys
import requests
import unicodedata
import pandas as pd

sys.stdout.reconfigure(encoding='utf-8')

print("Starting data generation and enrichment pipeline...")

# Load Kaggle data
csv_file = 'premier_league_complete_stats_until35thGameDayOnSeason2025-26.csv'
print(f"Reading Kaggle dataset: {csv_file}")
with open(csv_file, encoding='utf-8', errors='replace') as f:
    df = pd.read_csv(f)

# Load FPL static database
fpl_url = 'https://fantasy.premierleague.com/api/bootstrap-static/'
print(f"Fetching live player metadata from FPL API: {fpl_url}")
fpl_res = requests.get(fpl_url).json()

fpl_players = fpl_res['elements']
fpl_teams_list = fpl_res['teams']
fpl_teams = {t['id']: t for t in fpl_teams_list}

# Map Kaggle team_name to FPL team name
team_map = {
    'Arsenal': 'Arsenal',
    'Manchester City': 'Man City',
    'Manchester United': 'Man Utd',
    'Liverpool FC': 'Liverpool',
    'Aston Villa': 'Aston Villa',
    'Bournemouth': 'Bournemouth',
    'Brentford': 'Brentford',
    'Brighton &amp; Hove Albion': 'Brighton',
    'Chelsea': 'Chelsea',
    'Everton': 'Everton',
    'Fulham': 'Fulham',
    'Sunderland': 'Sunderland',
    'Newcastle United': 'Newcastle',
    'Leeds United': 'Leeds',
    'Crystal Palace': 'Crystal Palace',
    'Nottingham Forest': "Nott'm Forest",
    'Tottenham Hotspur': 'Spurs',
    'West Ham United': 'West Ham',
    'Burnley': 'Burnley',
    'Wolverhampton': 'Wolves'
}

def clean_name(name):
    if not isinstance(name, str):
        return ''
    # Normalize to remove accents/diacritics
    n = unicodedata.normalize('NFKD', name)
    n = ''.join([c for c in n if not unicodedata.combining(c)])
    # Strip dots, dashes, quotes, apostrophes
    for char in ['.', '-', "'", '`', ',']:
        n = n.replace(char, ' ')
    return ' '.join(n.lower().split())

print("Matching players and compiling data...")

# Build a team metadata dictionary to export to JS
epl_teams = {}
for k_team, f_team_name in team_map.items():
    # Find matching FPL team
    f_team_data = next((t for t in fpl_teams_list if t['name'] == f_team_name), None)
    if f_team_data:
        epl_teams[k_team] = {
            'name': k_team,
            'short_name': f_team_data['short_name'],
            'code': f_team_data['code'],
            'badge_url': f"https://resources.premierleague.com/premierleague/badges/70/t{f_team_data['code']}.png",
            'strength': f_team_data['strength']
        }
    else:
        # Fallback if team data not found
        epl_teams[k_team] = {
            'name': k_team,
            'short_name': k_team[:3].upper(),
            'code': 0,
            'badge_url': '',
            'strength': 3
        }

players_data = []
unmatched_count = 0

for idx, row in df.iterrows():
    k_name = row['player_name']
    k_team = row['team_name']
    f_team_expected = team_map.get(k_team, '')
    
    ck_name = clean_name(k_name)
    ck_name_parts = set(ck_name.split())
    
    # Filter candidates by team name
    candidates = [p for p in fpl_players if fpl_teams[p['team']]['name'] == f_team_expected]
    
    best_match = None
    best_score = 0
    
    # 1. Look for exact matches first
    for p in candidates:
        fn = clean_name(p['first_name'])
        sn = clean_name(p['second_name'])
        wn = clean_name(p['web_name'])
        fullname = f'{fn} {sn}'
        
        if ck_name == fullname or ck_name == sn or ck_name == wn:
            best_match = p
            break
            
    # 2. Look for overlap matches if no exact match found
    if best_match is None:
        for p in candidates:
            fn = clean_name(p['first_name'])
            sn = clean_name(p['second_name'])
            wn = clean_name(p['web_name'])
            fullname = f'{fn} {sn}'
            
            f_parts = set(fullname.split()) | set(wn.split())
            intersect = ck_name_parts & f_parts
            if len(intersect) > best_score and len(intersect) >= 1:
                best_score = len(intersect)
                best_match = p
                
    # Compile final player structure
    player_dict = row.to_dict()
    
    if best_match is not None:
        birth_date = best_match.get('birth_date', '')
        age = None
        if birth_date:
            try:
                # Compute age at end of 2025/26 season (mid 2026)
                birth_year = int(birth_date.split('-')[0])
                age = 2026 - birth_year
            except Exception:
                pass
                
        player_dict['age'] = age
        player_dict['birth_date'] = birth_date
        player_dict['fpl_code'] = best_match['code']
        player_dict['fpl_web_name'] = best_match['web_name']
        player_dict['photo_url'] = f"https://resources.premierleague.com/premierleague/photos/players/250x250/p{best_match['code']}.png"
    else:
        unmatched_count += 1
        player_dict['age'] = None
        player_dict['birth_date'] = ''
        player_dict['fpl_code'] = None
        player_dict['fpl_web_name'] = k_name
        player_dict['photo_url'] = "https://resources.premierleague.com/premierleague/photos/players/250x250/pplaceholder.png" # Silhouette placeholder

    # Add team badge and short name directly for convenience
    team_info = epl_teams.get(k_team, {})
    player_dict['team_badge_url'] = team_info.get('badge_url', '')
    player_dict['team_short_name'] = team_info.get('short_name', k_team[:3].upper())
    
    # Replace NaN or None numeric fields with 0 or standard fallbacks to avoid JSON errors
    for k, v in player_dict.items():
        if pd.isna(v):
            player_dict[k] = None

    players_data.append(player_dict)

print(f"Data matching complete. Total players: {len(players_data)}, Unmatched: {unmatched_count}")

# Save data.js
js_content = f"""// Premier League 2025-26 Season Data (GW1-35)
// Enriched with player metadata from the FPL API

const EPL_TEAMS = {json.dumps(epl_teams)};

const EPL_PLAYERS = {json.dumps(players_data)};
"""

output_path = 'data.js'
print(f"Writing parsed results to: {output_path}")
with open(output_path, 'w', encoding='utf-8') as f:
    f.write(js_content)

print("Pipeline executed successfully!")
