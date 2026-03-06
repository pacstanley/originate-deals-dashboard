const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const csv = require('csv-parser');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 8081;

// Auth credentials
const AUTH_USERNAME = process.env.AUTH_USERNAME || 'admin';
const AUTH_PASSWORD = process.env.AUTH_PASSWORD || 'changeme';
const SESSION_SECRET = process.env.SESSION_SECRET || 'originate-deals-secret-change-in-production';

// Session middleware
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Auth middleware
function requireAuth(req, res, next) {
  if (req.session.authenticated) {
    return next();
  }
  
  // For API requests, return 401
  if (req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  // For page requests, redirect to login
  res.redirect('/login.html');
}

// Public routes (no auth needed)
const publicPaths = ['/login', '/logout', '/login.html', '/auth/status'];

// Check auth for all routes except public ones
app.use((req, res, next) => {
  // Allow public paths
  if (publicPaths.some(p => req.path === p)) {
    return next();
  }
  
  // Require auth for everything else
  requireAuth(req, res, next);
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, '../data');

// 4-Agent System Files
const SCOUT_QUEUE_FILE = path.join(DATA_DIR, 'scout-queue.json');
const QUALIFIER_PIPELINE_FILE = path.join(DATA_DIR, 'qualifier-pipeline.json');
const REAPER_ACTIVE_FILE = path.join(DATA_DIR, 'reaper-active.json');
const HOT_LEADS_FILE = path.join(DATA_DIR, 'hot-leads.json');

// Legacy/Shared Files
const PROSPECTS_FILE = path.join(DATA_DIR, 'prospects.json'); // Legacy - now use scout-queue
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const ACTIVITY_FILE = path.join(DATA_DIR, 'activity.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

// Multer for CSV uploads
const upload = multer({ dest: '/tmp/' });

// Initialize files
function initDataFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  if (!fs.existsSync(PROSPECTS_FILE)) {
    fs.writeFileSync(PROSPECTS_FILE, JSON.stringify([], null, 2));
  }
  
  if (!fs.existsSync(STATE_FILE)) {
    const defaultState = {
      currentState: 'CA',
      currentDay: 1,
      daysPerState: 7,
      states: ['CA', 'TX', 'FL', 'NY', 'IL', 'PA', 'GA', 'NC', 'OH', 'MI', 'VA', 'WA', 'AZ', 'MA', 'TN'],
      lastUpdate: new Date().toISOString()
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(defaultState, null, 2));
  }
  
  if (!fs.existsSync(ACTIVITY_FILE)) {
    fs.writeFileSync(ACTIVITY_FILE, JSON.stringify([], null, 2));
  }
  
  if (!fs.existsSync(SETTINGS_FILE)) {
    const defaultSettings = {
      buyBox: {
        minEmployees: 15,
        minCommercialMix: 60,
        rejectKeywords: ['$99 tune-up', 'financing available', 'homeowner', 'franchise']
      },
      scoring: {
        revenue: 25,
        commercial: 20,
        fleet: 15,
        succession: 15,
        market: 10,
        sophistication: 10,
        offmarket: 5,
        tierAThreshold: 90,
        tierBThreshold: 75
      },
      email: {
        senderName: 'Private Investment Group',
        subject: 'Acquisition Inquiry: {company}',
        body: `{firstName},

I am conducting research for a private investment group looking to acquire one commercial mechanical platform in {region} this quarter.

Based on your project portfolio and fleet size, you fit the buy-box.

We are not brokers.

Are you the right person to speak with regarding a potential exit, or should I contact your CFO?

Best,
{senderName}`
      },
      stateCycle: {
        daysPerState: 7,
        states: ['CA', 'TX', 'FL', 'NY', 'IL', 'PA', 'GA', 'NC', 'OH', 'MI', 'VA', 'WA', 'AZ', 'MA', 'TN']
      },
      targets: {
        tierAGoal: 20,
        hotLeadsGoal: 3
      },
      slack: {
        webhookUrl: ''
      }
    };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2));
  }
}

initDataFiles();

function loadJSON(file, defaultValue = []) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return defaultValue;
  }
}

function saveJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function logActivity(action, target, details = '') {
  const activity = loadJSON(ACTIVITY_FILE);
  activity.unshift({
    time: new Date().toISOString(),
    action,
    target,
    details
  });
  saveJSON(ACTIVITY_FILE, activity.slice(0, 50));
}

function calculateStats(prospects) {
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const monthProspects = prospects.filter(p => p.createdDate?.startsWith(thisMonth));
  
  return {
    pipeline: {
      raw: prospects.length,
      qualified: prospects.filter(p => p.tier === 'A' || p.tier === 'B').length,
      tierA: prospects.filter(p => p.tier === 'A').length,
      tierB: prospects.filter(p => p.tier === 'B').length,
      engaged: prospects.filter(p => p.status === 'Engaged').length
    },
    analytics: {
      monthImported: monthProspects.length,
      monthContacted: prospects.filter(p => p.lastContact?.startsWith(thisMonth)).length,
      monthEngaged: prospects.filter(p => p.engagedDate?.startsWith(thisMonth)).length
    }
  };
}

// ===== AUTH ENDPOINTS =====

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  
  if (username === AUTH_USERNAME && password === AUTH_PASSWORD) {
    req.session.authenticated = true;
    req.session.username = username;
    res.json({ success: true, redirect: '/' });
  } else {
    res.status(401).json({ success: false, error: 'Invalid credentials' });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/auth/status', (req, res) => {
  res.json({ authenticated: !!req.session.authenticated });
});

// ===== API ENDPOINTS =====

app.get('/api/stats', (req, res) => {
  // 4-Agent System Stats
  const scoutQueue = loadJSON(SCOUT_QUEUE_FILE, []);
  const qualifiedPipeline = loadJSON(QUALIFIER_PIPELINE_FILE, []);
  const reaperActive = loadJSON(REAPER_ACTIVE_FILE, []);
  const hotLeads = loadJSON(HOT_LEADS_FILE, []);
  const scoutState = loadJSON(path.join(DATA_DIR, 'scout-state.json'), {});
  
  const tierA = qualifiedPipeline.filter(p => p.tier === 'A').length;
  const tierB = qualifiedPipeline.filter(p => p.tier === 'B').length;
  const enriched = qualifiedPipeline.filter(p => p.contacts && p.contacts.length > 0).length;
  
  res.json({
    pipeline: {
      raw: scoutQueue.length,
      qualified: qualifiedPipeline.length,
      tierA: tierA,
      tierB: tierB,
      enriched: enriched,
      engaged: hotLeads.length
    },
    analytics: {
      monthImported: scoutQueue.length,
      monthContacted: reaperActive.length,
      monthEngaged: hotLeads.length
    },
    stateCycle: {
      current: scoutState.currentState || 'CA',
      day: Math.floor((Date.now() - new Date(scoutState.stateStartDate || Date.now())) / (1000 * 60 * 60 * 24)),
      total: 7,
      next: scoutState.currentState || 'TX'
    }
  });
});

app.get('/api/prospects', (req, res) => {
  // 4-Agent System: Combine all stages
  const scoutQueue = loadJSON(SCOUT_QUEUE_FILE, []);
  const qualifiedPipeline = loadJSON(QUALIFIER_PIPELINE_FILE, []);
  const reaperActive = loadJSON(REAPER_ACTIVE_FILE, []);
  const hotLeads = loadJSON(HOT_LEADS_FILE, []);
  
  // Return all leads with their current stage
  const allLeads = [
    ...scoutQueue.map(l => ({ ...l, stage: 'scout' })),
    ...qualifiedPipeline.map(l => ({ ...l, stage: 'qualified' })),
    ...reaperActive.map(l => ({ ...l, stage: 'outreach' })),
    ...hotLeads.map(l => ({ ...l, stage: 'hot' }))
  ];
  
  res.json(allLeads);
});

app.get('/api/activity', (req, res) => {
  const activity = loadJSON(ACTIVITY_FILE);
  res.json(activity);
});

// ===== SETTINGS =====

app.get('/api/settings', (req, res) => {
  const settings = loadJSON(SETTINGS_FILE);
  res.json(settings);
});

app.post('/api/settings', (req, res) => {
  const settings = req.body;
  
  // Validate total scoring = 100
  const total = settings.scoring.revenue + settings.scoring.commercial + 
                settings.scoring.fleet + settings.scoring.succession +
                settings.scoring.market + settings.scoring.sophistication +
                settings.scoring.offmarket;
  
  if (total !== 100) {
    return res.status(400).json({ error: `Scoring must total 100 points (current: ${total})` });
  }
  
  // Save settings
  saveJSON(SETTINGS_FILE, settings);
  
  // Update state cycle if changed
  const state = loadJSON(STATE_FILE);
  if (settings.stateCycle.daysPerState !== state.daysPerState ||
      JSON.stringify(settings.stateCycle.states) !== JSON.stringify(state.states)) {
    state.daysPerState = settings.stateCycle.daysPerState;
    state.states = settings.stateCycle.states;
    saveJSON(STATE_FILE, state);
  }
  
  logActivity('Settings Updated', 'Dashboard', 'Configuration changed');
  
  res.json({ success: true });
});

// ===== BULK ACTIONS =====

app.post('/api/bulk/:action', (req, res) => {
  const { action } = req.params;
  const { ids } = req.body;
  
  const prospects = loadJSON(PROSPECTS_FILE);
  let updated = 0;
  
  ids.forEach(id => {
    const prospect = prospects.find(p => p.id === id);
    if (!prospect) return;
    
    switch (action) {
      case 'contact':
        if (prospect.status === 'New') {
          prospect.status = 'Contacted';
          prospect.lastContact = new Date().toISOString();
          updated++;
        }
        break;
      case 'engaged':
        prospect.status = 'Engaged';
        prospect.engagedDate = new Date().toISOString();
        if (prospect.tier === 'B') prospect.tier = 'A';
        updated++;
        break;
      case 'archive':
        prospect.tier = 'Archive';
        updated++;
        break;
    }
  });
  
  saveJSON(PROSPECTS_FILE, prospects);
  logActivity(`Bulk ${action}`, `${updated} prospects`, `${ids.length} selected`);
  
  res.json({ success: true, updated });
});

// ===== CSV IMPORT =====

app.post('/api/import', upload.single('csv'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  const prospects = loadJSON(PROSPECTS_FILE);
  const settings = loadJSON(SETTINGS_FILE);
  const existingCompanies = new Set(prospects.map(p => p.company.toLowerCase()));
  
  const rows = [];
  
  // Parse CSV
  fs.createReadStream(req.file.path)
    .pipe(csv())
    .on('data', (row) => rows.push(row))
    .on('end', () => {
      // Delete temp file
      fs.unlinkSync(req.file.path);
      
      let imported = 0;
      let rejected = 0;
      let tierACount = 0;
      let tierBCount = 0;
      
      rows.forEach(row => {
        const company = row['Company Name'];
        if (!company || existingCompanies.has(company.toLowerCase())) {
          rejected++;
          return;
        }
        
        // Basic validation
        const employees = parseInt(row['# Employees']) || 0;
        if (employees < settings.buyBox.minEmployees) {
          rejected++;
          return;
        }
        
        // Score prospect (simplified)
        let score = 50; // Base score
        if (employees >= 30) score += settings.scoring.revenue;
        if (employees >= 15) score += settings.scoring.fleet;
        
        const keywords = (row.Keywords || '').toLowerCase();
        if (keywords.includes('commercial')) score += settings.scoring.commercial;
        
        const tier = score >= settings.scoring.tierAThreshold ? 'A' :
                     score >= settings.scoring.tierBThreshold ? 'B' : 'Archive';
        
        if (tier === 'Archive') {
          rejected++;
          return;
        }
        
        const state = row['Company State'] || 'XX';
        const zip = (row['Company Address'] || '').match(/\d{5}/)?.[0] || '00000';
        
        const prospect = {
          id: `H-${state}-${zip}-${String(prospects.length + imported + 1).padStart(2, '0')}`,
          company: company,
          location: `${row['Company City'] || ''}, ${state}`,
          state: state,
          zip: zip,
          revenue: (employees * 0.1).toFixed(1),
          revenueBasis: `${employees} employees`,
          commercialMix: 70,
          owner: `${row['First Name']} ${row['Last Name']}`,
          ownerAge: 'Unknown',
          contact: {
            email: row.Email,
            phone: row['Mobile Phone'] || row['Corporate Phone'] || null
          },
          score: score,
          tier: tier,
          keySignal: row.Title || 'Unknown',
          status: 'New',
          leakRisk: 'Low',
          website: row.Website || null,
          createdDate: new Date().toISOString(),
          source: 'CSV Import',
          notes: ''
        };
        
        prospects.push(prospect);
        imported++;
        
        if (tier === 'A') tierACount++;
        else tierBCount++;
      });
      
      saveJSON(PROSPECTS_FILE, prospects);
      logActivity('CSV Import', `${imported} prospects`, `Tier A: ${tierACount}, Tier B: ${tierBCount}`);
      
      res.json({ 
        success: true, 
        imported, 
        rejected, 
        tierACount, 
        tierBCount 
      });
    })
    .on('error', (err) => {
      fs.unlinkSync(req.file.path);
      res.status(500).json({ error: err.message });
    });
});

// ===== AGENT EXECUTION =====

const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Run Scout Agent
app.post('/api/scout/run', async (req, res) => {
  try {
    const scoutScript = path.join(__dirname, '../scout/auto-scout-v2.js');
    
    // Run the scout agent
    const { stdout, stderr } = await execPromise(`node "${scoutScript}" search`, {
      cwd: path.join(__dirname, '..'),
      timeout: 60000 // 60 second timeout
    });
    
    // Parse output to extract stats
    const lines = stdout.split('\n');
    const foundLine = lines.find(l => l.includes('Found') || l.includes('companies'));
    const stateLine = lines.find(l => l.includes('Current state:'));
    
    let found = 0;
    let state = 'N/A';
    
    if (foundLine) {
      const match = foundLine.match(/(\d+)\s+companies/i);
      if (match) found = parseInt(match[1]);
    }
    
    if (stateLine) {
      const match = stateLine.match(/Current state:\s+([A-Z]{2})/);
      if (match) state = match[1];
    }
    
    res.json({
      success: true,
      message: 'Scout Agent completed successfully',
      found,
      state,
      output: stdout
    });
    
  } catch (err) {
    console.error('Scout Agent error:', err);
    res.status(500).json({
      success: false,
      error: err.message,
      stderr: err.stderr
    });
  }
});

// ===== RAINMAKER API ENDPOINTS =====

const RAINMAKER_DIR = path.join(__dirname, '../rainmaker');
const BUYER_DATABASE_FILE = path.join(RAINMAKER_DIR, 'buyer-database.json');
const TERRITORIES_FILE = path.join(RAINMAKER_DIR, 'territories.json');
const OUTREACH_LOG_FILE = path.join(RAINMAKER_DIR, 'outreach-log.json');
const RAINMAKER_KPIS_FILE = path.join(RAINMAKER_DIR, 'kpis.json');

app.get('/api/rainmaker/buyers', (req, res) => {
  const buyers = loadJSON(BUYER_DATABASE_FILE) || { buyers: [] };
  res.json(buyers);
});

app.get('/api/rainmaker/territories', (req, res) => {
  const territories = loadJSON(TERRITORIES_FILE) || { sold: {}, metadata: {} };
  res.json(territories);
});

app.get('/api/rainmaker/outreach', (req, res) => {
  const outreach = loadJSON(OUTREACH_LOG_FILE) || { pitches: [], metadata: {} };
  res.json(outreach);
});

app.get('/api/rainmaker/kpis', (req, res) => {
  const kpis = loadJSON(RAINMAKER_KPIS_FILE) || { snapshots: [], metadata: {} };
  res.json(kpis);
});

// Email Sender Endpoints
const PITCHES_TO_SEND_FILE = path.join(RAINMAKER_DIR, 'pitches-to-send.json');
const ACTIVE_DEALS_FILE = path.join(RAINMAKER_DIR, 'active-deals.json');

app.get('/api/rainmaker/pending-pitches', (req, res) => {
  const pitchesData = loadJSON(PITCHES_TO_SEND_FILE) || { pitches: [], generatedAt: null };
  res.json(pitchesData);
});

app.get('/api/rainmaker/deals', (req, res) => {
  const dealsData = loadJSON(ACTIVE_DEALS_FILE) || { deals: [], lastUpdated: null };
  res.json(dealsData);
});

app.post('/api/rainmaker/deals/update-stage', (req, res) => {
  try {
    const { dealId, newStage, note } = req.body;
    
    const dealsData = loadJSON(ACTIVE_DEALS_FILE) || { deals: [], lastUpdated: null };
    const deal = dealsData.deals.find(d => d.id === dealId);
    
    if (!deal) {
      return res.status(404).json({ success: false, error: 'Deal not found' });
    }
    
    // Update stage
    deal.stage = newStage;
    deal.lastContact = new Date().toISOString();
    
    // Add timeline entry
    if (!deal.timeline) deal.timeline = [];
    deal.timeline.push({
      date: new Date().toISOString(),
      stage: newStage,
      note: note || null
    });
    
    // Update next step based on stage
    const nextSteps = {
      'pitched': 'Wait for reply',
      'replied': 'Book discovery call',
      'call-booked': 'Prepare call deck',
      'discovery': 'Send NDA + Fee Agreement',
      'nda-sent': 'Follow up on signatures',
      'terms': 'Finalize territory scope',
      'closing': 'Execute contract'
    };
    deal.nextStep = nextSteps[newStage] || 'Follow up';
    
    dealsData.lastUpdated = new Date().toISOString();
    saveJSON(ACTIVE_DEALS_FILE, dealsData);
    
    res.json({ success: true, deal });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/rainmaker/send', async (req, res) => {
  try {
    const emailSenderScript = path.join(RAINMAKER_DIR, 'email-sender.js');
    
    // Run dry-run send
    const { stdout, stderr } = await execPromise(`node "${emailSenderScript}" send`, {
      cwd: RAINMAKER_DIR,
      timeout: 30000
    });
    
    res.json({
      success: true,
      message: 'Dry run completed',
      output: stdout,
      dryRun: true
    });
    
  } catch (err) {
    console.error('Email sender (dry-run) error:', err);
    res.status(500).json({
      success: false,
      error: err.message,
      stderr: err.stderr
    });
  }
});

app.post('/api/rainmaker/send-live', async (req, res) => {
  try {
    const emailSenderScript = path.join(RAINMAKER_DIR, 'email-sender.js');
    
    // Run live send (uses --live flag)
    const { stdout, stderr } = await execPromise(`echo "yes" | node "${emailSenderScript}" send --live`, {
      cwd: RAINMAKER_DIR,
      timeout: 60000,
      shell: '/bin/bash'
    });
    
    res.json({
      success: true,
      message: 'Emails sent successfully',
      output: stdout,
      dryRun: false
    });
    
  } catch (err) {
    console.error('Email sender (live) error:', err);
    res.status(500).json({
      success: false,
      error: err.message,
      stderr: err.stderr
    });
  }
});

// Settings Endpoints
const SIGNATURE_CONFIG_FILE = path.join(__dirname, '..', 'config-signature.json');

app.get('/api/settings/signature', (req, res) => {
  const signatureConfig = loadJSON(SIGNATURE_CONFIG_FILE) || {
    signature: {
      name: 'Your Name',
      title: 'Partner',
      company: 'Originate Deals',
      website: 'originatedeals.com',
      email: null,
      phone: null,
      linkedin: null
    }
  };
  res.json(signatureConfig.signature);
});

app.post('/api/settings/signature', (req, res) => {
  try {
    const { name, title, company, website, email, phone, linkedin } = req.body;
    
    // Validate required fields
    if (!name || !title || !company || !website) {
      return res.status(400).json({
        success: false,
        error: 'Name, title, company, and website are required'
      });
    }
    
    const signature = {
      name,
      title,
      company,
      website,
      email: email || null,
      phone: phone || null,
      linkedin: linkedin || null
    };
    
    // Build text signature
    const signatureText = `\n\n${name}\n${title}\n${company}\n${website}`;
    
    // Build HTML signature
    const signatureHtml = `<div style='font-family: Arial, sans-serif; font-size: 13px; color: #333; margin-top: 20px;'><div style='font-weight: 600; color: #000;'>${name}</div><div style='color: #666; margin-top: 2px;'>${title}</div><div style='color: #C8A96E; font-weight: 500; margin-top: 4px;'>${company}</div><div style='color: #666; margin-top: 6px; font-size: 12px;'><a href='https://${website}' style='color: #C8A96E; text-decoration: none;'>${website}</a></div></div>`;
    
    const config = {
      signature,
      signatureHtml,
      signatureText
    };
    
    saveJSON(SIGNATURE_CONFIG_FILE, config);
    
    res.json({
      success: true,
      signature
    });
    
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`🎯 Originate Deals Dashboard running at http://localhost:${PORT}`);
});
