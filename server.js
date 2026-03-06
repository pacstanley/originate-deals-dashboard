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

// Session middleware - Fixed for Railway deployment
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // Disable secure cookies for Railway subdomain compatibility
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    sameSite: 'lax'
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
      apollo: {
        apiKey: process.env.APOLLO_API_KEY || '',
        creditLimit: 4000,
        monthlyUsage: 0
      },
      email: {
        smtp: {
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          user: process.env.EMAIL_USER || '',
          pass: process.env.EMAIL_PASS || ''
        }
      },
      targets: {
        tierALeads: 20,
        hotLeads: 3,
        loisQuarter: 1
      }
    };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2));
  }

  // 4-Agent System Files
  if (!fs.existsSync(SCOUT_QUEUE_FILE)) {
    fs.writeFileSync(SCOUT_QUEUE_FILE, JSON.stringify([], null, 2));
  }
  
  if (!fs.existsSync(QUALIFIER_PIPELINE_FILE)) {
    const defaultPipeline = {
      pending: [],
      qualified: [],
      archived: []
    };
    fs.writeFileSync(QUALIFIER_PIPELINE_FILE, JSON.stringify(defaultPipeline, null, 2));
  }
  
  if (!fs.existsSync(REAPER_ACTIVE_FILE)) {
    fs.writeFileSync(REAPER_ACTIVE_FILE, JSON.stringify([], null, 2));
  }
  
  if (!fs.existsSync(HOT_LEADS_FILE)) {
    fs.writeFileSync(HOT_LEADS_FILE, JSON.stringify([], null, 2));
  }
}

// Helper functions
function readJsonFile(filepath, defaultValue = []) {
  try {
    if (fs.existsSync(filepath)) {
      const data = fs.readFileSync(filepath, 'utf8');
      return JSON.parse(data);
    }
    return defaultValue;
  } catch (error) {
    console.error(`Error reading ${filepath}:`, error);
    return defaultValue;
  }
}

function writeJsonFile(filepath, data) {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error(`Error writing ${filepath}:`, error);
    return false;
  }
}

function addActivity(type, message, data = {}) {
  try {
    const activities = readJsonFile(ACTIVITY_FILE, []);
    const activity = {
      id: Date.now(),
      type,
      message,
      data,
      timestamp: new Date().toISOString()
    };
    activities.unshift(activity); // Add to beginning
    
    // Keep only last 100 activities
    if (activities.length > 100) {
      activities.splice(100);
    }
    
    writeJsonFile(ACTIVITY_FILE, activities);
  } catch (error) {
    console.error('Error adding activity:', error);
  }
}

initDataFiles();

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

// ===== DASHBOARD API ENDPOINTS =====

app.get('/api/stats', (req, res) => {
  try {
    const prospects = readJsonFile(PROSPECTS_FILE, []);
    const scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
    const qualifierPipeline = readJsonFile(QUALIFIER_PIPELINE_FILE, { pending: [], qualified: [], archived: [] });
    const reaperActive = readJsonFile(REAPER_ACTIVE_FILE, []);
    const hotLeads = readJsonFile(HOT_LEADS_FILE, []);
    
    const stats = {
      prospects: prospects.length,
      scout: {
        total: scoutQueue.length,
        pending: scoutQueue.filter(p => p.status === 'pending').length
      },
      qualifier: {
        total: qualifierPipeline.pending.length + qualifierPipeline.qualified.length + qualifierPipeline.archived.length,
        pending: qualifierPipeline.pending.length,
        qualified: qualifierPipeline.qualified.length,
        archived: qualifierPipeline.archived.length,
        tierA: qualifierPipeline.qualified.filter(p => p.tier === 'A').length,
        tierB: qualifierPipeline.qualified.filter(p => p.tier === 'B').length
      },
      reaper: {
        active: reaperActive.length,
        contacted: reaperActive.filter(p => p.status === 'contacted').length
      },
      hotLeads: hotLeads.length,
      lastUpdate: new Date().toISOString()
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// ===== SCOUT ENDPOINTS =====

app.get('/api/prospects', (req, res) => {
  try {
    const prospects = readJsonFile(PROSPECTS_FILE, []);
    const scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
    
    // Combine legacy prospects with scout queue
    const allProspects = [...prospects, ...scoutQueue];
    
    res.json(allProspects);
  } catch (error) {
    console.error('Error getting prospects:', error);
    res.status(500).json({ error: 'Failed to get prospects' });
  }
});

// ===== QUALIFIER ENDPOINTS =====

app.get('/api/activity', (req, res) => {
  try {
    const activities = readJsonFile(ACTIVITY_FILE, []);
    res.json(activities);
  } catch (error) {
    console.error('Error getting activity:', error);
    res.status(500).json({ error: 'Failed to get activity' });
  }
});

app.get('/api/settings', (req, res) => {
  try {
    const settings = readJsonFile(SETTINGS_FILE, {});
    res.json(settings);
  } catch (error) {
    console.error('Error getting settings:', error);
    res.status(500).json({ error: 'Failed to get settings' });
  }
});

app.post('/api/settings', (req, res) => {
  try {
    const settings = req.body;
    
    if (writeJsonFile(SETTINGS_FILE, settings)) {
      addActivity('settings', 'System settings updated');
      res.json({ success: true });
    } else {
      res.status(500).json({ error: 'Failed to save settings' });
    }
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// CSV Upload endpoint
app.post('/api/upload-prospects', upload.single('csvFile'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const prospects = [];
  const csvPath = req.file.path;

  fs.createReadStream(csvPath)
    .pipe(csv())
    .on('data', (row) => {
      // Map CSV columns to prospect object
      const prospect = {
        id: Date.now() + Math.random(),
        company: row['Company Name'] || row.company || '',
        contact: row['Contact Name'] || row.contact || '',
        title: row['Title'] || row.title || '',
        email: row['Email'] || row.email || '',
        phone: row['Phone'] || row.phone || '',
        location: row['Location'] || row.location || '',
        revenue: row['Revenue'] || row.revenue || '',
        employees: row['Employees'] || row.employees || '',
        industry: row['Industry'] || row.industry || '',
        status: 'new',
        source: 'csv_upload',
        timestamp: new Date().toISOString()
      };
      
      // Only add if company name exists
      if (prospect.company.trim()) {
        prospects.push(prospect);
      }
    })
    .on('end', () => {
      try {
        // Add to scout queue instead of legacy prospects
        const scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
        scoutQueue.push(...prospects);
        
        if (writeJsonFile(SCOUT_QUEUE_FILE, scoutQueue)) {
          addActivity('upload', `Uploaded ${prospects.length} prospects from CSV`, { count: prospects.length });
          res.json({ 
            success: true, 
            message: `Successfully uploaded ${prospects.length} prospects`,
            count: prospects.length 
          });
        } else {
          res.status(500).json({ error: 'Failed to save prospects' });
        }
        
        // Clean up temp file
        fs.unlinkSync(csvPath);
      } catch (error) {
        console.error('Error processing CSV:', error);
        res.status(500).json({ error: 'Failed to process CSV file' });
        // Clean up temp file
        fs.unlinkSync(csvPath);
      }
    })
    .on('error', (error) => {
      console.error('CSV parsing error:', error);
      res.status(500).json({ error: 'Failed to parse CSV file' });
      // Clean up temp file
      fs.unlinkSync(csvPath);
    });
});

// Manual prospect addition
app.post('/api/prospects', (req, res) => {
  try {
    const prospect = {
      id: Date.now(),
      ...req.body,
      status: 'new',
      source: 'manual',
      timestamp: new Date().toISOString()
    };
    
    const scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
    scoutQueue.push(prospect);
    
    if (writeJsonFile(SCOUT_QUEUE_FILE, scoutQueue)) {
      addActivity('add', `Manually added prospect: ${prospect.company}`);
      res.json({ success: true, prospect });
    } else {
      res.status(500).json({ error: 'Failed to save prospect' });
    }
  } catch (error) {
    console.error('Error adding prospect:', error);
    res.status(500).json({ error: 'Failed to add prospect' });
  }
});

// Delete prospect
app.delete('/api/prospects/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    // Check scout queue first
    let scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
    const scoutIndex = scoutQueue.findIndex(p => p.id === id);
    
    if (scoutIndex !== -1) {
      const deleted = scoutQueue.splice(scoutIndex, 1)[0];
      writeJsonFile(SCOUT_QUEUE_FILE, scoutQueue);
      addActivity('delete', `Deleted prospect: ${deleted.company}`);
      return res.json({ success: true });
    }
    
    // Check legacy prospects
    let prospects = readJsonFile(PROSPECTS_FILE, []);
    const prospectIndex = prospects.findIndex(p => p.id === id);
    
    if (prospectIndex !== -1) {
      const deleted = prospects.splice(prospectIndex, 1)[0];
      writeJsonFile(PROSPECTS_FILE, prospects);
      addActivity('delete', `Deleted prospect: ${deleted.company}`);
      return res.json({ success: true });
    }
    
    res.status(404).json({ error: 'Prospect not found' });
  } catch (error) {
    console.error('Error deleting prospect:', error);
    res.status(500).json({ error: 'Failed to delete prospect' });
  }
});

// ===== 4-AGENT SYSTEM ENDPOINTS =====

// Scout Agent endpoints
app.get('/api/scout/queue', (req, res) => {
  try {
    const scoutQueue = readJsonFile(SCOUT_QUEUE_FILE, []);
    res.json(scoutQueue);
  } catch (error) {
    console.error('Error getting scout queue:', error);
    res.status(500).json({ error: 'Failed to get scout queue' });
  }
});

// Qualifier Agent endpoints  
app.get('/api/qualifier/pipeline', (req, res) => {
  try {
    const pipeline = readJsonFile(QUALIFIER_PIPELINE_FILE, { pending: [], qualified: [], archived: [] });
    res.json(pipeline);
  } catch (error) {
    console.error('Error getting qualifier pipeline:', error);
    res.status(500).json({ error: 'Failed to get qualifier pipeline' });
  }
});

// Reaper Agent endpoints
app.get('/api/reaper/active', (req, res) => {
  try {
    const active = readJsonFile(REAPER_ACTIVE_FILE, []);
    res.json(active);
  } catch (error) {
    console.error('Error getting reaper active:', error);
    res.status(500).json({ error: 'Failed to get reaper active' });
  }
});

// Hot leads endpoint
app.get('/api/hot-leads', (req, res) => {
  try {
    const hotLeads = readJsonFile(HOT_LEADS_FILE, []);
    res.json(hotLeads);
  } catch (error) {
    console.error('Error getting hot leads:', error);
    res.status(500).json({ error: 'Failed to get hot leads' });
  }
});

// ===== RAINMAKER ENDPOINTS =====

app.get('/api/rainmaker/buyers', (req, res) => {
  try {
    const buyerDbPath = path.join(__dirname, '../rainmaker/buyer-database.json');
    const buyers = readJsonFile(buyerDbPath, []);
    res.json(buyers);
  } catch (error) {
    res.json([]);
  }
});

app.get('/api/rainmaker/territories', (req, res) => {
  try {
    const dealsPath = path.join(__dirname, '../rainmaker/active-deals.json');
    const deals = readJsonFile(dealsPath, []);
    
    const territories = deals.filter(deal => deal.status === 'sold').map(deal => ({
      territory: deal.territory,
      buyer: deal.buyerName,
      mrr: deal.mrr || 10000,
      dateSold: deal.dateSold
    }));
    
    res.json(territories);
  } catch (error) {
    res.json([]);
  }
});

app.get('/api/rainmaker/outreach', (req, res) => {
  try {
    const outreachPath = path.join(__dirname, '../rainmaker/outreach-log.json');
    const outreach = readJsonFile(outreachPath, []);
    res.json(outreach);
  } catch (error) {
    res.json([]);
  }
});

app.get('/api/rainmaker/kpis', (req, res) => {
  try {
    const dealsPath = path.join(__dirname, '../rainmaker/active-deals.json');
    const deals = readJsonFile(dealsPath, []);
    
    const soldTerritories = deals.filter(deal => deal.status === 'sold');
    const mrr = soldTerritories.reduce((sum, deal) => sum + (deal.mrr || 10000), 0);
    const arr = mrr * 12;
    
    const outreachPath = path.join(__dirname, '../rainmaker/outreach-log.json');
    const outreach = readJsonFile(outreachPath, []);
    
    const kpis = {
      mrr,
      arr,
      territoriesSold: soldTerritories.length,
      pitchesSent: outreach.length
    };
    
    res.json(kpis);
  } catch (error) {
    res.json({ mrr: 0, arr: 0, territoriesSold: 0, pitchesSent: 0 });
  }
});

app.get('/api/rainmaker/pending-pitches', (req, res) => {
  try {
    const pitchesPath = path.join(__dirname, '../rainmaker/pitches-to-send.json');
    const pitches = readJsonFile(pitchesPath, []);
    res.json(pitches);
  } catch (error) {
    res.json([]);
  }
});

app.get('/api/rainmaker/deals', (req, res) => {
  try {
    const dealsPath = path.join(__dirname, '../rainmaker/active-deals.json');
    const deals = readJsonFile(dealsPath, []);
    res.json(deals);
  } catch (error) {
    res.json([]);
  }
});

// Agent execution endpoints
app.post('/api/agents/:agentName/run', (req, res) => {
  const { agentName } = req.params;
  const validAgents = ['scout', 'qualifier', 'reaper', 'manager'];
  
  if (!validAgents.includes(agentName)) {
    return res.status(400).json({ error: 'Invalid agent name' });
  }
  
  try {
    addActivity('agent', `${agentName.charAt(0).toUpperCase() + agentName.slice(1)} Agent executed manually`);
    
    res.json({ 
      success: true, 
      message: `${agentName.charAt(0).toUpperCase() + agentName.slice(1)} Agent execution started`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error(`Error running ${agentName} agent:`, error);
    res.status(500).json({ error: `Failed to run ${agentName} agent` });
  }
});

// State management for Scout Agent
app.get('/api/scout/state', (req, res) => {
  try {
    const state = readJsonFile(STATE_FILE, {});
    res.json(state);
  } catch (error) {
    console.error('Error getting scout state:', error);
    res.status(500).json({ error: 'Failed to get scout state' });
  }
});

app.post('/api/scout/state', (req, res) => {
  try {
    const state = req.body;
    if (writeJsonFile(STATE_FILE, state)) {
      addActivity('state', `Scout state updated: ${state.currentState}`);
      res.json({ success: true });
    } else {
      res.status(500).json({ error: 'Failed to save state' });
    }
  } catch (error) {
    console.error('Error saving scout state:', error);
    res.status(500).json({ error: 'Failed to save scout state' });
  }
});

// ===== SETTINGS ENDPOINTS =====

app.get('/api/settings/signature', (req, res) => {
  try {
    const sigPath = path.join(__dirname, '../config-signature.json');
    const signature = readJsonFile(sigPath, { name: '', company: '', website: '' });
    res.json(signature);
  } catch (error) {
    res.json({ name: '', company: '', website: '' });
  }
});

app.post('/api/settings/signature', (req, res) => {
  try {
    const sigPath = path.join(__dirname, '../config-signature.json');
    const signature = req.body;
    
    if (writeJsonFile(sigPath, signature)) {
      addActivity('settings', 'Email signature updated');
      res.json({ success: true });
    } else {
      res.status(500).json({ error: 'Failed to save signature' });
    }
  } catch (error) {
    console.error('Error saving signature:', error);
    res.status(500).json({ error: 'Failed to save signature' });
  }
});

// ===== SERVER STARTUP =====

app.listen(PORT, () => {
  console.log(`🚀 Originate Deals Dashboard running on port ${PORT}`);
  console.log(`📊 Auth: ${AUTH_USERNAME} / ${AUTH_PASSWORD ? '[PROTECTED]' : '[DEFAULT]'}`);
  console.log(`🔐 Session: ${SESSION_SECRET ? '[CONFIGURED]' : '[DEFAULT]'}`);
});