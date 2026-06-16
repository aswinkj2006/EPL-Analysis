// app.js - EPL Stats Dashboard Front-end Application logic

document.addEventListener('DOMContentLoaded', () => {
  // Global State
  const SILHOUETTE_SVG = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='35' r='20' fill='%2396809b'/><path d='M15 85 C15 55, 85 55, 85 85 Z' fill='%2396809b'/></svg>";
  
  let filteredPlayers = [];
  let currentOffset = 0;
  const itemsPerPage = 12;
  
  let player1 = null;
  let player2 = null;
  let comparisonChart = null;
  
  // Current view element
  let activeView = 'rankings';

  // Initialize App
  init();

  function init() {
    setupRouting();
    calculateHeaderStats();
    populateTeamFilters();
    setupFilters();
    setupViewToggle();
    setupBestXI();
    setupComparisonTool();
    setupModal();
    
    // Initial render
    applyFilters();
  }

  // ==========================================================================
  // SPA Routing
  // ==========================================================================
  function setupRouting() {
    const menuItems = document.querySelectorAll('.menu-item');
    const viewSections = document.querySelectorAll('.view-section');

    function navigate(viewName) {
      activeView = viewName;
      
      // Update sidebar menu active state
      menuItems.forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });

      // Show/hide view sections
      viewSections.forEach(section => {
        if (section.id === `${viewName}-view`) {
          section.classList.add('active');
        } else {
          section.classList.remove('active');
        }
      });

      // Special initializations on view switch
      if (viewName === 'best-xi') {
        setupBestXI();
      } else if (viewName === 'prodigies') {
        applyProdigyFilters();
      } else if (viewName === 'comparison') {
        renderComparisonDisplay();
      }
      
      // Reset scroll position
      window.scrollTo(0, 0);
    }

    // Menu click handling
    menuItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = item.getAttribute('data-view');
        window.location.hash = targetView;
        navigate(targetView);
      });
    });

    // Check hash on load
    if (window.location.hash) {
      const hash = window.location.hash.substring(1);
      const matched = ['rankings', 'best-xi', 'comparison', 'prodigies'].includes(hash);
      if (matched) {
        navigate(hash);
      }
    }
  }

  // ==========================================================================
  // Header statistics (KPIs)
  // ==========================================================================
  function calculateHeaderStats() {
    // Total players
    document.getElementById('kpi-total-players').textContent = EPL_PLAYERS.length;

    // Top Goalscorer
    let topScorer = { name: 'None', goals: 0, team: '' };
    // Top Assister
    let topAssister = { name: 'None', assists: 0, team: '' };
    // Clean Sheets Leader
    let topCS = { name: 'None', cleanSheets: 0, team: '' };

    EPL_PLAYERS.forEach(player => {
      const goals = player.goals || 0;
      if (goals > topScorer.goals) {
        topScorer = { name: player.player_name, goals: goals, team: player.team_short_name };
      }

      const assists = player.assists || 0;
      if (assists > topAssister.assists) {
        topAssister = { name: player.player_name, assists: assists, team: player.team_short_name };
      }

      if (player.position === 'G') {
        const cs = player.cleanSheet || 0;
        if (cs > topCS.cleanSheets) {
          topCS = { name: player.player_name, cleanSheets: cs, team: player.team_short_name };
        }
      }
    });

    document.getElementById('kpi-top-scorer').textContent = `${topScorer.goals} (${topScorer.name})`;
    document.getElementById('kpi-top-assister').textContent = `${topAssister.assists} (${topAssister.name})`;
    document.getElementById('kpi-clean-sheets').textContent = `${topCS.cleanSheets} (${topCS.name})`;
  }

  // Populate select dropdown for teams in filters
  function populateTeamFilters() {
    const filterTeam = document.getElementById('filter-team');
    // Clear initial options except 'all'
    filterTeam.innerHTML = '<option value="all">All Teams</option>';
    
    // Sort teams alphabetically
    const sortedTeams = Object.keys(EPL_TEAMS).sort();
    sortedTeams.forEach(team => {
      const option = document.createElement('option');
      option.value = team;
      option.textContent = team;
      filterTeam.appendChild(option);
    });
  }

  // ==========================================================================
  // VIEW 1: PLAYER RANKINGS - Filtering, Sorting & Rendering
  // ==========================================================================
  function setupFilters() {
    const searchInput = document.getElementById('search-input');
    const filterPosition = document.getElementById('filter-position');
    const filterTeam = document.getElementById('filter-team');
    const filterSort = document.getElementById('filter-sort');
    const loadMoreBtn = document.getElementById('btn-load-more');

    searchInput.addEventListener('input', applyFilters);
    filterPosition.addEventListener('change', applyFilters);
    filterTeam.addEventListener('change', applyFilters);
    filterSort.addEventListener('change', applyFilters);

    loadMoreBtn.addEventListener('click', () => {
      currentOffset += itemsPerPage;
      renderRankingsContent(true);
    });

    // Handle sort clicks on table columns
    const tableHeaders = document.querySelectorAll('.player-table th.sortable');
    tableHeaders.forEach(th => {
      th.addEventListener('click', () => {
        const sortMetric = th.getAttribute('data-sort');
        filterSort.value = sortMetric;
        applyFilters();
      });
    });
  }

  function setupViewToggle() {
    const btnGrid = document.getElementById('btn-grid-view');
    const btnTable = document.getElementById('btn-table-view');
    const rankingsGrid = document.getElementById('rankings-grid');
    const rankingsTable = document.getElementById('rankings-table-container');

    btnGrid.addEventListener('click', () => {
      btnGrid.classList.add('active');
      btnTable.classList.remove('active');
      rankingsGrid.classList.add('active');
      rankingsTable.style.display = 'none';
      applyFilters();
    });

    btnTable.addEventListener('click', () => {
      btnTable.classList.add('active');
      btnGrid.classList.remove('active');
      rankingsGrid.classList.remove('active');
      rankingsTable.style.display = 'block';
      applyFilters();
    });
  }

  function applyFilters() {
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    const position = document.getElementById('filter-position').value;
    const team = document.getElementById('filter-team').value;
    const sortVal = document.getElementById('filter-sort').value;

    filteredPlayers = EPL_PLAYERS.filter(player => {
      // 1. Search filter
      const matchesSearch = player.player_name.toLowerCase().includes(searchQuery);
      
      // 2. Position filter
      const matchesPosition = position === 'all' || player.position === position;
      
      // 3. Team filter
      const matchesTeam = team === 'all' || player.team_name === team;
      
      return matchesSearch && matchesPosition && matchesTeam;
    });

    // Sort players
    filteredPlayers.sort((a, b) => {
      let valA = a[sortVal] || 0;
      let valB = b[sortVal] || 0;

      // Special double sorting check: if equal, sort by rating/goals
      if (valA === valB) {
        return (b.rating || 0) - (a.rating || 0);
      }
      return valB - valA;
    });

    // Reset pagination offset
    currentOffset = 0;
    renderRankingsContent(false);
  }

  function renderRankingsContent(append = false) {
    const gridContainer = document.getElementById('rankings-grid');
    const tableBody = document.getElementById('rankings-table-body');
    const loadMoreBtn = document.getElementById('btn-load-more');
    const isGridView = gridContainer.classList.contains('active');

    if (!append) {
      gridContainer.innerHTML = '';
      tableBody.innerHTML = '';
    }

    const endOffset = currentOffset + itemsPerPage;
    const paginatedSlice = filteredPlayers.slice(currentOffset, endOffset);

    // Show/hide Load More button
    if (endOffset >= filteredPlayers.length) {
      loadMoreBtn.style.display = 'none';
    } else {
      loadMoreBtn.style.display = 'inline-flex';
    }

    if (filteredPlayers.length === 0) {
      const emptyMsg = `
        <div class="empty-state-message" style="grid-column: 1 / -1; padding: 60px 0;">
          <span class="material-symbols-outlined">search_off</span>
          <p>No players match the filter settings.</p>
        </div>
      `;
      if (isGridView) {
        gridContainer.innerHTML = emptyMsg;
      } else {
        tableBody.innerHTML = `<tr><td colspan="9" style="text-align:center;">No players found.</td></tr>`;
      }
      return;
    }

    paginatedSlice.forEach((player, index) => {
      const overallRank = currentOffset + index + 1;
      
      if (isGridView) {
        const card = createPlayerCardElement(player, overallRank);
        gridContainer.appendChild(card);
      } else {
        const row = createPlayerRowElement(player, overallRank);
        tableBody.appendChild(row);
      }
    });
  }

  function createPlayerCardElement(player, rank) {
    const card = document.createElement('div');
    card.className = 'player-card';
    card.addEventListener('click', () => showPlayerModal(player));

    const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
    
    // Primary metrics for display depending on position
    let stat1Label = 'Goals';
    let stat1Val = player.goals || 0;
    let stat2Label = 'Assists';
    let stat2Val = player.assists || 0;

    if (player.position === 'G') {
      stat1Label = 'Saves';
      stat1Val = player.saves || 0;
      stat2Label = 'Clean Sheets';
      stat2Val = player.cleanSheet || 0;
    } else if (player.position === 'D') {
      stat1Label = 'Clean Sheets';
      stat1Val = player.cleanSheet || 0;
      stat2Label = 'Tackles';
      stat2Val = player.tackles || 0;
    }

    card.innerHTML = `
      <div class="card-top">
        <span class="card-position-badge">${getPositionName(player.position)}</span>
        <span class="card-rating-badge">#${rank} • ${ratingVal}</span>
      </div>
      <div class="card-image-section">
        <img class="player-photo-img" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
        <img class="player-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="${player.team_name}">
      </div>
      <div class="card-info">
        <h3 class="card-name">${player.player_name}</h3>
        <p class="card-team-name">${player.team_name}</p>
      </div>
      <div class="card-stats">
        <div class="card-stat-box">
          <span class="card-stat-label">${stat1Label}</span>
          <span class="card-stat-val">${stat1Val}</span>
        </div>
        <div class="card-stat-box">
          <span class="card-stat-label">${stat2Label}</span>
          <span class="card-stat-val">${stat2Val}</span>
        </div>
      </div>
    `;
    return card;
  }

  function createPlayerRowElement(player, rank) {
    const row = document.createElement('tr');
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => showPlayerModal(player));

    const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
    const ageVal = player.age ? player.age : '-';

    row.innerHTML = `
      <td><strong>#${rank}</strong></td>
      <td>
        <div class="table-player-cell">
          <img class="table-player-photo" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
          <span>${player.player_name}</span>
        </div>
      </td>
      <td>
        <img class="table-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="">
        <span style="margin-left: 6px;">${player.team_short_name}</span>
      </td>
      <td><span class="card-position-badge">${player.position}</span></td>
      <td>${ageVal}</td>
      <td>${player.goals || 0}</td>
      <td>${player.assists || 0}</td>
      <td>${player.minutesPlayed || 0}</td>
      <td class="table-rating-cell">${ratingVal}</td>
    `;
    return row;
  }

  function getPositionName(pos) {
    switch (pos) {
      case 'G': return 'GK';
      case 'D': return 'DEF';
      case 'M': return 'MID';
      case 'F': return 'FWD';
      default: return pos;
    }
  }

  // ==========================================================================
  // VIEW 2: BEST XI (DYNAMIC 4-3-3 TACTICAL visualizer)
  // ==========================================================================
  function setupBestXI() {
    if (activeView !== 'best-xi') return;
    
    // Pick top players for 4-3-3 (minimum 1200 minutes played for Best XI eligibility to avoid low game-time anomalies):
    const minMinutes = 1200;
    
    // Goalkeepers (1)
    const goalkeepers = EPL_PLAYERS.filter(p => p.position === 'G' && (p.minutesPlayed || 0) >= minMinutes).sort((a,b) => b.rating - a.rating);
    const bestGK = goalkeepers[0];
 
    // Defenders (4) - LB, LCB, RCB, RB
    const defenders = EPL_PLAYERS.filter(p => p.position === 'D' && (p.minutesPlayed || 0) >= minMinutes).sort((a,b) => b.rating - a.rating);
    const bestLB = defenders[2];
    const bestLCB = defenders[0];
    const bestRCB = defenders[1];
    const bestRB = defenders[3];
 
    // Midfielders (3) - LCM, CM, RCM
    const midfielders = EPL_PLAYERS.filter(p => p.position === 'M' && (p.minutesPlayed || 0) >= minMinutes).sort((a,b) => b.rating - a.rating);
    const bestLCM = midfielders[1];
    const bestCM = midfielders[0];
    const bestRCM = midfielders[2];
 
    // Forwards (3) - LW, ST, RW
    const forwards = EPL_PLAYERS.filter(p => p.position === 'F' && (p.minutesPlayed || 0) >= minMinutes).sort((a,b) => b.rating - a.rating);
    const bestLW = forwards[1];
    const bestST = forwards[0];
    const bestRW = forwards[2];

    // Populate Nodes
    populatePitchNode('GK', bestGK);
    populatePitchNode('LB', bestLB);
    populatePitchNode('LCB', bestLCB);
    populatePitchNode('RCB', bestRCB);
    populatePitchNode('RB', bestRB);
    populatePitchNode('LCM', bestLCM);
    populatePitchNode('CM', bestCM);
    populatePitchNode('RCM', bestRCM);
    populatePitchNode('LW', bestLW);
    populatePitchNode('ST', bestST);
    populatePitchNode('RW', bestRW);

    // Calculate Best XI Statistics
    const allXI = [bestGK, bestLB, bestLCB, bestRCB, bestRB, bestLCM, bestCM, bestRCM, bestLW, bestST, bestRW];
    const avgRating = allXI.reduce((sum, p) => sum + (p ? p.rating : 0), 0) / 11;
    const totalGoals = allXI.reduce((sum, p) => sum + (p ? (p.goals || 0) : 0), 0);

    document.getElementById('best-xi-avg-rating').textContent = avgRating.toFixed(2);
    document.getElementById('best-xi-total-goals').textContent = totalGoals;
  }

  function populatePitchNode(nodeId, player) {
    const node = document.getElementById(`node-${nodeId}`);
    if (!node) return;

    if (!player) {
      node.innerHTML = `
        <div class="node-player-card">
          <div class="node-photo" style="background:#444;"></div>
          <span class="node-name">Empty</span>
        </div>
      `;
      return;
    }

    const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
    
    // Re-bind click handler
    // Remove old listeners
    const newNode = node.cloneNode(true);
    node.parentNode.replaceChild(newNode, node);
    
    newNode.innerHTML = `
      <span class="node-position-label">${nodeId}</span>
      <div class="node-player-card">
        <img class="node-photo" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
        <span class="node-name">${player.fpl_web_name}</span>
        <div class="node-meta">
          <img class="node-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="">
          <span class="node-rating">${ratingVal}</span>
        </div>
      </div>
    `;

    newNode.addEventListener('click', () => {
      showPlayerModal(player);
    });
  }

  // ==========================================================================
  // VIEW 3: PLAYER COMPARISON TOOL - Dynamic Autocomplete & Radars
  // ==========================================================================
  function setupComparisonTool() {
    const p1Search = document.getElementById('player-1-search');
    const p2Search = document.getElementById('player-2-search');
    const p1Dropdown = document.getElementById('player-1-dropdown');
    const p2Dropdown = document.getElementById('player-2-dropdown');

    // Player 1 input
    p1Search.addEventListener('input', () => {
      handleAutocomplete(p1Search.value, p1Dropdown, (selected) => {
        player1 = selected;
        p1Search.value = selected.player_name;
        p1Dropdown.style.display = 'none';
        renderComparisonDisplay();
      });
    });

    // Player 2 input
    p2Search.addEventListener('input', () => {
      handleAutocomplete(p2Search.value, p2Dropdown, (selected) => {
        player2 = selected;
        p2Search.value = selected.player_name;
        p2Dropdown.style.display = 'none';
        renderComparisonDisplay();
      });
    });

    // Close dropdowns on outside clicks
    document.addEventListener('click', (e) => {
      if (!p1Search.contains(e.target) && !p1Dropdown.contains(e.target)) {
        p1Dropdown.style.display = 'none';
      }
      if (!p2Search.contains(e.target) && !p2Dropdown.contains(e.target)) {
        p2Dropdown.style.display = 'none';
      }
    });
  }

  function handleAutocomplete(query, dropdownEl, onSelect) {
    const q = query.toLowerCase().trim();
    dropdownEl.innerHTML = '';
    
    if (q.length < 2) {
      dropdownEl.style.display = 'none';
      return;
    }

    // Filter players by query matching name or team
    const matches = EPL_PLAYERS.filter(p => 
      p.player_name.toLowerCase().includes(q) || 
      p.team_name.toLowerCase().includes(q)
    ).slice(0, 8); // Limit to top 8 suggestions

    if (matches.length === 0) {
      dropdownEl.style.display = 'none';
      return;
    }

    matches.forEach(player => {
      const item = document.createElement('div');
      item.className = 'search-result-item';
      item.innerHTML = `
        <div class="search-item-info">
          <img class="table-player-photo" style="width:28px; height:28px;" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;">
          <div>
            <div class="search-item-name">${player.player_name}</div>
            <div class="search-item-meta">${player.team_name} • ${player.position}</div>
          </div>
        </div>
        <span class="card-rating-badge" style="font-size:0.75rem;">${player.rating.toFixed(2)}</span>
      `;
      
      item.addEventListener('click', () => {
        onSelect(player);
      });
      dropdownEl.appendChild(item);
    });

    dropdownEl.style.display = 'block';
  }

  function renderComparisonDisplay() {
    renderCompareCard('1', player1);
    renderCompareCard('2', player2);

    if (player1 || player2) {
      document.getElementById('compare-details-panel').classList.remove('hidden');
      updateComparisonRadar();
      updateComparisonTable();
    } else {
      document.getElementById('compare-details-panel').classList.add('hidden');
    }
  }

  function renderCompareCard(cardNum, player) {
    const card = document.getElementById(`compare-card-${cardNum}`);
    if (!player) {
      card.className = 'compare-player-card card';
      card.innerHTML = `
        <div class="empty-state-message">
          <span class="material-symbols-outlined">person</span>
          <p>Select Player ${cardNum} to start comparison</p>
        </div>
      `;
      return;
    }

    card.className = 'compare-player-card card active-p';
    const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
    const ageVal = player.age ? player.age : 'N/A';

    // Show key metrics depending on position
    let statsHTML = '';
    if (player.position === 'G') {
      statsHTML = `
        <div class="compare-q-stat">
          <span class="compare-q-label">Saves</span>
          <span class="compare-q-val">${player.saves || 0}</span>
        </div>
        <div class="compare-q-stat">
          <span class="compare-q-label">Clean Sheets</span>
          <span class="compare-q-val">${player.cleanSheet || 0}</span>
        </div>
        <div class="compare-q-stat">
          <span class="compare-q-label">Rating</span>
          <span class="compare-q-val rating-val">${ratingVal}</span>
        </div>
      `;
    } else {
      statsHTML = `
        <div class="compare-q-stat">
          <span class="compare-q-label">Goals</span>
          <span class="compare-q-val">${player.goals || 0}</span>
        </div>
        <div class="compare-q-stat">
          <span class="compare-q-label">Assists</span>
          <span class="compare-q-val">${player.assists || 0}</span>
        </div>
        <div class="compare-q-stat">
          <span class="compare-q-label">Rating</span>
          <span class="compare-q-val rating-val">${ratingVal}</span>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="compare-profile">
        <div class="compare-photo-wrapper">
          <img class="compare-photo" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
          <img class="compare-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="">
        </div>
        <h3 class="compare-name">${player.player_name}</h3>
        <p class="compare-team">${player.team_name} • ${getPositionName(player.position)}</p>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-top:-12px; margin-bottom: 20px;">Age: <strong>${ageVal}</strong></p>
        <div class="compare-quick-stats">
          ${statsHTML}
        </div>
      </div>
    `;

    // Click on player card to open details modal
    card.querySelector('.compare-profile').addEventListener('click', (e) => {
      if (!e.target.closest('.compare-quick-stats')) {
        showPlayerModal(player);
      }
    });
  }

  // Define metric sets based on position
  const positionMetrics = {
    'G': [
      { key: 'saves', label: 'Saves' },
      { key: 'cleanSheet', label: 'Clean Sheets' },
      { key: 'goalsPrevented', label: 'Goals Prevented' },
      { key: 'savesCaught', label: 'Saves Caught' },
      { key: 'penaltySave', label: 'Penalties Saved' },
      { key: 'rating', label: 'Overall Rating' }
    ],
    'D': [
      { key: 'tacklesWon', label: 'Tackles Won' },
      { key: 'interceptions', label: 'Interceptions' },
      { key: 'clearances', label: 'Clearances' },
      { key: 'aerialDuelsWon', label: 'Aerial Duels Won' },
      { key: 'cleanSheet', label: 'Clean Sheets' },
      { key: 'rating', label: 'Overall Rating' }
    ],
    'M': [
      { key: 'keyPasses', label: 'Key Passes' },
      { key: 'accuratePassesPercentage', label: 'Pass Accuracy (%)' },
      { key: 'bigChancesCreated', label: 'Big Chances Created' },
      { key: 'ballRecovery', label: 'Ball Recoveries' },
      { key: 'assists', label: 'Assists' },
      { key: 'rating', label: 'Overall Rating' }
    ],
    'F': [
      { key: 'goals', label: 'Goals' },
      { key: 'expectedGoals', label: 'Expected Goals (xG)' },
      { key: 'assists', label: 'Assists' },
      { key: 'totalShots', label: 'Total Shots' },
      { key: 'successfulDribbles', label: 'Dribbles Completed' },
      { key: 'rating', label: 'Overall Rating' }
    ]
  };

  const generalMetrics = [
    { key: 'rating', label: 'Rating' },
    { key: 'goals', label: 'Goals' },
    { key: 'assists', label: 'Assists' },
    { key: 'appearances', label: 'Appearances' },
    { key: 'minutesPlayed', label: 'Minutes' },
    { key: 'touches', label: 'Touches' }
  ];

  function getActiveMetrics() {
    // If both players selected and have same position, use specialized metrics
    if (player1 && player2 && player1.position === player2.position) {
      return positionMetrics[player1.position] || generalMetrics;
    }
    // If only one selected, use their position metrics
    if (player1 && !player2) {
      return positionMetrics[player1.position] || generalMetrics;
    }
    if (player2 && !player1) {
      return positionMetrics[player2.position] || generalMetrics;
    }
    // Fallback to general
    return generalMetrics;
  }

  function updateComparisonRadar() {
    const ctx = document.getElementById('comparison-radar-chart').getContext('2d');
    
    if (comparisonChart) {
      comparisonChart.destroy();
    }

    const metrics = getActiveMetrics();
    const labels = metrics.map(m => m.label);

    const data1 = [];
    const data2 = [];

    // Extract metrics normalized for radar comparison
    metrics.forEach(m => {
      // Find maximum values in database to normalize stats for the radar bounds
      const maxVal = Math.max(...EPL_PLAYERS.map(p => p[m.key] || 0), 1);
      
      const val1 = player1 ? (player1[m.key] || 0) : 0;
      const val2 = player2 ? (player2[m.key] || 0) : 0;

      // Rating scales directly from 0-10, others scaled relative to the highest player in league
      if (m.key === 'rating') {
        data1.push(val1);
        data2.push(val2);
      } else if (m.key.includes('Percentage')) {
        data1.push(val1 / 10); // Scale down 0-100% to 0-10 for chart scale
        data2.push(val2 / 10);
      } else {
        data1.push((val1 / maxVal) * 10);
        data2.push((val2 / maxVal) * 10);
      }
    });

    const datasets = [];
    if (player1) {
      datasets.push({
        label: player1.player_name,
        data: data1,
        backgroundColor: 'rgba(0, 255, 135, 0.15)',
        borderColor: '#00ff87',
        borderWidth: 2,
        pointBackgroundColor: '#00ff87',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: '#00ff87'
      });
    }

    if (player2) {
      datasets.push({
        label: player2.player_name,
        data: data2,
        backgroundColor: 'rgba(255, 0, 127, 0.15)',
        borderColor: '#ff007f',
        borderWidth: 2,
        pointBackgroundColor: '#ff007f',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: '#ff007f'
      });
    }

    comparisonChart = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            grid: {
              color: 'rgba(255, 255, 255, 0.08)'
            },
            angleLines: {
              color: 'rgba(255, 255, 255, 0.08)'
            },
            pointLabels: {
              color: '#e4d8e6',
              font: {
                family: 'Outfit',
                size: 11,
                weight: '500'
              }
            },
            ticks: {
              display: false,
              maxTicksLimit: 5
            },
            min: 0,
            max: 10
          }
        },
        plugins: {
          legend: {
            display: true,
            labels: {
              color: '#ffffff',
              font: {
                family: 'Outfit',
                size: 12,
                weight: '600'
              }
            }
          },
          tooltip: {
            enabled: false // Custom metrics display is inside table below
          }
        }
      }
    });
  }

  function updateComparisonTable() {
    const tbody = document.getElementById('comparison-tbody');
    const headerP1 = document.getElementById('comp-header-p1');
    const headerP2 = document.getElementById('comp-header-p2');

    headerP1.textContent = player1 ? player1.player_name : 'No Selection';
    headerP2.textContent = player2 ? player2.player_name : 'No Selection';

    tbody.innerHTML = '';

    const metrics = getActiveMetrics();

    metrics.forEach(m => {
      const row = document.createElement('tr');

      const rawVal1 = player1 ? player1[m.key] : null;
      const rawVal2 = player2 ? player2[m.key] : null;

      let val1Display = '-';
      let val2Display = '-';

      if (rawVal1 !== null && rawVal1 !== undefined) {
        val1Display = typeof rawVal1 === 'number' && m.key === 'rating' ? rawVal1.toFixed(2) : rawVal1;
        if (m.key.includes('Percentage')) val1Display = `${Number(rawVal1).toFixed(1)}%`;
      }

      if (rawVal2 !== null && rawVal2 !== undefined) {
        val2Display = typeof rawVal2 === 'number' && m.key === 'rating' ? rawVal2.toFixed(2) : rawVal2;
        if (m.key.includes('Percentage')) val2Display = `${Number(rawVal2).toFixed(1)}%`;
      }

      // Highlight winner logic
      let winnerClass1 = '';
      let winnerClass2 = '';
      
      if (rawVal1 !== null && rawVal2 !== null) {
        if (rawVal1 > rawVal2) {
          winnerClass1 = 'winner';
        } else if (rawVal2 > rawVal1) {
          winnerClass2 = 'winner';
        }
      }

      row.innerHTML = `
        <td class="${winnerClass1}">${val1Display}</td>
        <td>${m.label}</td>
        <td class="${winnerClass2}">${val2Display}</td>
      `;
      tbody.appendChild(row);
    });
  }

  // ==========================================================================
  // VIEW 4: PRODIGIES / FUTURE STARS - Wonderkid Filter Room
  // ==========================================================================
  function applyProdigyFilters() {
    const position = document.getElementById('prodigy-position').value;
    const sortVal = document.getElementById('prodigy-sort').value;
    const container = document.getElementById('prodigies-grid');
    
    // Listeners for adjustments
    document.getElementById('prodigy-position').onchange = applyProdigyFilters;
    document.getElementById('prodigy-sort').onchange = applyProdigyFilters;

    container.innerHTML = '';

    // Filter by age <= 22
    let prodigies = EPL_PLAYERS.filter(p => p.age !== null && p.age <= 22);

    // Filter position
    if (position !== 'all') {
      prodigies = prodigies.filter(p => p.position === position);
    }

    // Sort prodigies
    prodigies.sort((a, b) => {
      let valA = a[sortVal] || 0;
      let valB = b[sortVal] || 0;
      if (valA === valB) {
        return (b.rating || 0) - (a.rating || 0);
      }
      return valB - valA;
    });

    if (prodigies.length === 0) {
      container.innerHTML = `
        <div class="empty-state-message" style="grid-column: 1 / -1; padding: 60px 0;">
          <span class="material-symbols-outlined">workspace_premium</span>
          <p>No wonderkids found matching the filters.</p>
        </div>
      `;
      return;
    }

    prodigies.forEach((player) => {
      const card = document.createElement('div');
      card.className = 'player-card';
      card.addEventListener('click', () => showPlayerModal(player));

      const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
      
      let stat1Label = 'Goals';
      let stat1Val = player.goals || 0;
      let stat2Label = 'Assists';
      let stat2Val = player.assists || 0;

      if (player.position === 'G') {
        stat1Label = 'Saves';
        stat1Val = player.saves || 0;
        stat2Label = 'Clean Sheets';
        stat2Val = player.cleanSheet || 0;
      } else if (player.position === 'D') {
        stat1Label = 'Clean Sheets';
        stat1Val = player.cleanSheet || 0;
        stat2Label = 'Tackles';
        stat2Val = player.tackles || 0;
      }

      card.innerHTML = `
        <div class="card-top">
          <span class="card-position-badge">${getPositionName(player.position)}</span>
          <span class="card-rating-badge">${ratingVal}</span>
        </div>
        <span class="wonderkid-tag">Wonderkid • ${player.age}</span>
        <div class="card-image-section" style="margin-top: 24px;">
          <img class="player-photo-img" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
          <img class="player-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="${player.team_name}">
        </div>
        <div class="card-info">
          <h3 class="card-name">${player.player_name}</h3>
          <p class="card-team-name">${player.team_name}</p>
        </div>
        <div class="card-stats">
          <div class="card-stat-box">
            <span class="card-stat-label">${stat1Label}</span>
            <span class="card-stat-val">${stat1Val}</span>
          </div>
          <div class="card-stat-box">
            <span class="card-stat-label">${stat2Label}</span>
            <span class="card-stat-val">${stat2Val}</span>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  }

  // ==========================================================================
  // Detailed Player Card Modal Logic
  // ==========================================================================
  function setupModal() {
    const modal = document.getElementById('player-modal');
    const closeBtn = document.getElementById('btn-close-modal');

    closeBtn.addEventListener('click', () => {
      modal.classList.remove('active');
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
      }
    });
  }

  function showPlayerModal(player) {
    const modal = document.getElementById('player-modal');
    const content = document.getElementById('player-modal-content');
    
    const ratingVal = player.rating ? player.rating.toFixed(2) : '-';
    const ageVal = player.age ? player.age : 'N/A';
    const birthVal = player.birth_date ? player.birth_date : 'N/A';

    // Build categories of stats depending on position
    let detailedStatsHTML = '';

    if (player.position === 'G') {
      // Goalkeeper Stats Group
      detailedStatsHTML = `
        <div class="modal-stat-group">
          <h4>Goalkeeping</h4>
          <div class="modal-stat-row"><span>Saves</span><span>${player.saves || 0}</span></div>
          <div class="modal-stat-row"><span>Clean Sheets</span><span>${player.cleanSheet || 0}</span></div>
          <div class="modal-stat-row"><span>Goals Prevented</span><span>${player.goalsPrevented !== null ? player.goalsPrevented.toFixed(2) : '-'}</span></div>
          <div class="modal-stat-row"><span>Punches</span><span>${player.punches || 0}</span></div>
          <div class="modal-stat-row"><span>High Claims</span><span>${player.highClaims || 0}</span></div>
          <div class="modal-stat-row"><span>Saves Caught</span><span>${player.savesCaught || 0}</span></div>
          <div class="modal-stat-row"><span>Saves Parried</span><span>${player.savesParried || 0}</span></div>
          <div class="modal-stat-row"><span>Penalties Faced</span><span>${player.penaltyFaced || 0}</span></div>
          <div class="modal-stat-row"><span>Penalties Saved</span><span>${player.penaltySave || 0}</span></div>
        </div>
        <div class="modal-stat-group">
          <h4>Passing & Playmaking</h4>
          <div class="modal-stat-row"><span>Total Passes</span><span>${player.totalPasses || 0}</span></div>
          <div class="modal-stat-row"><span>Pass Accuracy</span><span>${player.accuratePassesPercentage !== null ? player.accuratePassesPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Long Balls Accuracy</span><span>${player.accurateLongBallsPercentage !== null ? player.accurateLongBallsPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Goal Kicks</span><span>${player.goalKicks || 0}</span></div>
          <div class="modal-stat-row"><span>Possession Lost</span><span>${player.possessionLost || 0}</span></div>
        </div>
        <div class="modal-stat-group">
          <h4>Discipline & Matches</h4>
          <div class="modal-stat-row"><span>Appearances</span><span>${player.appearances || 0}</span></div>
          <div class="modal-stat-row"><span>Starts</span><span>${player.matchesStarted || 0}</span></div>
          <div class="modal-stat-row"><span>Minutes Played</span><span>${player.minutesPlayed || 0}</span></div>
          <div class="modal-stat-row"><span>Yellow Cards</span><span>${player.yellowCards || 0}</span></div>
          <div class="modal-stat-row"><span>Red Cards</span><span>${player.redCards || 0}</span></div>
          <div class="modal-stat-row"><span>Fouls conceded</span><span>${player.fouls || 0}</span></div>
        </div>
      `;
    } else {
      // Outfield stats layout (Defending, Passing, Attacking)
      detailedStatsHTML = `
        <div class="modal-stat-group">
          <h4>Attacking & Shooting</h4>
          <div class="modal-stat-row"><span>Goals</span><span>${player.goals || 0}</span></div>
          <div class="modal-stat-row"><span>Assists</span><span>${player.assists || 0}</span></div>
          <div class="modal-stat-row"><span>Expected Goals (xG)</span><span>${player.expectedGoals !== null ? player.expectedGoals.toFixed(2) : '-'}</span></div>
          <div class="modal-stat-row"><span>Expected Assists (xA)</span><span>${player.expectedAssists !== null ? player.expectedAssists.toFixed(2) : '-'}</span></div>
          <div class="modal-stat-row"><span>Total Shots</span><span>${player.totalShots || 0}</span></div>
          <div class="modal-stat-row"><span>Shots on Target</span><span>${player.shotsOnTarget || 0}</span></div>
          <div class="modal-stat-row"><span>Shot Accuracy</span><span>${player.shotsOffTarget !== null && player.totalShots ? ((player.shotsOnTarget / player.totalShots) * 100).toFixed(1) : '0.0'}%</span></div>
          <div class="modal-stat-row"><span>Big Chances Missed</span><span>${player.bigChancesMissed || 0}</span></div>
          <div class="modal-stat-row"><span>Penalty Goals</span><span>${player.penaltyGoals || 0}</span></div>
        </div>
        
        <div class="modal-stat-group">
          <h4>Passing & Possession</h4>
          <div class="modal-stat-row"><span>Pass Accuracy</span><span>${player.accuratePassesPercentage !== null ? player.accuratePassesPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Key Passes</span><span>${player.keyPasses || 0}</span></div>
          <div class="modal-stat-row"><span>Big Chances Created</span><span>${player.bigChancesCreated || 0}</span></div>
          <div class="modal-stat-row"><span>Touches</span><span>${player.touches || 0}</span></div>
          <div class="modal-stat-row"><span>Successful Dribbles</span><span>${player.successfulDribbles || 0}</span></div>
          <div class="modal-stat-row"><span>Dribble Success</span><span>${player.successfulDribblesPercentage !== null ? player.successfulDribblesPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Crosses Accuracy</span><span>${player.accurateCrossesPercentage !== null ? player.accurateCrossesPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Long Balls Accuracy</span><span>${player.accurateLongBallsPercentage !== null ? player.accurateLongBallsPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Possession Lost</span><span>${player.possessionLost || 0}</span></div>
        </div>

        <div class="modal-stat-group">
          <h4>Defending & Duels</h4>
          <div class="modal-stat-row"><span>Tackles</span><span>${player.tackles || 0}</span></div>
          <div class="modal-stat-row"><span>Tackles Won</span><span>${player.tacklesWon || 0}</span></div>
          <div class="modal-stat-row"><span>Tackle Win Rate</span><span>${player.tacklesWonPercentage !== null ? player.tacklesWonPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Interceptions</span><span>${player.interceptions || 0}</span></div>
          <div class="modal-stat-row"><span>Clearances</span><span>${player.clearances || 0}</span></div>
          <div class="modal-stat-row"><span>Blocked Shots</span><span>${player.blockedShots || 0}</span></div>
          <div class="modal-stat-row"><span>Ball Recoveries</span><span>${player.ballRecovery || 0}</span></div>
          <div class="modal-stat-row"><span>Aerial Duels Won</span><span>${player.aerialDuelsWon || 0}</span></div>
          <div class="modal-stat-row"><span>Aerial Success Rate</span><span>${player.aerialDuelsWonPercentage !== null ? player.aerialDuelsWonPercentage.toFixed(1) : '-'}%</span></div>
          <div class="modal-stat-row"><span>Total Duels Won</span><span>${player.totalDuelsWonPercentage !== null ? player.totalDuelsWonPercentage.toFixed(1) : '-'}%</span></div>
        </div>
      `;
    }

    content.innerHTML = `
      <div class="modal-profile-header">
        <img class="modal-photo" src="${player.photo_url}" onerror="this.onerror=null; this.src=SILHOUETTE_SVG;" alt="${player.player_name}">
        <div class="modal-title-area">
          <h2>${player.player_name}</h2>
          <div style="display:flex; align-items:center; gap:8px;">
            <img class="modal-club-badge" src="${player.team_badge_url}" onerror="this.style.display='none'" alt="">
            <strong style="color:var(--text-light); font-size:1.05rem;">${player.team_name}</strong>
          </div>
          <div class="modal-meta-row">
            <span class="modal-meta-item">Position: <strong>${getPositionName(player.position)}</strong></span>
            <span class="modal-meta-item">Age: <strong>${ageVal}</strong></span>
            <span class="modal-meta-item">Birthdate: <strong>${birthVal}</strong></span>
          </div>
          <div class="modal-meta-row" style="margin-top:12px;">
            <span class="card-rating-badge" style="font-size:1rem; padding: 6px 12px;">Rating: ${ratingVal}</span>
            <span class="card-position-badge" style="font-size:0.85rem; padding: 6px 12px; display:inline-flex; align-items:center; gap:6px;">
              <span class="material-symbols-outlined" style="font-size:16px; color:var(--pl-yellow);">star</span>
              TOTW: ${player.totwAppearances || 0}
            </span>
          </div>
        </div>
      </div>
      
      <!-- Detailed stats section -->
      <div style="border-bottom:1px solid var(--border-light); padding-bottom:12px; margin-bottom:16px;">
        <h3 style="font-size:1.2rem; font-weight:700;">Season Statistics</h3>
      </div>
      <div class="modal-stats-grid">
        ${detailedStatsHTML}
      </div>

      <!-- Add Comparison shortcut button inside Modal -->
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border-light); display:flex; gap:12px; justify-content: flex-end;">
        <button class="pl-btn-primary" id="btn-modal-compare-1" style="padding: 8px 16px; font-size:0.85rem;">
          <span class="material-symbols-outlined" style="font-size:18px;">compare_arrows</span> Set as Compare Player 1
        </button>
        <button class="pl-btn-primary" id="btn-modal-compare-2" style="padding: 8px 16px; font-size:0.85rem; background: transparent; border-color: var(--pl-hot-pink); color: var(--pl-hot-pink);">
          <span class="material-symbols-outlined" style="font-size:18px;">compare_arrows</span> Set as Compare Player 2
        </button>
      </div>
    `;

    // Comparison shortcuts in modal
    document.getElementById('btn-modal-compare-1').addEventListener('click', () => {
      player1 = player;
      document.getElementById('player-1-search').value = player.player_name;
      modal.classList.remove('active');
      window.location.hash = 'comparison';
      // Navigate to comparison tab
      const menuItems = document.querySelectorAll('.menu-item');
      menuItems.forEach(item => {
        if (item.getAttribute('data-view') === 'comparison') {
          item.click();
        }
      });
    });

    document.getElementById('btn-modal-compare-2').addEventListener('click', () => {
      player2 = player;
      document.getElementById('player-2-search').value = player.player_name;
      modal.classList.remove('active');
      window.location.hash = 'comparison';
      // Navigate to comparison tab
      const menuItems = document.querySelectorAll('.menu-item');
      menuItems.forEach(item => {
        if (item.getAttribute('data-view') === 'comparison') {
          item.click();
        }
      });
    });

    // Show modal
    modal.classList.add('active');
  }

});
