// Hunter Dashboard Client

let allProspects = [];
let currentFilters = { status: 'all', tier: 'all' };
let selectedProspects = new Set();
let refreshInterval;

// ===== TAB SWITCHING =====
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const tabName = tab.dataset.tab;
    
    // Update tabs
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    
    // Update content
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(`${tabName}-tab`).classList.add('active');
  });
});

// ===== SETTINGS TABS =====
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.settings-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const panelName = tab.dataset.settingsTab;
      
      // Update tabs
      document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Update panels
      document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
      document.getElementById(`${panelName}-panel`).classList.add('active');
    });
  });

  // Update total score when scoring inputs change
  const scoreInputs = document.querySelectorAll('[id^="score-"]');
  scoreInputs.forEach(input => {
    input.addEventListener('input', updateTotalScore);
  });

  // Load settings on startup
  loadSettings();
});

function updateTotalScore() {
  const total = 
    parseInt(document.getElementById('score-revenue').value || 0) +
    parseInt(document.getElementById('score-commercial').value || 0) +
    parseInt(document.getElementById('score-fleet').value || 0) +
    parseInt(document.getElementById('score-succession').value || 0) +
    parseInt(document.getElementById('score-market').value || 0) +
    parseInt(document.getElementById('score-sophistication').value || 0) +
    parseInt(document.getElementById('score-offmarket').value || 0);
  
  document.getElementById('total-score').textContent = total;
  
  if (total !== 100) {
    document.getElementById('total-score').style.color = '#f87171';
  } else {
    document.getElementById('total-score').style.color = '#4ade80';
  }
}

// ===== MODAL CONTROLS =====
function showModal(modalName) {
  document.getElementById(`${modalName}-modal`).classList.add('active');
}

function closeModal(modalName) {
  document.getElementById(`${modalName}-modal`).classList.remove('active');
}

// Close modal on background click
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('active');
    }
  });
});

// ===== SETTINGS =====
async function loadSettings() {
  try {
    const res = await fetch('/api/settings');
    const settings = await res.json();
    
    // Buy-Box
    document.getElementById('min-employees').value = settings.buyBox.minEmployees;
    document.getElementById('min-commercial-mix').value = settings.buyBox.minCommercialMix;
    document.getElementById('reject-keywords').value = settings.buyBox.rejectKeywords.join(', ');
    
    // Scoring
    document.getElementById('score-revenue').value = settings.scoring.revenue;
    document.getElementById('score-commercial').value = settings.scoring.commercial;
    document.getElementById('score-fleet').value = settings.scoring.fleet;
    document.getElementById('score-succession').value = settings.scoring.succession;
    document.getElementById('score-market').value = settings.scoring.market;
    document.getElementById('score-sophistication').value = settings.scoring.sophistication;
    document.getElementById('score-offmarket').value = settings.scoring.offmarket;
    document.getElementById('tier-a-threshold').value = settings.scoring.tierAThreshold;
    document.getElementById('tier-b-threshold').value = settings.scoring.tierBThreshold;
    
    // Email
    document.getElementById('email-sender-name').value = settings.email.senderName;
    document.getElementById('email-subject').value = settings.email.subject;
    document.getElementById('email-body').value = settings.email.body;
    
    // Advanced
    document.getElementById('days-per-state').value = settings.stateCycle.daysPerState;
    document.getElementById('state-rotation').value = settings.stateCycle.states.join(',');
    document.getElementById('tier-a-goal').value = settings.targets.tierAGoal;
    document.getElementById('hot-leads-goal').value = settings.targets.hotLeadsGoal;
    document.getElementById('slack-webhook').value = settings.slack.webhookUrl || '';
    
    updateTotalScore();
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
}

async function saveSettings() {
  const settings = {
    buyBox: {
      minEmployees: parseInt(document.getElementById('min-employees').value),
      minCommercialMix: parseInt(document.getElementById('min-commercial-mix').value),
      rejectKeywords: document.getElementById('reject-keywords').value.split(',').map(k => k.trim())
    },
    scoring: {
      revenue: parseInt(document.getElementById('score-revenue').value),
      commercial: parseInt(document.getElementById('score-commercial').value),
      fleet: parseInt(document.getElementById('score-fleet').value),
      succession: parseInt(document.getElementById('score-succession').value),
      market: parseInt(document.getElementById('score-market').value),
      sophistication: parseInt(document.getElementById('score-sophistication').value),
      offmarket: parseInt(document.getElementById('score-offmarket').value),
      tierAThreshold: parseInt(document.getElementById('tier-a-threshold').value),
      tierBThreshold: parseInt(document.getElementById('tier-b-threshold').value)
    },
    email: {
      senderName: document.getElementById('email-sender-name').value,
      subject: document.getElementById('email-subject').value,
      body: document.getElementById('email-body').value
    },
    stateCycle: {
      daysPerState: parseInt(document.getElementById('days-per-state').value),
      states: document.getElementById('state-rotation').value.split(',').map(s => s.trim())
    },
    targets: {
      tierAGoal: parseInt(document.getElementById('tier-a-goal').value),
      hotLeadsGoal: parseInt(document.getElementById('hot-leads-goal').value)
    },
    slack: {
      webhookUrl: document.getElementById('slack-webhook').value
    }
  };
  
  try {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    
    alert('✅ Settings saved successfully!');
    closeModal('settings');
    
    // Refresh data to reflect new settings
    fetchProspects();
  } catch (err) {
    alert('❌ Failed to save settings: ' + err.message);
  }
}

function previewEmail() {
  const template = document.getElementById('email-body').value;
  const senderName = document.getElementById('email-sender-name').value;
  
  const preview = template
    .replace(/{firstName}/g, 'John')
    .replace(/{company}/g, 'ABC Mechanical Services')
    .replace(/{owner}/g, 'John Smith')
    .replace(/{region}/g, 'California')
    .replace(/{senderName}/g, senderName);
  
  alert('Email Preview:\n\n' + preview);
}

// ===== DATA FETCHING =====
async function fetchStats() {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();
    updateDashboard(data);
  } catch (err) {
    console.error('Failed to fetch stats:', err);
  }
}

async function fetchProspects() {
  try {
    const res = await fetch('/api/prospects');
    const prospects = await res.json();
    allProspects = prospects;
    renderProspectsTable();
  } catch (err) {
    console.error('Failed to fetch prospects:', err);
  }
}

async function fetchActivity() {
  try {
    const res = await fetch('/api/activity');
    const activities = await res.json();
    updateActivityLog(activities);
  } catch (err) {
    console.error('Failed to fetch activity:', err);
  }
}

function updateDashboard(data) {
  // Scout Stats
  const scoutQueue = document.getElementById('scout-queue');
  if (scoutQueue) scoutQueue.textContent = data.pipeline.raw;
  
  const scoutToday = document.getElementById('scout-today');
  if (scoutToday) scoutToday.textContent = data.analytics?.monthImported || 0;
  
  // Qualifier Stats
  const qualifierQueue = document.getElementById('qualifier-queue');
  if (qualifierQueue) qualifierQueue.textContent = data.pipeline.qualified;
  
  const qualifierTierA = document.getElementById('qualifier-tierA');
  if (qualifierTierA) qualifierTierA.textContent = data.pipeline.tierA;
  
  const qualifierTierB = document.getElementById('qualifier-tierB');
  if (qualifierTierB) qualifierTierB.textContent = data.pipeline.tierB;
  
  // Reaper Stats
  const reaperReady = document.getElementById('reaper-ready');
  if (reaperReady) reaperReady.textContent = data.pipeline.enriched || 0;
  
  const reaperActive = document.getElementById('reaper-active');
  if (reaperActive) reaperActive.textContent = data.analytics?.monthContacted || 0;
  
  const reaperHot = document.getElementById('reaper-hot');
  if (reaperHot) reaperHot.textContent = data.pipeline.engaged;
  
  // Manager Stats (legacy IDs)
  const totalProspects = document.getElementById('total-prospects');
  if (totalProspects) totalProspects.textContent = data.pipeline.raw;
  
  const tierACount = document.getElementById('tierA-count');
  if (tierACount) tierACount.textContent = data.pipeline.tierA;
  
  const tierBCount = document.getElementById('tierB-count');
  if (tierBCount) tierBCount.textContent = data.pipeline.tierB;
  
  const engagedCount = document.getElementById('engaged-count');
  if (engagedCount) engagedCount.textContent = data.pipeline.engaged;
  
  // State Cycle
  const currentState = document.getElementById('current-state');
  if (currentState) currentState.textContent = data.stateCycle.current;
  
  const stateDay = document.getElementById('state-day');
  if (stateDay) stateDay.textContent = data.stateCycle.day;
  
  const stateTotal = document.getElementById('state-total');
  if (stateTotal) stateTotal.textContent = data.stateCycle.total;
  
  const nextState = document.getElementById('next-state');
  if (nextState) nextState.textContent = data.stateCycle.next;
  
  const progressBar = document.getElementById('state-progress-bar');
  if (progressBar) {
    const progress = (data.stateCycle.day / data.stateCycle.total) * 100;
    progressBar.style.width = `${progress}%`;
  }
  
  // Analytics (legacy)
  const monthImported = document.getElementById('month-imported');
  if (monthImported) monthImported.textContent = data.analytics?.monthImported || 0;
  
  const monthTierA = document.getElementById('month-tierA');
  if (monthTierA) monthTierA.textContent = data.pipeline.tierA;
  
  const monthContacted = document.getElementById('month-contacted');
  if (monthContacted) monthContacted.textContent = data.analytics?.monthContacted || 0;
  
  const monthEngaged = document.getElementById('month-engaged');
  if (monthEngaged) monthEngaged.textContent = data.pipeline.engaged;
  
  // Manager Agent Status Cards
  const scoutMetric = document.getElementById('scout-metric');
  if (scoutMetric) scoutMetric.textContent = data.pipeline.raw;
  
  const qualifierMetric = document.getElementById('qualifier-metric');
  if (qualifierMetric) qualifierMetric.textContent = data.pipeline.qualified;
  
  const reaperMetric = document.getElementById('reaper-metric');
  if (reaperMetric) reaperMetric.textContent = data.pipeline.enriched || 0;
  
  const hotMetric = document.getElementById('hot-metric');
  if (hotMetric) hotMetric.textContent = data.pipeline.engaged;
  
  // Manager Goals
  const managerTierA = document.getElementById('manager-tierA');
  if (managerTierA) managerTierA.textContent = data.pipeline.tierA;
  
  const managerHot = document.getElementById('manager-hot');
  if (managerHot) managerHot.textContent = data.pipeline.engaged;
  
  const managerConversion = document.getElementById('manager-conversion');
  if (managerConversion) {
    const rate = data.pipeline.qualified > 0 
      ? Math.round((data.pipeline.engaged / data.pipeline.qualified) * 100) 
      : 0;
    managerConversion.textContent = `${rate}%`;
  }
  
  // Manager State Cycle
  const managerState = document.getElementById('manager-state');
  if (managerState) managerState.textContent = data.stateCycle.current;
  
  const managerDay = document.getElementById('manager-day');
  if (managerDay) managerDay.textContent = data.stateCycle.day;
  
  const managerTotal = document.getElementById('manager-total');
  if (managerTotal) managerTotal.textContent = data.stateCycle.total;
  
  const managerNext = document.getElementById('manager-next');
  if (managerNext) managerNext.textContent = data.stateCycle.next;
  
  const managerProgress = document.getElementById('manager-progress');
  if (managerProgress) {
    const progress = (data.stateCycle.day / data.stateCycle.total) * 100;
    managerProgress.style.width = `${progress}%`;
  }
}

function renderProspectsTable() {
  // Render to all agent tables
  renderScoutTable();
  renderQualifierTable();
  renderReaperReadyTable();
  renderReaperTable();
}

function renderScoutTable() {
  const tbody = document.getElementById('scout-tbody');
  if (!tbody) return;
  
  const scoutLeads = allProspects.filter(p => p.stage === 'scout');
  
  if (scoutLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="6">No leads in queue. Import Apollo CSV to start.</td></tr>';
    return;
  }
  
  tbody.innerHTML = scoutLeads.map(p => `
    <tr>
      <td><strong>${p.company}</strong></td>
      <td>${p.owner || 'Unknown'}</td>
      <td>${p.location || 'Unknown'}</td>
      <td>${p.employees || '-'}</td>
      <td>${p.contact?.email || p.contact?.phone || 'N/A'}</td>
      <td><span class="status-badge ${(p.status || '').toLowerCase().replace(/_/g, '-')}">${(p.status || 'pending').replace(/_/g, ' ')}</span></td>
    </tr>
  `).join('');
}

function renderQualifierTable() {
  const tbody = document.getElementById('qualifier-tbody');
  if (!tbody) return;
  
  const qualifiedLeads = allProspects.filter(p => p.stage === 'qualified');
  
  if (qualifiedLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="8">No qualified leads yet. Run Qualifier Agent.</td></tr>';
    return;
  }
  
  tbody.innerHTML = qualifiedLeads.map((p, idx) => `
    <tr>
      <td><span class="score-badge ${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.score}</span></td>
      <td><span class="tier-badge ${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.tier}</span></td>
      <td><strong>${p.company}</strong></td>
      <td>${p.owner || 'Unknown'}</td>
      <td>${p.location || 'Unknown'}</td>
      <td>$${p.revenue || '?'}M</td>
      <td>${renderContactsSummary(p)}</td>
      <td>
        <button class="breakdown-btn" onclick="showScoreBreakdown(${idx})">See Breakdown</button>
      </td>
    </tr>
    <tr id="breakdown-${idx}" class="breakdown-row" style="display: none;">
      <td colspan="8" class="breakdown-details">
        ${renderScoreBreakdown(p)}
        ${renderContactsDetail(p)}
      </td>
    </tr>
  `).join('');
}

function renderScoreBreakdown(prospect) {
  const sb = prospect.scoreBreakdown || {};
  
  // Helper to determine if score is good/warning/bad
  const getIcon = (actual, max) => {
    const ratio = actual / max;
    if (ratio >= 0.8) return '✅';
    if (ratio >= 0.5) return '⚠️';
    return '❌';
  };
  
  const scoring = {
    revenueProxy: { max: 25, label: 'Revenue Proxy', detail: getRevenueEstimateDetail(prospect) },
    commercialMix: { max: 20, label: 'Commercial Mix', detail: getCommercialKeywords(prospect) },
    fleetQuality: { max: 15, label: 'Fleet Quality', detail: sb.fleetQuality === 15 ? 'Visually confirmed' : 'Cannot verify' },
    successionRisk: { max: 15, label: 'Succession Risk', detail: prospect.founded ? `Founded ${prospect.founded} (${new Date().getFullYear() - prospect.founded} years old)` : 'Unknown age' },
    marketDensity: { max: 10, label: 'Market Density', detail: getMarketDetail(prospect) },
    projectSophistication: { max: 10, label: 'Project Sophistication', detail: getSophisticationDetail(prospect) },
    offMarketProbability: { max: 5, label: 'Off-Market Probability', detail: getOffMarketDetail(prospect) }
  };
  
  let html = `<div class="score-breakdown-grid">`;
  
  for (const [key, config] of Object.entries(scoring)) {
    const actual = sb[key] || 0;
    const icon = getIcon(actual, config.max);
    
    html += `
      <div class="breakdown-item">
        <span class="breakdown-icon">${icon}</span>
        <strong>${config.label}:</strong> ${actual}/${config.max}
        <div class="breakdown-detail">${config.detail}</div>
      </div>
    `;
  }
  
  html += `</div>`;
  return html;
}

function getCommercialKeywords(prospect) {
  const keywords = (prospect.keywords || '').toLowerCase();
  const commercial = ['healthcare', 'government', 'educational', 'hospital', 'government', 'commercial', 'industrial'];
  const found = commercial.filter(k => keywords.includes(k));
  return found.length > 0 ? found.join(', ') : 'General commercial';
}

function getRevenueEstimateDetail(prospect) {
  const employees = prospect.employees || 0;
  if (employees === 0) return 'No employee data';
  const revenue = prospect.revenue || 0;
  return `${employees} employees × $275k avg = $${revenue}M est.`;
}

function renderContactsSummary(prospect) {
  if (!prospect.contacts || prospect.contacts.length === 0) {
    return '<span style="color: #888;">No contacts</span>';
  }
  
  const withEmail = prospect.contacts.filter(c => c.email).length;
  return `<span style="color: #4ade80;">${withEmail}/${prospect.contacts.length} contacts</span>`;
}

function renderContactsDetail(prospect) {
  if (!prospect.contacts || prospect.contacts.length === 0) {
    return '<div class="contacts-section"><strong>Contacts:</strong> None enriched yet. Run Reaper Agent.</div>';
  }
  
  let html = '<div class="contacts-section"><strong>👥 Contacts:</strong>';
  
  prospect.contacts.forEach(contact => {
    html += `
      <div class="contact-card">
        <div class="contact-name">${contact.name}</div>
        <div class="contact-title">${contact.title}</div>
        ${contact.email ? `<div class="contact-email">📧 ${contact.email}</div>` : '<div class="contact-email" style="color: #888;">No email</div>'}
        ${contact.linkedin ? `<div class="contact-linkedin"><a href="${contact.linkedin}" target="_blank">🔗 LinkedIn</a></div>` : ''}
      </div>
    `;
  });
  
  html += '</div>';
  return html;
}

function getMarketDetail(prospect) {
  const topMetros = ['San Diego', 'San Francisco', 'Los Angeles', 'New York', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'Dallas', 'San Jose'];
  const location = prospect.location || '';
  const isTopMetro = topMetros.some(metro => location.includes(metro));
  return isTopMetro ? `${location} (top metro)` : `${location} (secondary market)`;
}

function getSophisticationDetail(prospect) {
  const keywords = (prospect.keywords || '').toLowerCase();
  const signals = [];
  if (keywords.includes('union')) signals.push('union');
  if (keywords.includes('licensed')) signals.push('licensed');
  if (keywords.includes('government')) signals.push('government projects');
  if (keywords.includes('bonded')) signals.push('bonded');
  return signals.length > 0 ? signals.join(', ') : 'Standard operations';
}

function getOffMarketDetail(prospect) {
  const hasWebsite = !!prospect.website;
  const hasLinkedIn = !!prospect.linkedin;
  const age = prospect.founded ? new Date().getFullYear() - prospect.founded : 0;
  
  if (!hasWebsite && age > 20) return 'Low tech presence, older company';
  if (age > 30) return 'Older company, potential succession';
  return 'Active online presence';
}

function showScoreBreakdown(idx) {
  const row = document.getElementById(`breakdown-${idx}`);
  if (!row) return;
  
  // Toggle display
  if (row.style.display === 'none') {
    // Hide all other breakdowns first
    document.querySelectorAll('.breakdown-row').forEach(r => r.style.display = 'none');
    row.style.display = 'table-row';
  } else {
    row.style.display = 'none';
  }
}

function renderReaperReadyTable() {
  const tbody = document.getElementById('reaper-ready-tbody');
  if (!tbody) return;
  
  // Show enriched qualified leads (those with contacts)
  const enrichedLeads = allProspects.filter(p => 
    p.stage === 'qualified' && p.contacts && p.contacts.length > 0
  );
  
  if (enrichedLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="7">No enriched leads yet. Run Reaper Agent enrichment.</td></tr>';
    return;
  }
  
  tbody.innerHTML = enrichedLeads.map((p, idx) => `
    <tr>
      <td><span class="score-badge ${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.score}</span></td>
      <td><span class="tier-badge ${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.tier}</span></td>
      <td><strong>${p.company}</strong></td>
      <td>${p.location || 'Unknown'}</td>
      <td>$${p.revenue || '?'}M</td>
      <td>${renderContactsSummary(p)}</td>
      <td>
        <button class="breakdown-btn" onclick="showReaperBreakdown(${idx})">View Contacts</button>
      </td>
    </tr>
    <tr id="reaper-breakdown-${idx}" class="breakdown-row" style="display: none;">
      <td colspan="7" class="breakdown-details">
        ${renderContactsDetail(p)}
      </td>
    </tr>
  `).join('');
}

function showReaperBreakdown(idx) {
  const row = document.getElementById(`reaper-breakdown-${idx}`);
  if (!row) return;
  
  // Toggle display
  if (row.style.display === 'none') {
    // Hide all other breakdowns first
    document.querySelectorAll('.breakdown-row').forEach(r => r.style.display = 'none');
    row.style.display = 'table-row';
  } else {
    row.style.display = 'none';
  }
}

function renderReaperTable() {
  const tbody = document.getElementById('reaper-active-tbody');
  if (!tbody) return;
  
  const reaperLeads = allProspects.filter(p => p.stage === 'outreach' || p.stage === 'hot');
  
  if (reaperLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="6">No active outreach. Qualifier will feed prospects here.</td></tr>';
    return;
  }
  
  tbody.innerHTML = reaperLeads.map(p => `
    <tr>
      <td><span class="tier-badge ${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.tier}</span></td>
      <td><strong>${p.company}</strong></td>
      <td>${p.owner || 'Unknown'}</td>
      <td>${p.contact?.email || 'N/A'}</td>
      <td>${p.lastContactDate || 'Not sent'}</td>
      <td><button class="btn-secondary" style="font-size: 0.75rem;">View</button></td>
    </tr>
  `).join('');
}

function renderEngagedGrid() {
  const grid = document.getElementById('engaged-grid');
  const engaged = allProspects.filter(p => p.status === 'Engaged');
  
  if (engaged.length === 0) {
    grid.innerHTML = '<div class="empty-state-card">No engaged leads yet</div>';
    return;
  }
  
  grid.innerHTML = engaged.map(p => `
    <div class="engaged-card">
      <h3>${p.company}</h3>
      <p><strong>${p.owner}</strong> | ${p.location}</p>
      <p>Score: ${p.score}/100 (Tier ${p.tier})</p>
      <p>Revenue: $${p.revenue}M | Commercial: ${p.commercialMix}%</p>
      <p><strong>Key Signal:</strong> ${p.keySignal}</p>
      <p>📧 ${p.contact.email}</p>
      ${p.contact.phone ? `<p>📞 ${p.contact.phone}</p>` : ''}
      <p style="font-size: 0.75rem; color: #666; margin-top: 0.5rem;">Engaged: ${new Date(p.engagedDate || p.createdDate).toLocaleDateString()}</p>
    </div>
  `).join('');
}

function updateActivityLog(activities) {
  const log = document.getElementById('activity-log') || document.getElementById('manager-activity');
  if (!log) return;
  
  if (!activities || activities.length === 0) {
    log.innerHTML = '<div class="activity-item"><span class="activity-time">--:--</span><span class="activity-text">No recent activity</span></div>';
    return;
  }
  
  log.innerHTML = activities.slice(0, 10).map(a => {
    const time = new Date(a.time);
    const timeStr = time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    
    return `
      <div class="activity-item">
        <span class="activity-time">${timeStr}</span>
        <span class="activity-text">
          <strong>${a.action}</strong>: ${a.target}
          ${a.details ? `<span style="color: #666;"> — ${a.details}</span>` : ''}
        </span>
      </div>
    `;
  }).join('');
}

// ===== FILTERS =====
document.getElementById('status-filter')?.addEventListener('change', (e) => {
  currentFilters.status = e.target.value;
  renderProspectsTable();
});

document.getElementById('tier-filter')?.addEventListener('change', (e) => {
  currentFilters.tier = e.target.value;
  renderProspectsTable();
});

// ===== BULK ACTIONS =====
document.getElementById('select-all')?.addEventListener('change', (e) => {
  document.querySelectorAll('.prospect-checkbox').forEach(cb => {
    cb.checked = e.target.checked;
  });
  updateBulkActions();
});

function updateBulkActions() {
  const checked = document.querySelectorAll('.prospect-checkbox:checked');
  const bulkActions = document.getElementById('bulk-actions');
  
  if (checked.length > 0) {
    bulkActions.style.display = 'flex';
    selectedProspects = new Set([...checked].map(cb => cb.dataset.id));
  } else {
    bulkActions.style.display = 'none';
    selectedProspects.clear();
  }
}

async function bulkAction(action) {
  if (selectedProspects.size === 0) return;
  
  const ids = Array.from(selectedProspects);
  
  try {
    await fetch(`/api/bulk/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids })
    });
    
    alert(`✅ ${action} completed for ${ids.length} prospects`);
    fetchProspects();
    selectedProspects.clear();
    updateBulkActions();
  } catch (err) {
    alert('❌ Bulk action failed: ' + err.message);
  }
}

// ===== EXPORT =====
function exportProspects() {
  const csv = [
    ['ID', 'Company', 'Owner', 'Location', 'Revenue', 'Commercial Mix', 'Score', 'Tier', 'Status', 'Email', 'Phone'].join(','),
    ...allProspects.map(p => [
      p.id,
      `"${p.company}"`,
      p.owner,
      `"${p.location}"`,
      p.revenue,
      p.commercialMix,
      p.score,
      p.tier,
      p.status,
      p.contact.email || '',
      p.contact.phone || ''
    ].join(','))
  ].join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hunter-prospects-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
}

// ===== CSV IMPORT =====
document.getElementById('csv-file')?.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = (e) => {
    const csv = e.target.result;
    const lines = csv.split('\n');
    
    document.getElementById('upload-zone').style.display = 'none';
    document.getElementById('import-preview').style.display = 'block';
    document.getElementById('preview-content').innerHTML = `
      <p><strong>File:</strong> ${file.name}</p>
      <p><strong>Rows:</strong> ${lines.length - 1} (excluding header)</p>
      <p><strong>Size:</strong> ${(file.size / 1024).toFixed(2)} KB</p>
    `;
    document.getElementById('import-btn').disabled = false;
  };
  reader.readAsText(file);
});

async function runImport() {
  const file = document.getElementById('csv-file').files[0];
  if (!file) return;
  
  const formData = new FormData();
  formData.append('csv', file);
  
  try {
    const res = await fetch('/api/import', {
      method: 'POST',
      body: formData
    });
    
    const result = await res.json();
    
    alert(`✅ Import complete!\n\nImported: ${result.imported}\nTier A: ${result.tierACount}\nTier B: ${result.tierBCount}\nRejected: ${result.rejected}`);
    
    closeModal('import');
    fetchProspects();
    fetchActivity();
  } catch (err) {
    alert('❌ Import failed: ' + err.message);
  }
}

// ===== VIEW PROSPECT =====
function viewProspect(id) {
  const prospect = allProspects.find(p => p.id === id);
  if (!prospect) return;
  
  alert(`${prospect.company}\n\nOwner: ${prospect.owner}\nLocation: ${prospect.location}\nRevenue: $${prospect.revenue}M\nCommercial Mix: ${prospect.commercialMix}%\nScore: ${prospect.score}/100 (Tier ${prospect.tier})\n\nKey Signal: ${prospect.keySignal}\n\nContact:\n${prospect.contact.email}\n${prospect.contact.phone || 'No phone'}\n\nStatus: ${prospect.status}\nLeak Risk: ${prospect.leakRisk}`);
}

// ===== REAPER ACTIONS =====
function sendOutreach() {
  alert('📧 Email sending module not implemented yet.\n\nThis feature will:\n1. Send "Soft Pass" emails to enriched contacts\n2. Track sent emails\n3. Monitor replies\n4. Flag engaged leads\n\nComing soon!');
}

function exportHotLeads() {
  const hotLeads = allProspects.filter(p => p.stage === 'hot');
  if (hotLeads.length === 0) {
    alert('No hot leads to export');
    return;
  }
  
  const csv = [
    ['Company', 'Owner', 'Location', 'Revenue', 'Score', 'Tier', 'Email', 'Phone', 'Engaged Date'].join(','),
    ...hotLeads.map(p => [
      `"${p.company}"`,
      p.owner,
      `"${p.location}"`,
      p.revenue,
      p.score,
      p.tier,
      p.contact?.email || '',
      p.contact?.phone || '',
      p.engagedDate || ''
    ].join(','))
  ].join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hot-leads-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
}

// ===== INITIALIZATION =====
fetchStats();
fetchProspects();
fetchActivity();

// Refresh every 30 seconds
refreshInterval = setInterval(() => {
  fetchStats();
  fetchProspects();
  fetchActivity();
}, 30000);
