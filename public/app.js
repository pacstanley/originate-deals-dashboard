// Hunter Dashboard Client — Sovereign Intelligence

let allProspects = [];
let allBuyers = [];
let currentFilters = { status: 'all', tier: 'all' };
let selectedProspects = new Set();
let refreshInterval;

// ===== SIDEBAR NAVIGATION =====
document.querySelectorAll('.nav-item').forEach(navItem => {
  navItem.addEventListener('click', () => {
    const sectionName = navItem.dataset.section;
    
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    navItem.classList.add('active');
    
    // Update content sections
    document.querySelectorAll('.content-section').forEach(section => section.classList.remove('active'));
    document.getElementById(sectionName).classList.add('active');
  });
});

// ===== LOGOUT =====
document.addEventListener('DOMContentLoaded', () => {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (confirm('Sign out of Originate Deals Dashboard?')) {
        try {
          await fetch('/logout', { method: 'POST' });
          window.location.href = '/login.html';
        } catch (err) {
          console.error('Logout failed:', err);
        }
      }
    });
  }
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

function generateRowId(prospect, index) {
  // Extract state from location or use prospect.state
  let stateCode = 'XX';
  
  if (prospect.state) {
    stateCode = prospect.state;
  } else if (prospect.location) {
    // Extract state abbreviation from location string (e.g., "San Diego, CA" -> "CA")
    const match = prospect.location.match(/,\s*([A-Z]{2})(?:\s|$)/);
    if (match) {
      stateCode = match[1];
    } else {
      // Try to extract full state name and convert to abbreviation
      const stateMap = {
        'California': 'CA', 'Texas': 'TX', 'Florida': 'FL', 'New York': 'NY',
        'Illinois': 'IL', 'Pennsylvania': 'PA', 'Georgia': 'GA', 'North Carolina': 'NC',
        'Ohio': 'OH', 'Michigan': 'MI', 'Virginia': 'VA', 'Washington': 'WA',
        'Arizona': 'AZ', 'Massachusetts': 'MA', 'Tennessee': 'TN'
      };
      
      for (const [fullName, abbr] of Object.entries(stateMap)) {
        if (prospect.location.includes(fullName)) {
          stateCode = abbr;
          break;
        }
      }
    }
  }
  
  const id = String(index + 1).padStart(5, '0');
  return `H-${stateCode}-${id}`;
}

function calculateRevenue(employees) {
  if (!employees || employees === 0) return null;
  return ((employees * 275000) / 1000000).toFixed(1); // in millions
}

function getStatusDot(status) {
  const statusMap = {
    'qualified': 'qualified',
    'rejected': 'rejected',
    'pending': 'pending',
    'enriched': 'enriched',
    'contacted': 'contacted',
    'hot': 'hot'
  };
  const statusClass = statusMap[status?.toLowerCase()] || 'pending';
  return `<span class="status-dot ${statusClass}"></span>`;
}

function renderScoutTable() {
  const tbody = document.getElementById('scout-tbody');
  if (!tbody) return;
  
  const scoutLeads = allProspects.filter(p => p.stage === 'scout');
  
  if (scoutLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="6">No leads in queue. Import Apollo CSV to start.</td></tr>';
    return;
  }
  
  tbody.innerHTML = scoutLeads.map((p, idx) => {
    const rowId = generateRowId(p, idx);
    const owner = p.owner || '—';
    const revenue = calculateRevenue(p.employees);
    const revenueText = revenue ? `<span class="revenue-estimate">~$${revenue}M</span>` : '<span class="empty-value">—</span>';
    
    return `
    <tr>
      <td>
        ${getStatusDot(p.status)}
        <span class="row-id">${rowId}</span>
        <strong>${p.company}</strong>
      </td>
      <td>${owner === 'Unknown' ? '—' : owner}</td>
      <td>${p.location || '—'}</td>
      <td>${p.employees || '—'}</td>
      <td>${revenueText}</td>
      <td>${p.contact?.email || p.contact?.phone || '<span class="empty-value">N/A</span>'}</td>
    </tr>
  `;
  }).join('');
}

function renderQualifierTable() {
  const tbody = document.getElementById('qualifier-tbody');
  if (!tbody) return;
  
  const qualifiedLeads = allProspects.filter(p => p.stage === 'qualified');
  
  if (qualifiedLeads.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="7">No qualified leads yet. Run Qualifier Agent.</td></tr>';
    return;
  }
  
  tbody.innerHTML = qualifiedLeads.map((p, idx) => {
    const rowId = generateRowId(p, idx);
    const revenue = p.revenue || calculateRevenue(p.employees);
    const revenueText = revenue ? `<span class="revenue-estimate">~$${revenue}M</span>` : '<span class="empty-value">—</span>';
    
    return `
    <tr>
      <td><span class="score-badge badge-${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.score}</span></td>
      <td><span class="badge badge-${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.tier}</span></td>
      <td>
        ${getStatusDot(p.status || 'qualified')}
        <span class="row-id">${rowId}</span>
        <strong>${p.company}</strong>
      </td>
      <td>${p.location || '—'}</td>
      <td>${revenueText}</td>
      <td>${renderContactsSummary(p)}</td>
      <td>
        <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="showScoreBreakdown(${idx})">View</button>
      </td>
    </tr>
    <tr id="breakdown-${idx}" class="breakdown-row" style="display: none;">
      <td colspan="7" style="background: var(--bg-elevated); padding: 24px;">
        ${renderScoreBreakdown(p)}
      </td>
    </tr>
  `;
  }).join('');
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
  const revenue = prospect.revenue || calculateRevenue(employees);
  return `${employees} employees × $275k avg = <span class="revenue-estimate">$${revenue}M</span> est.`;
}

function renderContactsSummary(prospect) {
  if (!prospect.contacts || prospect.contacts.length === 0) {
    return '<span style="color: #888;">No contacts</span>';
  }
  
  const withEmail = prospect.contacts.filter(c => c.email).length;
  return `<span style="color: #4ade80;">${withEmail}/${prospect.contacts.length} contacts</span>`;
}

function renderContactsDetail(prospect, clickable = false) {
  if (!prospect.contacts || prospect.contacts.length === 0) {
    return '<div class="contacts-section"><strong>Contacts:</strong> None enriched yet. Run Reaper Agent.</div>';
  }
  
  let html = '<div class="contacts-section"><strong>👥 Contacts:</strong>';
  
  prospect.contacts.forEach((contact, idx) => {
    const contactId = `${prospect.company}-${idx}`;
    const clickHandler = clickable ? `onclick="showEmailThread('${contactId}', ${JSON.stringify(contact).replace(/"/g, '&quot;')}, '${prospect.company}')"` : '';
    const cursorStyle = clickable ? 'cursor: pointer;' : '';
    
    html += `
      <div class="contact-card" ${clickHandler} style="${cursorStyle}">
        <div class="contact-name">${contact.name}</div>
        <div class="contact-title">${contact.title}</div>
        ${contact.email ? `<div class="contact-email">📧 ${contact.email}</div>` : '<div class="contact-email" style="color: #888;">No email</div>'}
        ${contact.linkedin ? `<div class="contact-linkedin"><a href="${contact.linkedin}" target="_blank" onclick="event.stopPropagation();">🔗 LinkedIn</a></div>` : ''}
        ${clickable ? '<div style="font-size: 10px; color: var(--accent-primary); margin-top: 8px;">Click to view email thread</div>' : ''}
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

// ===== EMAIL THREAD MODAL =====
function showEmailThread(contactId, contact, company) {
  // Parse contact if it's a string
  if (typeof contact === 'string') {
    contact = JSON.parse(contact);
  }
  
  // Mock email thread data (in production, fetch from server)
  const emailThread = [
    {
      from: 'Private Investment Group',
      to: contact.email,
      subject: `Acquisition Inquiry: ${company}`,
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      body: `${contact.name.split(' ')[0]},

I am conducting research for a private investment group looking to acquire one commercial mechanical platform in ${company.includes('CA') ? 'California' : 'your region'} this quarter.

Based on your project portfolio and fleet size, you fit the buy-box.

We are not brokers.

Are you the right person to speak with regarding a potential exit, or should I contact your CFO?

Best,
Goldman Research`
    }
  ];
  
  // Create modal HTML
  const modalHTML = `
    <div class="email-thread-modal" id="email-thread-modal" onclick="closeEmailThreadModal(event)">
      <div class="email-thread-content" onclick="event.stopPropagation();">
        <div class="email-thread-header">
          <h3>Email Thread: ${contact.name}</h3>
          <button class="modal-close-btn" onclick="closeEmailThreadModal()">✕</button>
        </div>
        <div class="email-thread-info">
          <div><strong>${contact.name}</strong> · ${contact.title}</div>
          <div style="color: var(--text-secondary); font-size: 12px;">${contact.email}</div>
          <div style="color: var(--text-secondary); font-size: 12px; margin-top: 4px;">${company}</div>
        </div>
        <div class="email-thread-messages">
          ${emailThread.map(email => `
            <div class="email-message">
              <div class="email-message-header">
                <div>
                  <strong>${email.from}</strong> → ${email.to}
                </div>
                <div class="email-date">${new Date(email.date).toLocaleString()}</div>
              </div>
              <div class="email-subject"><strong>Subject:</strong> ${email.subject}</div>
              <div class="email-body">${email.body.replace(/\n/g, '<br>')}</div>
            </div>
          `).join('')}
          <div class="email-message" style="border: 2px dashed var(--accent-primary); background: transparent;">
            <div style="color: var(--text-secondary); font-size: 12px; text-align: center; padding: 16px;">
              ⏳ Awaiting reply...
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  
  // Inject modal into page
  document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeEmailThreadModal(event) {
  if (event && event.target.className !== 'email-thread-modal' && event.target.className !== 'modal-close-btn') {
    return;
  }
  const modal = document.getElementById('email-thread-modal');
  if (modal) {
    modal.remove();
  }
}

// ===== EMAIL SEQUENCE RENDERING =====
function renderEmailSequence(prospect) {
  if (!prospect.contacts || prospect.contacts.length === 0) {
    return '';
  }
  
  // Generate personalized emails for each contact
  const emails = prospect.contacts.map(contact => {
    const firstName = contact.name.split(' ')[0];
    const state = extractState(prospect.location);
    const region = getRegionName(state);
    
    return {
      contact: contact,
      subject: `Acquisition Inquiry: ${prospect.company}`,
      body: `${firstName},

I am conducting research for a private investment group looking to acquire one commercial mechanical platform in ${region} this quarter.

Based on ${prospect.company}'s project portfolio and fleet size, you fit the buy-box.

We are not brokers.

Are you the right person to speak with regarding a potential exit, or should I contact your CFO?

Best,
Goldman Research`
    };
  });
  
  let html = '<div class="email-sequence-section">';
  html += '<h4 style="margin-top: 32px; margin-bottom: 16px; color: var(--text-primary);">📧 Email Sequence (Drafts)</h4>';
  
  emails.forEach((email, idx) => {
    html += `
      <div class="email-draft-card">
        <div class="email-draft-header">
          <div>
            <strong>To:</strong> ${email.contact.name} (${email.contact.title})
          </div>
          <div style="font-size: 11px; color: var(--text-secondary);">${email.contact.email}</div>
        </div>
        <div class="email-draft-subject">
          <strong>Subject:</strong> ${email.subject}
        </div>
        <div class="email-draft-body">
          ${email.body.replace(/\n/g, '<br>')}
        </div>
        <div class="email-draft-actions">
          <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="copyEmailDraft(${idx}, '${email.subject}', \`${email.body.replace(/`/g, '\\`')}\`)">📋 Copy</button>
          <button class="btn-primary" style="font-size: 11px; padding: 6px 12px;" onclick="sendEmail('${email.contact.email}', '${email.subject}', \`${email.body.replace(/`/g, '\\`')}\`)">Send Email</button>
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  return html;
}

function extractState(location) {
  if (!location) return 'XX';
  const match = location.match(/,\s*([A-Z]{2})(?:\s|$)/);
  return match ? match[1] : 'XX';
}

function getRegionName(state) {
  const regionMap = {
    'CA': 'California',
    'TX': 'Texas',
    'FL': 'Florida',
    'NY': 'New York',
    'IL': 'Illinois',
    'PA': 'Pennsylvania',
    'GA': 'Georgia',
    'NC': 'North Carolina',
    'OH': 'Ohio',
    'MI': 'Michigan',
    'VA': 'Virginia',
    'WA': 'Washington',
    'AZ': 'Arizona',
    'MA': 'Massachusetts',
    'TN': 'Tennessee'
  };
  return regionMap[state] || 'your region';
}

function copyEmailDraft(idx, subject, body) {
  const text = `Subject: ${subject}\n\n${body}`;
  navigator.clipboard.writeText(text).then(() => {
    alert('✅ Email draft copied to clipboard!');
  }).catch(err => {
    alert('❌ Failed to copy: ' + err.message);
  });
}

function sendEmail(to, subject, body) {
  alert(`📧 Email sending not implemented yet.\n\nWould send to: ${to}\nSubject: ${subject}\n\nComing soon!`);
}

// ===== BUYER SCORE BREAKDOWN =====
function showBuyerBreakdown(idx) {
  const row = document.getElementById(`buyer-breakdown-${idx}`);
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

function renderBuyerScoreBreakdown(buyer) {
  const scoring = buyer.scoring;
  
  // Helper to determine if score is good/warning/bad
  const getIcon = (actual, max) => {
    const ratio = actual / max;
    if (ratio >= 0.8) return '✅';
    if (ratio >= 0.5) return '⚠️';
    return '❌';
  };
  
  const scoreComponents = [
    {
      name: 'Recent Activity',
      actual: scoring.recentActivity || 0,
      max: 40,
      detail: getBuyerRecentActivityDetail(buyer)
    },
    {
      name: 'Dry Powder',
      actual: scoring.dryPowder || 0,
      max: 20,
      detail: getBuyerDryPowderDetail(buyer)
    },
    {
      name: 'Thesis Fit',
      actual: scoring.thesisFit || 0,
      max: 20,
      detail: getBuyerThesisFitDetail(buyer)
    },
    {
      name: 'Access',
      actual: scoring.access || 0,
      max: 10,
      detail: getBuyerAccessDetail(buyer)
    },
    {
      name: 'Velocity',
      actual: scoring.velocity || 0,
      max: 10,
      detail: getBuyerVelocityDetail(buyer)
    }
  ];
  
  let html = `<div class="score-breakdown-grid">`;
  
  scoreComponents.forEach(component => {
    const icon = getIcon(component.actual, component.max);
    
    html += `
      <div class="breakdown-item">
        <span class="breakdown-icon">${icon}</span>
        <strong>${component.name}:</strong> ${component.actual}/${component.max}
        <div class="breakdown-detail">${component.detail}</div>
      </div>
    `;
  });
  
  html += `</div>`;
  
  // Add additional buyer info
  html += `<div style="margin-top: 24px; padding-top: 24px; border-top: 1px solid var(--bg-border);">`;
  html += `<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; font-size: 12px;">`;
  
  if (buyer.dryPowder) {
    html += `<div><strong>Dry Powder:</strong> ${buyer.dryPowder}</div>`;
  }
  
  if (buyer.fundSize) {
    html += `<div><strong>Fund Size:</strong> ${buyer.fundSize}</div>`;
  }
  
  if (buyer.geography && buyer.geography.length > 0) {
    html += `<div><strong>Geography:</strong> ${buyer.geography.join(', ')}</div>`;
  }
  
  if (buyer.thesis) {
    html += `<div><strong>Thesis:</strong> ${buyer.thesis}</div>`;
  }
  
  if (buyer.recentAcquisitions && buyer.recentAcquisitions.length > 0) {
    html += `<div style="grid-column: 1 / -1;"><strong>Recent Acquisitions:</strong><ul style="margin: 8px 0 0 20px;">`;
    buyer.recentAcquisitions.slice(0, 3).forEach(acq => {
      html += `<li>${acq.company} (${new Date(acq.date).toLocaleDateString()})${acq.details ? ` — ${acq.details}` : ''}</li>`;
    });
    html += `</ul></div>`;
  }
  
  if (buyer.keyContacts && buyer.keyContacts.length > 0) {
    html += `<div style="grid-column: 1 / -1;"><strong>Key Contacts:</strong><ul style="margin: 8px 0 0 20px;">`;
    buyer.keyContacts.forEach(contact => {
      html += `<li><strong>${contact.name}</strong> — ${contact.role}${contact.email ? ` (${contact.email})` : ''}</li>`;
    });
    html += `</ul></div>`;
  }
  
  html += `</div></div>`;
  
  return html;
}

function getBuyerRecentActivityDetail(buyer) {
  if (!buyer.recentAcquisitions || buyer.recentAcquisitions.length === 0) {
    return 'No recent acquisitions';
  }
  
  const mostRecent = buyer.recentAcquisitions[0];
  const daysSince = Math.floor((Date.now() - new Date(mostRecent.date)) / (1000 * 60 * 60 * 24));
  
  if (daysSince < 90) {
    return `Very active: ${mostRecent.company} ${daysSince} days ago`;
  } else if (daysSince < 180) {
    return `Active: ${mostRecent.company} ${daysSince} days ago`;
  } else {
    return `Slower pace: Last deal ${daysSince} days ago`;
  }
}

function getBuyerDryPowderDetail(buyer) {
  if (!buyer.dryPowder) {
    return 'Capital availability unknown';
  }
  
  return `${buyer.dryPowder} available for deployments`;
}

function getBuyerThesisFitDetail(buyer) {
  if (!buyer.thesis) {
    return 'Investment thesis not documented';
  }
  
  return buyer.thesis;
}

function getBuyerAccessDetail(buyer) {
  if (!buyer.keyContacts || buyer.keyContacts.length === 0) {
    return 'No direct contacts';
  }
  
  const contactNames = buyer.keyContacts.map(c => c.name).join(', ');
  return `Direct access: ${contactNames}`;
}

function getBuyerVelocityDetail(buyer) {
  if (!buyer.averageTimeToClose) {
    return 'Deal velocity unknown';
  }
  
  return `Average time to close: ${buyer.averageTimeToClose}`;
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
  
  tbody.innerHTML = enrichedLeads.map((p, idx) => {
    const rowId = generateRowId(p, idx);
    const revenue = p.revenue || calculateRevenue(p.employees);
    const revenueText = revenue ? `<span class="revenue-estimate">~$${revenue}M</span>` : '<span class="empty-value">—</span>';
    
    return `
    <tr>
      <td><span class="score-badge badge-${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.score}</span></td>
      <td><span class="badge badge-${p.tier === 'A' ? 'tier-a' : 'tier-b'}">${p.tier}</span></td>
      <td>
        ${getStatusDot('enriched')}
        <span class="row-id">${rowId}</span>
        <strong>${p.company}</strong>
      </td>
      <td>${p.location || '—'}</td>
      <td>${revenueText}</td>
      <td>${renderContactsSummary(p)}</td>
      <td>
        <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="showReaperBreakdown(${idx})">View</button>
      </td>
    </tr>
    <tr id="reaper-breakdown-${idx}" class="breakdown-row" style="display: none;">
      <td colspan="7" style="background: var(--bg-elevated); padding: 24px;">
        ${renderContactsDetail(p, true)}
        ${renderEmailSequence(p)}
      </td>
    </tr>
  `;
  }).join('');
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
    log.innerHTML = '<div style="padding: 16px 0; color: var(--text-muted);">No recent activity</div>';
    return;
  }
  
  log.innerHTML = activities.slice(0, 10).map(a => {
    const time = new Date(a.time);
    const timeStr = time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    
    return `
      <div style="display: flex; justify-content: space-between; padding: 16px 0; border-bottom: 1px solid var(--bg-border);">
        <div>
          <strong style="color: var(--accent-primary); text-transform: uppercase; font-size: 11px; letter-spacing: 0.12em;">${a.action}</strong>
          <div style="color: var(--text-secondary); font-size: 12px; margin-top: 4px;">${a.target}</div>
          ${a.details ? `<div style="color: var(--text-muted); font-size: 11px; margin-top: 2px;">${a.details}</div>` : ''}
        </div>
        <div style="color: var(--text-muted); font-size: 11px;">${timeStr}</div>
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

// ===== SCOUT ACTIONS =====
async function runScoutAgent() {
  const btn = event.target;
  const originalText = btn.textContent;
  
  btn.disabled = true;
  btn.textContent = 'Running...';
  btn.style.opacity = '0.6';
  
  try {
    const res = await fetch('/api/scout/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const result = await res.json();
    
    if (result.success) {
      alert(`✅ Scout Agent completed!\n\n${result.message}\n\nFound: ${result.found || 0} companies\nState: ${result.state || 'N/A'}`);
      
      // Refresh data
      fetchStats();
      fetchProspects();
      fetchActivity();
    } else {
      alert(`⚠️ Scout Agent encountered an issue:\n\n${result.error || 'Unknown error'}`);
    }
  } catch (err) {
    alert(`❌ Failed to run Scout Agent:\n\n${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
    btn.style.opacity = '1';
  }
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

// ===== RAINMAKER FUNCTIONS =====

async function fetchRainmakerData() {
  try {
    const [buyersRes, territoriesRes, outreachRes, kpisRes, dealsRes] = await Promise.all([
      fetch('/api/rainmaker/buyers'),
      fetch('/api/rainmaker/territories'),
      fetch('/api/rainmaker/outreach'),
      fetch('/api/rainmaker/kpis'),
      fetch('/api/rainmaker/deals')
    ]);
    
    const buyers = await buyersRes.json();
    const territories = await territoriesRes.json();
    const outreach = await outreachRes.json();
    const kpis = await kpisRes.json();
    const deals = await dealsRes.json();
    
    updateRainmakerStats(kpis, territories);
    renderBuyersTable(buyers);
    renderTerritoriesTable(territories);
    renderOutreachTable(outreach);
    renderDealPipeline(deals);
  } catch (err) {
    console.error('Failed to fetch Rainmaker data:', err);
  }
}

function updateRainmakerStats(kpis, territories) {
  const mrrEl = document.getElementById('rainmaker-mrr');
  const arrEl = document.getElementById('rainmaker-arr');
  const territoriesEl = document.getElementById('rainmaker-territories');
  const pitchesEl = document.getElementById('rainmaker-pitches');
  
  if (mrrEl) {
    const mrr = territories?.metadata?.totalRevenue || 0;
    mrrEl.textContent = `$${mrr.toLocaleString()}`;
  }
  
  if (arrEl) {
    const mrr = territories?.metadata?.totalRevenue || 0;
    const arr = mrr * 12;
    arrEl.textContent = `$${arr.toLocaleString()}`;
  }
  
  if (territoriesEl) {
    territoriesEl.textContent = territories?.metadata?.totalSold || 0;
  }
  
  if (pitchesEl) {
    pitchesEl.textContent = kpis?.metadata?.totalPitches || 0;
  }
}

function renderBuyersTable(data) {
  const tbody = document.getElementById('rainmaker-buyers-tbody');
  if (!tbody) return;
  
  const buyers = data?.buyers || [];
  allBuyers = buyers; // Store globally for breakdown access
  
  if (buyers.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="7">No buyers in database.</td></tr>';
    return;
  }
  
  tbody.innerHTML = buyers.map((buyer, idx) => {
    const recentAcq = buyer.recentAcquisitions && buyer.recentAcquisitions.length > 0
      ? buyer.recentAcquisitions[0]
      : null;
    
    const acqText = recentAcq
      ? `${recentAcq.company} (${new Date(recentAcq.date).toLocaleDateString()})`
      : '—';
    
    return `
      <tr>
        <td>
          <strong>${buyer.name}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${buyer.type}</div>
        </td>
        <td><span class="score-badge badge-${buyer.tier === 1 ? 'tier-a' : 'tier-b'}">${buyer.scoring.total}</span></td>
        <td><span class="badge badge-${buyer.tier === 1 ? 'tier-a' : 'tier-b'}">T${buyer.tier}</span></td>
        <td style="font-size: 11px;">${buyer.geography.join(', ')}</td>
        <td style="font-size: 11px;">${acqText}</td>
        <td><span class="badge badge-${buyer.status === 'active' ? 'qualified' : 'pending'}">${buyer.status}</span></td>
        <td>
          <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="showBuyerBreakdown(${idx})">View</button>
        </td>
      </tr>
      <tr id="buyer-breakdown-${idx}" class="breakdown-row" style="display: none;">
        <td colspan="7" style="background: var(--bg-elevated); padding: 24px;">
          ${renderBuyerScoreBreakdown(buyer)}
        </td>
      </tr>
    `;
  }).join('');
}

function renderTerritoriesTable(data) {
  const tbody = document.getElementById('rainmaker-territories-tbody');
  if (!tbody) return;
  
  const sold = data?.sold || {};
  const territories = Object.entries(sold);
  
  if (territories.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="6">No territories sold yet. Pitch Tier 1 buyers.</td></tr>';
    return;
  }
  
  tbody.innerHTML = territories.map(([key, territory]) => `
    <tr>
      <td>
        <strong>${key}</strong>
        <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${territory.niche} in ${territory.state}</div>
      </td>
      <td>
        <strong>${territory.clientName}</strong>
        <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">ID: ${territory.clientId.substring(0, 16)}...</div>
      </td>
      <td><span class="revenue-estimate">$${(territory.monthlyFee / 1000).toFixed(0)}k</span></td>
      <td>${territory.leadsRouted || 0}</td>
      <td>${territory.loisSigned || 0}</td>
      <td style="font-size: 11px;">${new Date(territory.soldDate).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

function renderOutreachTable(data) {
  const tbody = document.getElementById('rainmaker-outreach-tbody');
  if (!tbody) return;
  
  const pitches = data?.pitches || [];
  
  if (pitches.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="6">No pitches sent yet. Run Rainmaker Agent.</td></tr>';
    return;
  }
  
  tbody.innerHTML = pitches.slice(0, 20).map(pitch => {
    const sentDate = new Date(pitch.sentAt || pitch.createdAt);
    const velocity = pitch.repliedAt ? calculateVelocity(pitch) : '—';
    
    return `
      <tr>
        <td>
          <strong>${pitch.leadCompany}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${pitch.subject}</div>
        </td>
        <td>
          <strong>${pitch.buyerName}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${pitch.toName}</div>
        </td>
        <td>${pitch.state}</td>
        <td style="font-size: 11px;">${sentDate.toLocaleDateString()}</td>
        <td><span class="badge badge-${pitch.status === 'replied' ? 'qualified' : 'pending'}">${pitch.status || 'sent'}</span></td>
        <td>${velocity}</td>
      </tr>
    `;
  }).join('');
}

function calculateVelocity(pitch) {
  if (!pitch.repliedAt) return '—';
  
  const sentTime = new Date(pitch.sentAt || pitch.createdAt);
  const replyTime = new Date(pitch.repliedAt);
  const hours = (replyTime - sentTime) / (1000 * 60 * 60);
  
  let score = 0;
  if (hours < 4) score = 100;
  else if (hours < 24) score = 80;
  else if (hours < 48) score = 60;
  else if (hours < 72) score = 40;
  else score = 20;
  
  return `${score}/100`;
}

// ===== DEAL PIPELINE =====

function renderDealPipeline(data) {
  const deals = data?.deals || [];
  
  // Update stage counts
  const stageCounts = {
    'pitched': 0,
    'replied': 0,
    'call-booked': 0,
    'discovery': 0,
    'nda-sent': 0,
    'terms': 0,
    'closing': 0
  };
  
  deals.forEach(deal => {
    if (stageCounts.hasOwnProperty(deal.stage)) {
      stageCounts[deal.stage]++;
    }
  });
  
  // Update stage count elements
  Object.keys(stageCounts).forEach(stage => {
    const el = document.getElementById(`stage-count-${stage}`);
    if (el) {
      el.textContent = stageCounts[stage];
    }
  });
  
  // Render deals table
  renderDealsTable(deals);
}

function renderDealsTable(deals) {
  const tbody = document.getElementById('deal-pipeline-tbody');
  if (!tbody) return;
  
  if (deals.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="7">No active deals. Send pitches to start pipeline.</td></tr>';
    return;
  }
  
  tbody.innerHTML = deals.map((deal, idx) => {
    const lastContact = deal.lastContact ? new Date(deal.lastContact) : null;
    const daysSince = lastContact 
      ? Math.floor((Date.now() - lastContact.getTime()) / (1000 * 60 * 60 * 24))
      : '—';
    
    const stageLabel = deal.stage.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    
    return `
      <tr>
        <td>
          <strong>${deal.leadCompany}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">ID: ${deal.leadId}</div>
        </td>
        <td>
          <strong>${deal.buyerName}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">Buyer ${deal.buyerId}</div>
        </td>
        <td>
          <span style="color: var(--gold);">${deal.territory}</span>
        </td>
        <td>
          <span class="stage-badge stage-${deal.stage}">${stageLabel}</span>
        </td>
        <td style="font-size: 11px;">
          ${lastContact ? `${daysSince}d ago` : '—'}
        </td>
        <td style="font-size: 11px; color: var(--text-secondary);">
          ${deal.nextStep || '—'}
        </td>
        <td>
          <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="toggleDealTimeline(${idx})">Timeline</button>
        </td>
      </tr>
      <tr id="deal-timeline-${idx}" class="breakdown-row" style="display: none;">
        <td colspan="7" style="background: var(--bg-elevated); padding: 24px;">
          ${renderDealTimeline(deal)}
        </td>
      </tr>
    `;
  }).join('');
}

function renderDealTimeline(deal) {
  const timeline = deal.timeline || [];
  const stages = ['pitched', 'replied', 'call-booked', 'discovery', 'nda-sent', 'terms', 'closing'];
  
  return `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
      <div>
        <h4 style="margin-bottom: 16px; color: var(--text-primary); font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Stage Progression</h4>
        <div class="deal-timeline">
          ${stages.map(stage => {
            const entry = timeline.find(t => t.stage === stage);
            const isActive = entry !== undefined;
            const isCurrent = deal.stage === stage;
            const stageLabel = stage.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            
            return `
              <div class="deal-timeline-item">
                <div class="deal-timeline-dot ${!isActive ? 'inactive' : ''}"></div>
                <div class="deal-timeline-date">${isActive ? new Date(entry.date).toLocaleDateString() : 'Pending'}</div>
                <div class="deal-timeline-content">
                  <strong style="color: ${isCurrent ? 'var(--gold)' : 'var(--text-primary)'};">${stageLabel}</strong>
                  ${isCurrent ? ' <span style="font-size: 10px; color: var(--gold);">← Current</span>' : ''}
                  ${entry?.note ? `<div class="deal-timeline-note">${entry.note}</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      
      <div>
        <h4 style="margin-bottom: 16px; color: var(--text-primary); font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Deal Info</h4>
        <div style="display: grid; gap: 16px;">
          <div>
            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Territory</div>
            <div style="color: var(--gold); font-size: 14px;">${deal.territory}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Lead Company</div>
            <div style="color: var(--text-primary);">${deal.leadCompany}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Buyer</div>
            <div style="color: var(--text-primary);">${deal.buyerName}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Next Step</div>
            <div style="color: var(--text-secondary); font-size: 12px;">${deal.nextStep || '—'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Created</div>
            <div style="color: var(--text-secondary); font-size: 11px;">${new Date(deal.createdAt).toLocaleString()}</div>
          </div>
        </div>
        
        <div style="margin-top: 24px; padding-top: 24px; border-top: 1px solid var(--bg-border);">
          <h4 style="margin-bottom: 12px; color: var(--text-primary); font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Update Stage</h4>
          <select id="stage-select-${deal.id}" style="width: 100%; padding: 8px; background: var(--bg-base); color: var(--text-primary); border: 1px solid var(--bg-border); border-radius: 3px; font-size: 12px; margin-bottom: 12px;">
            ${stages.map(s => `<option value="${s}" ${s === deal.stage ? 'selected' : ''}>${s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}</option>`).join('')}
          </select>
          <button class="action-button" style="width: 100%; padding: 10px; font-size: 12px;" onclick="updateDealStage('${deal.id}')">Update Stage</button>
        </div>
      </div>
    </div>
  `;
}

function toggleDealTimeline(index) {
  const timelineRow = document.getElementById(`deal-timeline-${index}`);
  if (!timelineRow) return;
  
  // Toggle visibility
  if (timelineRow.style.display === 'none') {
    // Close all other timelines
    document.querySelectorAll('.breakdown-row').forEach(row => {
      if (row.id.startsWith('deal-timeline-')) {
        row.style.display = 'none';
      }
    });
    // Open this one
    timelineRow.style.display = 'table-row';
  } else {
    timelineRow.style.display = 'none';
  }
}

async function updateDealStage(dealId) {
  const selectEl = document.getElementById(`stage-select-${dealId}`);
  if (!selectEl) return;
  
  const newStage = selectEl.value;
  const note = prompt('Add a note for this stage update (optional):');
  
  try {
    const res = await fetch('/api/rainmaker/deals/update-stage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dealId, newStage, note })
    });
    
    const result = await res.json();
    
    if (result.success) {
      alert('✅ Stage updated successfully!');
      fetchRainmakerData(); // Refresh data
    } else {
      alert('❌ Failed to update stage: ' + result.error);
    }
  } catch (err) {
    alert('❌ Error: ' + err.message);
  }
}

// ===== EMAIL SENDER =====

async function fetchPendingPitches() {
  try {
    const res = await fetch('/api/rainmaker/pending-pitches');
    const data = await res.json();
    renderPendingPitchesTable(data);
    updatePendingCount(data.pitches?.length || 0);
  } catch (err) {
    console.error('Failed to fetch pending pitches:', err);
  }
}

function updatePendingCount(count) {
  const countEl = document.getElementById('pending-count');
  if (countEl) {
    countEl.textContent = count > 0 ? `${count} pitch${count !== 1 ? 'es' : ''} ready` : 'No pending pitches';
  }
}

// Store pitches globally for preview access
let allPendingPitches = [];

function renderPendingPitchesTable(data) {
  const tbody = document.getElementById('pending-pitches-tbody');
  if (!tbody) return;
  
  const pitches = data?.pitches || [];
  allPendingPitches = pitches; // Store globally
  
  if (pitches.length === 0) {
    tbody.innerHTML = '<tr class="empty-state"><td colspan="7">No pending pitches. Generate pitches with Rainmaker Agent.</td></tr>';
    return;
  }
  
  tbody.innerHTML = pitches.map((pitch, idx) => {
    const createdDate = new Date(pitch.createdAt);
    
    return `
      <tr>
        <td>
          <strong>${pitch.leadCompany}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">ID: ${pitch.leadId}</div>
        </td>
        <td>
          <strong>${pitch.buyerName}</strong>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${pitch.toName}</div>
        </td>
        <td style="font-size: 11px;">${pitch.to}</td>
        <td style="font-size: 11px;">${pitch.subject}</td>
        <td>${pitch.state}</td>
        <td style="font-size: 11px;">${createdDate.toLocaleDateString()}</td>
        <td>
          <button class="btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="togglePitchPreview(${idx})">Preview</button>
        </td>
      </tr>
      <tr id="pitch-preview-${idx}" class="breakdown-row" style="display: none;">
        <td colspan="7" style="background: var(--bg-elevated); padding: 24px;">
          ${renderPitchEmailPreview(pitch)}
        </td>
      </tr>
    `;
  }).join('');
}

function renderPitchEmailPreview(pitch) {
  return `
    <div style="font-family: 'SF Mono', Monaco, Consolas, monospace; font-size: 12px; line-height: 1.7; color: var(--text-primary);">
      <div style="margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--border);">
        <div style="margin-bottom: 8px;">
          <span style="color: var(--text-secondary);">From:</span> 
          <span style="color: var(--text-primary);">Anthony - Originate Deals &lt;anthony@originatedeals.com&gt;</span>
        </div>
        <div style="margin-bottom: 8px;">
          <span style="color: var(--text-secondary);">To:</span> 
          <span style="color: var(--text-primary);">${pitch.toName} &lt;${pitch.to}&gt;</span>
        </div>
        <div>
          <span style="color: var(--text-secondary);">Subject:</span> 
          <span style="color: var(--gold);">${pitch.subject}</span>
        </div>
      </div>
      
      <div style="white-space: pre-wrap; color: var(--text-primary); line-height: 1.8;">${pitch.body}</div>
      
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border); font-size: 11px; color: var(--text-secondary);">
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">
          <div>
            <div style="text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; color: var(--text-muted);">Lead</div>
            <div style="color: var(--text-primary);">${pitch.leadCompany}</div>
            <div style="font-size: 10px; margin-top: 2px;">${pitch.leadId}</div>
          </div>
          <div>
            <div style="text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; color: var(--text-muted);">Buyer</div>
            <div style="color: var(--text-primary);">${pitch.buyerName}</div>
            <div style="font-size: 10px; margin-top: 2px;">${pitch.buyerId}</div>
          </div>
          <div>
            <div style="text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; color: var(--text-muted);">Created</div>
            <div style="color: var(--text-primary);">${new Date(pitch.createdAt).toLocaleString()}</div>
            <div style="font-size: 10px; margin-top: 2px;">${pitch.state}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function togglePitchPreview(index) {
  const previewRow = document.getElementById(`pitch-preview-${index}`);
  if (!previewRow) return;
  
  // Toggle visibility
  if (previewRow.style.display === 'none') {
    // Close all other previews
    document.querySelectorAll('.breakdown-row').forEach(row => {
      if (row.id.startsWith('pitch-preview-')) {
        row.style.display = 'none';
      }
    });
    // Open this one
    previewRow.style.display = 'table-row';
  } else {
    previewRow.style.display = 'none';
  }
}

async function sendEmailsDryRun() {
  const btn = document.getElementById('send-dry-run-btn');
  if (!btn) return;
  
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '⏳ Running dry run...';
  
  try {
    const res = await fetch('/api/rainmaker/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const result = await res.json();
    
    if (result.success) {
      alert('✅ DRY RUN COMPLETE\n\nNo emails were sent. Check console for output.\n\n' + 
            'To send for real, click "Send Live".');
      console.log('Dry Run Output:', result.output);
    } else {
      alert('❌ Dry run failed: ' + result.error);
    }
    
    // Refresh pending pitches
    fetchPendingPitches();
    
  } catch (err) {
    alert('❌ Error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

async function sendEmailsLive() {
  const confirmation = confirm(
    '⚠️ WARNING: REAL EMAILS WILL BE SENT!\n\n' +
    'This will send Trojan Horse pitches to PE firms.\n\n' +
    'Are you absolutely sure you want to proceed?'
  );
  
  if (!confirmation) return;
  
  const btn = document.getElementById('send-live-btn');
  if (!btn) return;
  
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '📧 Sending...';
  
  try {
    const res = await fetch('/api/rainmaker/send-live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const result = await res.json();
    
    if (result.success) {
      alert('✅ EMAILS SENT!\n\nTrojan Horse pitches have been sent to PE firms.\n\n' +
            'Check outreach log for details.');
      console.log('Send Output:', result.output);
      
      // Refresh all Rainmaker data
      fetchPendingPitches();
      fetchRainmakerData();
    } else {
      alert('❌ Send failed: ' + result.error);
    }
    
  } catch (err) {
    alert('❌ Error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// Attach button handlers
document.addEventListener('DOMContentLoaded', () => {
  const dryRunBtn = document.getElementById('send-dry-run-btn');
  const liveBtn = document.getElementById('send-live-btn');
  
  if (dryRunBtn) {
    dryRunBtn.addEventListener('click', sendEmailsDryRun);
  }
  
  if (liveBtn) {
    liveBtn.addEventListener('click', sendEmailsLive);
  }
});

// ===== SETTINGS =====

async function loadSignatureSettings() {
  try {
    const res = await fetch('/api/settings/signature');
    const signature = await res.json();
    
    // Populate form
    document.getElementById('sig-name').value = signature.name || '';
    document.getElementById('sig-title').value = signature.title || '';
    document.getElementById('sig-company').value = signature.company || '';
    document.getElementById('sig-website').value = signature.website || '';
    document.getElementById('sig-email').value = signature.email || '';
    document.getElementById('sig-phone').value = signature.phone || '';
    document.getElementById('sig-linkedin').value = signature.linkedin || '';
    
  } catch (err) {
    console.error('Failed to load signature settings:', err);
  }
}

function previewSignature() {
  const name = document.getElementById('sig-name').value;
  const title = document.getElementById('sig-title').value;
  const company = document.getElementById('sig-company').value;
  const website = document.getElementById('sig-website').value;
  const email = document.getElementById('sig-email').value;
  const phone = document.getElementById('sig-phone').value;
  const linkedin = document.getElementById('sig-linkedin').value;
  
  if (!name || !title || !company || !website) {
    alert('Please fill in required fields: Name, Title, Company, Website');
    return;
  }
  
  let preview = `Best,\n${name}\n${title}\n${company}\n${website}`;
  
  if (email) preview += `\n${email}`;
  if (phone) preview += `\n${phone}`;
  if (linkedin) preview += `\n${linkedin}`;
  
  const previewDiv = document.getElementById('signature-preview');
  const contentDiv = document.getElementById('signature-preview-content');
  
  contentDiv.innerHTML = preview.replace(/\n/g, '<br>');
  previewDiv.style.display = 'block';
}

async function saveSignature(event) {
  event.preventDefault();
  
  const signature = {
    name: document.getElementById('sig-name').value,
    title: document.getElementById('sig-title').value,
    company: document.getElementById('sig-company').value,
    website: document.getElementById('sig-website').value,
    email: document.getElementById('sig-email').value || null,
    phone: document.getElementById('sig-phone').value || null,
    linkedin: document.getElementById('sig-linkedin').value || null
  };
  
  try {
    const res = await fetch('/api/settings/signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(signature)
    });
    
    const result = await res.json();
    
    if (result.success) {
      const messageDiv = document.getElementById('signature-save-message');
      messageDiv.style.display = 'block';
      
      // Hide after 3 seconds
      setTimeout(() => {
        messageDiv.style.display = 'none';
      }, 3000);
      
      // Update preview
      previewSignature();
    } else {
      alert('Failed to save signature: ' + result.error);
    }
    
  } catch (err) {
    alert('Error saving signature: ' + err.message);
  }
}

// Attach event handlers when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const signatureForm = document.getElementById('signature-form');
  const previewBtn = document.getElementById('preview-signature-btn');
  
  if (signatureForm) {
    signatureForm.addEventListener('submit', saveSignature);
  }
  
  if (previewBtn) {
    previewBtn.addEventListener('click', previewSignature);
  }
  
  // Load settings when Settings tab is opened
  const settingsNav = document.querySelector('[data-section="settings"]');
  if (settingsNav) {
    settingsNav.addEventListener('click', () => {
      setTimeout(loadSignatureSettings, 100);
    });
  }
});

// ===== INITIALIZATION =====
fetchStats();
fetchProspects();
fetchActivity();
fetchRainmakerData();
fetchPendingPitches();

// Refresh every 30 seconds
refreshInterval = setInterval(() => {
  fetchStats();
  fetchProspects();
  fetchActivity();
  fetchRainmakerData();
  fetchPendingPitches();
}, 30000);

// Modal stub
function showModal(modalName) {
  alert('Modal system not implemented in Sovereign design yet. Feature: ' + modalName);
}

function closeModal(modalName) {
  // stub
}
