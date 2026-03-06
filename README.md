# Hunter Dashboard - Interactive Control Panel

## Overview

Completely rebuilt dashboard with full control over all Hunter Agent parameters. No more editing config files or code - everything is controllable from the UI.

**Access:** http://localhost:8081

---

## Features

### 📊 Pipeline Tab
- **Real-time Stats:** Total prospects, Tier A, Tier B, Engaged
- **State Cycle Progress:** Current state (CA/TX/FL...), day tracker, next state
- **Activity Log:** Recent actions, imports, outreach, engagements

### 👥 Prospects Tab
- **Full Prospect List:** All prospects with score, tier, status
- **Filters:** Status (New/Contacted/Engaged), Tier (A/B/All)
- **Bulk Actions:**
  - Select multiple prospects (checkbox)
  - Send outreach
  - Mark as engaged
  - Archive
- **Individual Actions:** View details, edit
- **Export:** Download as CSV

### 🔥 Engaged Tab
- **Engaged Leads Grid:** Hot leads ready for Rainmaker
- **Contact Cards:** Full details, contact info, key signals
- **Engagement tracking:** Date engaged, reply history

### 📈 Analytics Tab
- **Monthly Performance:** Imported, Tier A count, Contacted, Engaged
- **Goal Tracking:** 20 Tier A/month target
- **Conversion Metrics:** Contact-to-engaged rate

---

## Settings Panel (⚙️)

### 1. Buy-Box Settings
**Control prospect qualification criteria:**

- **Minimum Employees** (default: 15)
  - Companies below this are auto-rejected
  
- **Minimum Commercial Mix %** (default: 60)
  - Must have this % of commercial/industrial work
  
- **Auto-Reject Keywords**
  - Comma-separated list
  - Default: "$99 tune-up, financing available, homeowner, franchise"
  - If these appear, prospect is rejected

**Example:**
```
Minimum Employees: 20
Min Commercial Mix: 70%
Reject Keywords: residential, homeowner, franchise
```

---

### 2. Scoring Model
**Adjust the 100-point scoring system:**

| Category | Points | What It Measures |
|----------|--------|------------------|
| Revenue Proxy | 25 | 30+ employees |
| Commercial Mix | 20 | Hospital/industrial projects |
| Fleet Quality | 15 | Uniformed trucks, branded |
| Succession Risk | 15 | Owner 55+, no successor |
| Market Density | 10 | High-GDP metro |
| Project Sophistication | 10 | Union/bonded/gov contracts |
| Off-Market Probability | 5 | Outdated website |

**Live Validation:** Total must equal 100 points (turns red if not)

**Tier Thresholds:**
- **Tier A:** Score ≥ this value (default: 90)
  - Immediate handoff to Rainmaker
- **Tier B:** Score ≥ this value (default: 75)
  - Monitoring, potential future targets

**Example Custom Scoring:**
```
Revenue: 30 pts (emphasize size)
Commercial Mix: 25 pts (prioritize commercial)
Succession Risk: 20 pts (target retiring owners)
Others: 25 pts total
---
Tier A: 85+ (lower threshold)
Tier B: 70-84
```

---

### 3. Email Templates
**Customize outreach messaging:**

- **Sender Name**
  - How you identify yourself
  - Default: "Private Investment Group"

- **Subject Line**
  - Use variables: {company}, {owner}, {region}
  - Default: "Acquisition Inquiry: {company}"

- **Email Body**
  - Full template editor
  - Variables: {firstName}, {company}, {owner}, {region}, {senderName}
  - Default: SOP V3.0 "Soft Pass" template

**👁️ Preview Button:** See how email looks with sample data

**Example Customization:**
```
Sender: Capital Partners Group
Subject: {company} - Strategic Acquisition Opportunity
Body: 
{firstName},

Our firm is evaluating mechanical contractors in {region}.
Your operation matches our acquisition criteria.

Would you be open to a confidential discussion?

{senderName}
```

---

### 4. Advanced Settings

**State Cycle:**
- **Days Per State:** How long to focus on each state (default: 7)
- **State Rotation:** Comma-separated list
  - Default: CA,TX,FL,NY,IL,PA,GA,NC,OH,MI,VA,WA,AZ,MA,TN

**Monthly Targets:**
- **Tier A Goal/Month:** Target count (default: 20)
- **Hot Leads Goal/Month:** Engaged targets (default: 3)

**Slack Integration:**
- **Webhook URL:** For engagement alerts
- Get from: https://api.slack.com/messaging/webhooks

---

## Import CSV (📥)

**One-click import from Apollo:**

1. Click **📥 Import** button
2. **Drag & drop** Apollo CSV or browse to select
3. **Preview:** Shows file name, row count, size
4. Click **Import Prospects**
5. **Results:** Shows imported, Tier A, Tier B, rejected

**What happens during import:**
- ✅ Applies your buy-box settings
- ✅ Scores prospects with your scoring model
- ✅ Assigns tiers with your thresholds
- ✅ Deduplicates by company
- ✅ Updates dashboard automatically

---

## Bulk Actions

**Select multiple prospects** (checkbox) and:

### 📧 Send Outreach
- Sends your email template to all selected
- Marks as "Contacted"
- Logs to activity feed

### 🔥 Mark Engaged
- Changes status to "Engaged"
- Promotes to Tier A if needed
- Triggers Slack alert (if configured)

### 📦 Archive
- Removes from active pipeline
- Keeps in database for records

---

## Export (📤)

**Download prospects as CSV:**
- Click **Export CSV** button
- Includes: ID, Company, Owner, Location, Revenue, Score, Tier, Status, Contact
- Filename: `hunter-prospects-YYYY-MM-DD.csv`

**Use cases:**
- Share with buyers
- Backup data
- Import to CRM
- Analysis in Excel

---

## How Settings Work

### Save Flow
1. Edit settings in panel
2. Click **💾 Save Settings**
3. Settings saved to `data/settings.json`
4. Dashboard refreshes to apply changes
5. Next import/scoring uses new settings

### Persistence
- Settings persist across restarts
- Applied to all future imports
- Existing prospects keep their original scores
- Re-import to re-score with new settings

### Validation
- **Scoring must total 100 points**
- **Tier A threshold > Tier B threshold**
- **Invalid settings rejected**

---

## Real-Time Updates

Dashboard auto-refreshes every 30 seconds:
- ✅ New prospects appear immediately
- ✅ Status changes reflect
- ✅ Stats update
- ✅ Activity log refreshes

---

## Tabs Overview

| Tab | What You See | Actions |
|-----|--------------|---------|
| **Pipeline** | Stats, state cycle, activity | Monitor progress |
| **Prospects** | Full list, filters | Bulk actions, export |
| **Engaged** | Hot leads grid | Review for Rainmaker |
| **Analytics** | Monthly metrics, goals | Track performance |

---

## Tips & Tricks

### Quick Filtering
- Switch to **Tier A only** to see high-priority prospects
- Filter by **Status = New** to see who needs outreach
- **Engaged tab** for deal pipeline

### Custom Scoring Strategies

**Strategy 1: Size-Focused**
```
Revenue: 35 pts (prioritize large operations)
Commercial Mix: 25 pts
Succession: 20 pts
Others: 20 pts
→ Targets: Big players, higher LOI value
```

**Strategy 2: Succession-Focused**
```
Succession Risk: 30 pts (retiring owners)
Revenue: 20 pts
Commercial: 20 pts
Off-Market: 15 pts
Others: 15 pts
→ Targets: Ready-to-exit owners
```

**Strategy 3: Commercial-Pure**
```
Commercial Mix: 35 pts (only pure commercial)
Revenue: 25 pts
Market Density: 15 pts
Sophistication: 15 pts
Others: 10 pts
→ Targets: High-quality, no residential
```

### Email A/B Testing
1. Save default template
2. Test variation in Email panel
3. Use preview to compare
4. Run small batch with new template
5. Track reply rates
6. Keep winner

---

## Keyboard Shortcuts

- **Cmd/Ctrl + K** - Open settings
- **Cmd/Ctrl + I** - Import CSV
- **Cmd/Ctrl + E** - Export prospects
- **Esc** - Close modal

---

## API Endpoints (for integrations)

```
GET  /api/stats          - Pipeline stats
GET  /api/prospects      - All prospects
GET  /api/activity       - Activity log
GET  /api/settings       - Current settings
POST /api/settings       - Update settings
POST /api/bulk/:action   - Bulk actions (contact/engaged/archive)
POST /api/import         - CSV import
```

---

## What's Next

**Coming soon:**
- **Prospect detail modal:** Full edit form
- **Reply monitoring:** Auto-detect email replies
- **Rainmaker integration:** One-click handoff
- **Advanced analytics:** Conversion funnels, trends
- **Browser automation:** Auto-export from Apollo

---

## Settings File Location

`agents/hunter/data/settings.json`

**Can edit manually if needed, but dashboard is recommended.**

---

**Dashboard Status:** ✅ Production-Ready

All settings are live and active. Changes apply immediately to new imports.
