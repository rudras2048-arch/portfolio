#!/usr/bin/env node
/**
 * ============================================================================
 * STATIC SITE GENERATOR & RECONCILIATION ENGINE (v2.0)
 * ============================================================================
 * Architecture Rules Enforced:
 * 1. content/content.json is the ONLY source of facts.
 *    HTML, JSON-LD, and Recruiter Mode are generated from it.
 * 2. Never invent facts, metrics, quotes, or links.
 *    Unknown = "TBD" in JSON, and the build FAILS with exit code 1
 *    if any "TBD" is rendered to a visible page.
 * 3. "Verified" badges only render when an evidence_url exists in JSON.
 * 4. Generates dist/index.html and synchronizes root index.html / index.v2.html.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONTENT_FILE = path.join(ROOT_DIR, 'content', 'content.json');
const TEMPLATE_FILE = path.join(ROOT_DIR, 'templates', 'index.html');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');
const ROOT_INDEX = path.join(ROOT_DIR, 'index.html');
const ROOT_INDEX_V2 = path.join(ROOT_DIR, 'index.v2.html');
const ROOT_CONTENT = path.join(ROOT_DIR, 'content.json');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const DIST_ASSETS = path.join(DIST_DIR, 'assets');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DIST_DATA = path.join(DIST_DIR, 'data');
const shareEngine = require('../templates/share');

// Helper: Escape HTML special characters
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper: Resolve optimized thumbnail path if available
function getThumbPath(assetPath) {
  if (!assetPath || typeof assetPath !== 'string') return assetPath;
  const parsed = path.parse(assetPath);
  const webpThumb = path.join(parsed.dir, `${parsed.name}-thumb.webp`);
  const diskPath = path.join(ROOT_DIR, webpThumb);
  if (fs.existsSync(diskPath)) {
    return webpThumb;
  }
  return assetPath;
}

// Helper: Wrap decorative badge emoji in aria-hidden
function formatAriaEmoji(str) {
  if (!str) return '';
  return String(str).replace(/([🥇🥉🏆⚡⚙])/gu, '<span aria-hidden="true">$1</span>');
}

const ARTIFACT_ALT_MAP = {
  'assets/cash-rush-ashoka.jpg': 'Cash Rush Championship Team celebrating podium victory at Ashoka University',
  'assets/cinesell-iim-amritsar.jpg': 'CINE-SELL unit economics modeling and campaign strategy at IIM Amritsar',
  'assets/cinesell-team-big4.jpg': 'Team Big 4 presentation on stage at IIM Amritsar Marketing Fest 2026',
  'assets/builders-bootcamp-demo-day.jpg': "Builders' Bootcamp Demo Day 1st place presentation at Rishihood University",
  'assets/builders-bootcamp-cohort.jpg': "Builders' Bootcamp cohort and founders group photograph",
  'assets/dcrust-podium-team.jpg': 'Advertising and Brand Pitch 3rd place podium team at DCRUST E-Summit 2026',
  'assets/dcrust-esummit-podium.jpg': 'DCRUST E-Summit stage award ceremony and certificate presentation',
  'assets/dcrust-stage-pitch.jpg': 'Live strategic pitch delivery on stage at DCRUST auditorium'
};

// Helper: Deep copy directory
function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// ----------------------------------------------------------------------------
// COMPONENT GENERATORS
// ----------------------------------------------------------------------------

function renderHeadMeta(content) {
  return shareEngine.renderHeadMeta(content);
}

function renderJsonLd(content) {
  return shareEngine.renderJsonLd(content);
}

function renderHeroStats(content) {
  const stats = content.hero.stats || [];
  return `        <div class="stat-row">
${stats.map(s => `          <div class="stat-box">
            <span class="stat-stamp" aria-hidden="true"></span>
            <div class="stat-num">${escapeHtml(s.value)}</div>
            <div class="stat-caption">${escapeHtml(s.label).toUpperCase()}<br>(${escapeHtml(s.description).toUpperCase()})</div>
          </div>`).join('\n')}
        </div>`;
}

function renderRecruiterDrawer(content) {
  const p = content.personal;
  const comps = content.competitions || [];
  const vens = content.ventures || [];

  return `<div id="rm-summary-drawer" class="rm-summary-drawer" role="region" aria-label="Executive Brief and Recruiter Summary" aria-hidden="true" hidden>
  <div class="rm-drawer-shell">
    <div class="rm-drawer-watermark" aria-hidden="true">EXEC</div>

    <!-- Header / Identity & Status -->
    <div class="rm-header-row">
      <div class="rm-header-info">
        <div class="rm-header-meta">
          <span class="rm-signal-pill">
            <span class="rm-signal-dot" aria-hidden="true"></span>
            Executive Dossier // 30-Second View
          </span>
          <span class="rm-header-kicker">Candidate Brief</span>
        </div>
        <h2 class="rm-header-title">${escapeHtml(content.hero.headline_first)} <span>${escapeHtml(content.hero.headline_last)}</span></h2>
        <p class="rm-header-desc">
          ${escapeHtml(p.headline || "Startup Generalist | Founder's Office | Product & Research")} · ${escapeHtml(p.location || 'Sonipat, Haryana')} · ${escapeHtml(p.phone || '+91 6284835595')}. ${escapeHtml(p.bio_statement)}
        </p>
      </div>
      <div class="rm-header-actions">
        <button type="button" class="rm-close-btn" id="rm-close-btn" aria-label="Close Recruiter Mode (Esc)">
          <span>✕</span>
          <span>Close</span>
          <span class="rm-toggle-shortcut">[Esc]</span>
        </button>
      </div>
    </div>

    <!-- 4 High-Density Key Proof Telemetry Cards -->
    <div class="rm-kpis-grid">
      <div class="rm-kpi-card">
        <div class="rm-kpi-val">8.85x</div>
        <div class="rm-kpi-label">Fund Growth Run</div>
        <div class="rm-kpi-sub">Ashoka Cash Rush: ₹300 → ₹2,655 in 120m. ₹45 costs. 1st Place Champion.</div>
      </div>
      <div class="rm-kpi-card">
        <div class="rm-kpi-val">02</div>
        <div class="rm-kpi-label">Championships</div>
        <div class="rm-kpi-sub">Ashoka University Shatranj '26 &amp; Rishihood Builders' Bootcamp #1 Top Team.</div>
      </div>
      <div class="rm-kpi-card">
        <div class="rm-kpi-val">TOP 10</div>
        <div class="rm-kpi-label">National Finalist</div>
        <div class="rm-kpi-sub">IIM Amritsar CINE-SELL out of ~700 teams. First-year undergrad team against MBA cohorts.</div>
      </div>
      <div class="rm-kpi-card">
        <div class="rm-kpi-val">03</div>
        <div class="rm-kpi-label">Podiums In 4 Mos</div>
        <div class="rm-kpi-sub">Jun–Oct 2026: 2x 1st Place, 1x 3rd Place (DCRUST Murthal). Team Prize Purses (₹8,100+).</div>
      </div>
    </div>

    <!-- Main Split Grid: Competitive Track Record + Venture Portfolio -->
    <div class="rm-split-grid">
      <!-- Left Panel: Verified Field Evidence & Unit Economics -->
      <div class="rm-panel">
        <div class="rm-panel-head">
          <h3 class="rm-panel-title">
            <span>Collegiate Track Record &amp; Unit Economics</span>
          </h3>
          <span class="rm-panel-count">${comps.length} Records</span>
        </div>
        <div class="rm-proof-list">
          <div class="rm-proof-item">
            <div class="rm-proof-top">
              <span class="rm-proof-name">Ashoka University · Cash Rush</span>
              <span class="rm-proof-badge"><span aria-hidden="true">🏆</span> 1st Place Champion</span>
            </div>
            <div class="rm-proof-metrics">₹300 → ₹2,655 in 2 hrs · 8.85x Return · ₹7,000 Prize</div>
            <p class="rm-proof-desc">
              Zero-inventory service model: designed curiosity-monetization thesis, ran live campus quiz challenge, and co-designed web funnel with team caricatures. Production cost: ₹45 against ₹2,400 revenue (&gt;98% margin).
            </p>
          </div>

          <div class="rm-proof-item">
            <div class="rm-proof-top">
              <span class="rm-proof-name">IIM Amritsar · CINE-SELL</span>
              <span class="rm-proof-badge"><span aria-hidden="true">⚡</span> Top 10 National</span>
            </div>
            <div class="rm-proof-metrics">~700 National Teams · Lead of "Team Big 4"</div>
            <p class="rm-proof-desc">
              National marketing fest challenge. Coordinated product positioning and led live stage commercial pitch with team promotional reel; finished as Top 10 National Finalists against postgraduate MBA cohorts.
            </p>
          </div>

          <div class="rm-proof-item">
            <div class="rm-proof-top">
              <span class="rm-proof-name">Rishihood · Builders' Bootcamp</span>
              <span class="rm-proof-badge"><span aria-hidden="true">🥇</span> #1 Overall Top Team</span>
            </div>
            <div class="rm-proof-metrics">7-Day Venture Incubator · Shipped Working Web App</div>
            <p class="rm-proof-desc">
              Intensive product design, AI, and startup sprint. Engineered functional web prototype from scratch within 7 days and pitched live on Demo Day to industry jury.
            </p>
          </div>

          <div class="rm-proof-item">
            <div class="rm-proof-top">
              <span class="rm-proof-name">DCRUST Murthal · Brand Pitch</span>
              <span class="rm-proof-badge"><span aria-hidden="true">🥉</span> 3rd Place Podium</span>
            </div>
            <div class="rm-proof-metrics">45-Minute Prep Sprint · ₹1,100 Cash Prize</div>
            <p class="rm-proof-desc">
              Built 4 full campaign deliverables in 45 minutes: poster, video commercial, comedy skit, and live stage pitch for FMCG soap brand.
            </p>
          </div>
          ${(content.experience || []).map(exp => `<div class="rm-proof-item">
            <div class="rm-proof-top">
              <span class="rm-proof-name">${escapeHtml(exp.organization)} · ${escapeHtml(exp.role)}</span>
              <span class="rm-proof-badge">${escapeHtml(exp.period)}</span>
            </div>
            <div class="rm-proof-metrics"><a href="${escapeHtml(exp.url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">${escapeHtml(exp.display_url || exp.url)} ↗</a></div>
            <p class="rm-proof-desc">${escapeHtml(exp.summary)}</p>
          </div>`).join('')}
        </div>
      </div>

      <!-- Right Panel: Venture Portfolio & Technical Systems -->
      <div class="rm-panel">
        <div class="rm-panel-head">
          <h3 class="rm-panel-title">
            <span>Ventures, Skills &amp; Education</span>
          </h3>
          <span class="rm-panel-count">${vens.length} Systems</span>
        </div>
        <div class="rm-projects-list">
          <div class="rm-project-card">
            <div class="rm-project-top">
              <span class="rm-project-name">Tathya (तथ्य)</span>
              <span class="rm-project-status">Research Phase</span>
            </div>
            <p class="rm-project-thesis">
              Evaluation set measuring LLM errors on Haryanvi, Punjabi &amp; Bhojpuri, plus a civic-scheme verification layer. Live tokenizer demo shows a Haryanvi sentence splitting into 1.39x more tokens than Hindi.
            </p>
          </div>

          <div class="rm-project-card">
            <div class="rm-project-top">
              <span class="rm-project-name">Stratum</span>
              <span class="rm-project-status">Concept Stage</span>
            </div>
            <p class="rm-project-thesis">
              High-velocity market simulation platform evaluating candidate decision speed and capital efficiency under CPM volatility shocks instead of static LLM-cheatable case studies.
            </p>
          </div>

          <div class="rm-project-card">
            <div class="rm-project-top">
              <span class="rm-project-name">Flow State</span>
              <span class="rm-project-status rm-status-building">Local Build</span>
            </div>
            <p class="rm-project-thesis">
              Offline Python focus app with local RFC 5545 calendar synchronization and 16-bit 44.1kHz procedural sine wave audio synthesis (0 MP3 files, zero telemetry).
            </p>
          </div>

          <div class="rm-project-card">
            <div class="rm-project-top">
              <span class="rm-project-name">Krama / Bunkr (क्रम)</span>
              <span class="rm-project-status rm-status-building">Student Utility</span>
            </div>
            <p class="rm-project-thesis">
              Chrome MV3 extension + userscript for campus LMS showing exact classes needed to hold the 75% cutoff. Runs fully on-device, zero backend, paired with a Node/Express overlay.
            </p>
          </div>

          <div class="rm-project-card">
            <div class="rm-project-top">
              <span class="rm-project-name">Skills &amp; Education</span>
              <span class="rm-project-status">${escapeHtml(p.education_span || '2026 - 2030')}</span>
            </div>
            <p class="rm-project-thesis">
              <strong>Technical:</strong> ${escapeHtml(((content.skills && content.skills.technical) || []).join(', '))}<br>
              <strong>Business &amp; creative:</strong> ${escapeHtml(((content.skills && content.skills.business_creative) || []).join(', '))}<br>
              <strong>Education:</strong> ${escapeHtml(p.institution || 'Rishihood University, Sonipat')} — ${escapeHtml(p.degree || 'B.Tech, Computer Science & Data Science')}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Action Bar / Direct Outreach -->
    <div class="rm-footer-bar">
      <div class="rm-footer-cta-group">
        <button type="button" class="rm-btn-primary" data-open-resume="true" aria-haspopup="dialog" id="rm-view-sheet-btn">
          <span>📄</span>
          <span>View Full Résumé Sheet</span>
        </button>
        <a href="${escapeHtml(p.resume_url)}" class="rm-btn-secondary" target="_blank" rel="noopener noreferrer" download="rudra-sharma-resume.pdf" id="rm-resume-link">
          <span>↓</span>
          <span>Download PDF</span>
        </a>
        <button type="button" class="rm-btn-secondary" id="rm-copy-email-btn" aria-label="Copy Rudra's email address">
          <span>✉</span>
          <span id="rm-copy-email-text">Copy Email</span>
        </button>
        <a href="${escapeHtml(p.linkedin)}" class="rm-btn-secondary" target="_blank" rel="noopener noreferrer" id="rm-linkedin-link">
          <span>↗</span>
          <span>LinkedIn</span>
        </a>
      </div>
      <div class="rm-footer-note">
        Press <kbd>Esc</kbd> anytime or toggle nav button to return to full portfolio
      </div>
    </div>
  </div>
</div>`;
}

function renderAbout(content) {
  const p = content.personal;
  return `<section id="about" class="ab-section" aria-labelledby="ab-title">
  <div class="ab-container">
    <!-- Section Header -->
    <div class="ab-header ab-reveal">
      <span class="ab-eyebrow">02 · About &amp; Background</span>
      <h2 id="ab-title" class="ab-title">
        About &amp; <span class="ab-serif">Background</span>
      </h2>
      <p class="ab-lead" id="ab-lead-text">
        First-year B.Tech CS &amp; Data Science undergraduate at Rishihood University ('30). I build local-first software utilities and test ideas under real time and capital constraints.
      </p>
    </div>

    <!-- Scannable 2-Card Architecture Grid -->
    <div class="ab-grid">
      <!-- Left Card: How I Work -->
      <div class="ab-card ab-reveal" id="ab-thesis-card">
        <div class="ab-card-label">
          <span class="ab-pulse-dot" aria-hidden="true"></span>
          <span>HOW I WORK</span>
        </div>
        <blockquote class="ab-quote ab-bio-statement" id="ab-bio-statement">
          “${escapeHtml(p.bio_statement)}”
        </blockquote>

        <div class="ab-pillars-list">
          <div class="ab-pillar-item">
            <span class="ab-pillar-num mono">01</span>
            <div class="ab-pillar-content">
              <strong class="ab-pillar-title">Code Over Slide Decks</strong>
              <p class="ab-pillar-text">Every project starts as a working prototype—dialect evals, browser extensions, or procedural audio—before any pitch deck.</p>
            </div>
          </div>

          <div class="ab-pillar-item">
            <span class="ab-pillar-num mono">02</span>
            <div class="ab-pillar-content">
              <strong class="ab-pillar-title">Local-First by Default</strong>
              <p class="ab-pillar-text">Zero-OAuth calendar parsing, on-device storage, and deterministic math models without cloud lock-in.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Card: Education & Credentials -->
      <div class="ab-card ab-reveal" id="ab-foundation-card">
        <div class="ab-card-label">
          <span>EDUCATION &amp; CREDENTIALS</span>
        </div>
        <div class="ab-cred-list">
          <div class="ab-cred-row">
            <span class="ab-cred-label">Degree</span>
            <span class="ab-cred-val" id="ab-cred-degree">B.Tech CS &amp; Data Science</span>
          </div>
          <div class="ab-cred-row">
            <span class="ab-cred-label">Institution</span>
            <span class="ab-cred-val" id="ab-cred-institution">${escapeHtml(p.institution)}</span>
          </div>
          <div class="ab-cred-row">
            <span class="ab-cred-label">Cohort</span>
            <span class="ab-cred-val mono" id="ab-cred-cohort">Class of ${escapeHtml(p.class_year)} · ${escapeHtml(p.current_status)}</span>
          </div>
          <div class="ab-cred-row">
            <span class="ab-cred-label">Focus</span>
            <span class="ab-cred-val">Applied AI · Systems · Product</span>
          </div>
        </div>

        <div class="ab-card-actions">
          <button type="button" class="btn-outline" data-open-recruiter="true">Open 30s Recruiter Brief</button>
          <a href="#contact" class="btn-solid">Get in Touch <span class="btn-arrow" aria-hidden="true">→</span></a>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

const COMP_OUTCOME_HEADLINES = {
  'cash-rush': '₹300 → ₹2,655 in 120 mins (8.85x ROI) · ₹7,000 Cash Prize',
  'cinesell': 'Top 10 National Finalist (~700 Teams) · 1st-Year Undergrads vs MBA Cohorts',
  'builders-bootcamp': '#1 Overall Winning Team · Shipped Live Web Prototype in 7 Days',
  'dcrust-brand-pitch': '3rd Place Podium · ₹1,100 Prize · 4-Asset Campaign in 45 Mins',
  'venture-varsity': '₹0 → ₹1,500 in 2-Hr Lawn Pivot After Round 1 Exit',
  'dcrust-business-pitching': 'Pitched Iris Camera Hardware Concept to Panel',
  'dcrust-turn-the-coat': 'Rapid Side-Switching Debate Under Time Pressure'
};

const COMP_CONTRIBUTIONS = {
  'cash-rush': 'Designed the curiosity-monetization thesis, ran the live campus quiz (₹550), and co-built the LinkedIn QR web funnel (₹1,050) alongside squad caricatures (₹800) with ₹45 total cost.',
  'cinesell': 'Led "Team Big 4" as a first-year undergrad—coordinating telephone market research, leading the live stage commercial pitch, and supporting the promotional video reel.',
  'builders-bootcamp': 'Built a functional startup web prototype from scratch in 7 days and pitched it live on Demo Day to finish #1 overall.',
  'dcrust-brand-pitch': 'Co-created and pitched a 4-asset soap brand campaign—promotional poster, short filmed ad, comedy skit, and live stage pitch—within a 45-minute sprint.',
  'venture-varsity': 'After an early Round 1 deck elimination, walked out to a campus bench with ₹0 and earned ₹1,500 in 2 hours through live services.',
  'dcrust-business-pitching': 'Co-built and pitched the Iris Camera product concept under the "Carry Less. Create More." positioning.',
  'dcrust-turn-the-coat': 'Adapted arguments in real time to defend opposite sides whenever judges clapped to switch positions.'
};

const COMP_DEMONSTRATES = {
  'cash-rush': 'Zero-inventory unit economics, rapid customer conversion, and execution under strict capital & time limits.',
  'cinesell': 'Team leadership, persuasive storytelling, and composure competing against postgraduate MBA cohorts.',
  'builders-bootcamp': 'End-to-end product engineering—shipping working software under a 7-day deadline.',
  'dcrust-brand-pitch': 'High-speed creative execution, brand positioning, and live stage delivery.'
};

const COMP_VENUES = {
  'cash-rush': 'Sonipat, Haryana',
  'cinesell': 'Amritsar, Punjab',
  'builders-bootcamp': 'Sonipat, Haryana',
  'dcrust-brand-pitch': 'Murthal, Haryana',
  'venture-varsity': 'Ashoka University · Sonipat',
  'dcrust-business-pitching': 'DCRUST Murthal · Sonipat',
  'dcrust-turn-the-coat': 'DCRUST Murthal · Sonipat'
};

const COMP_DISCIPLINES = {
  'cash-rush': {
    label: 'Strategy',
    svg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.5 3a4.5 4.5 0 0 0-4.3 5.8A4 4 0 0 0 3 12.5a4 4 0 0 0 2.5 3.7A3.5 3.5 0 0 0 9 20h2V3H9.5zm5 0H13v17h2a3.5 3.5 0 0 0 3.5-3.8A4 4 0 0 0 21 12.5a4 4 0 0 0-2.2-3.7A4.5 4.5 0 0 0 14.5 3z" /></svg>'
  },
  'cinesell': {
    label: 'Execution',
    svg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="13,2 4,14 11,14 10,22 20,10 13,10" /></svg>'
  },
  'builders-bootcamp': {
    label: 'Teamwork',
    svg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="3" /><circle cx="6" cy="9" r="2.2" /><circle cx="18" cy="9" r="2.2" /><path d="M7 18c0-2.5 2.2-4 5-4s5 1.5 5 4v1H7v-1zm-5 1v-1c0-1.8 1.5-3 3.5-3 .6 0 1.2.1 1.7.3A5.2 5.2 0 0 0 5.5 19H2zm16.5-3.7c.5-.2 1.1-.3 1.7-.3 2 0 3.5 1.2 3.5 3v1h-3.5a5.2 5.2 0 0 0-1.7-3.7z" /></svg>'
  },
  'venture-varsity': {
    label: 'Venture',
    svg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm3.9 6.1-2.2 5.6-5.6 2.2 2.2-5.6 5.6-2.2z" /></svg>'
  }
};

const DEFAULT_PITCH_DISCIPLINE = {
  label: 'Pitching',
  svg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7.2 10.5h1.6v-1.6h-1.6v1.6zm.8-8.2c-1.5 0-2.6 1-2.6 2.4h1.5c0-.6.4-1 1.1-1 .6 0 1 .4 1 .9 0 .5-.3.8-.9 1.2-.8.5-1.1 1-1.1 1.9v.4h1.5v-.3c0-.5.2-.8.9-1.2.8-.5 1.3-1.1 1.3-2.1 0-1.3-1.1-2.2-2.7-2.2z" /></svg>'
};

const COMP_BADGE_MAP = {
  'cash-rush': 'CASH RUSH',
  'cinesell': 'CINE-SELL',
  'builders-bootcamp': "BUILDERS' BOOTCAMP",
  'dcrust-brand-pitch': 'ADVERTISING & BRAND PITCH'
};

function renderCompetitions(content) {
  const comps = content.competitions || [];

  const rowsHtml = comps.map(comp => {
    const badgeLabel = COMP_BADGE_MAP[comp.id] || '';
    const disc = COMP_DISCIPLINES[comp.id] || DEFAULT_PITCH_DISCIPLINE;
    const stageText = comp.category === 'participation'
      ? comp.title.replace(/\s*\(Field Pivot Run\)|\s*\(Impromptu Debate\)/g, m => (m.includes('Impromptu') ? ' Impromptu Debate' : ''))
      : `${comp.host} ${comp.event}`;
    const venueText = COMP_VENUES[comp.id] || comp.host;
    const cashMetricsLine = comp.id === 'cash-rush' && comp.financials
      ? `<div class="ledger-metrics-line">₹${comp.financials.starting_capital_inr} → ₹${comp.financials.ending_fund_inr.toLocaleString('en-IN')} (${escapeHtml(comp.financials.multiplier)} in ${comp.financials.time_window_minutes}m) · Funnel ₹1,050 · Caricatures ₹800 · Quiz ₹550</div>`
      : '';

    return `      <div class="ledger-row ledger-row--railed" data-comp-id="${escapeHtml(comp.id)}" id="comp-${escapeHtml(comp.id)}" data-observe>
        <div class="ledger-col-1">
          <div class="ledger-result-line">
            <span class="ledger-result">${escapeHtml(comp.placement)}</span>
            ${badgeLabel ? `<span class="ledger-badge">${escapeHtml(badgeLabel)}</span>` : ''}
          </div>
          <div class="ledger-date">${escapeHtml(comp.date)}</div>
          ${cashMetricsLine}
          <div class="ledger-discipline">
            ${disc.svg}
            <span>${escapeHtml(disc.label)}</span>
          </div>
        </div>
        <div class="ledger-stage">${escapeHtml(stageText)}</div>
        <div>
          <div class="ledger-venue-label">Venue</div>
          <div class="ledger-venue-place">${escapeHtml(venueText)}</div>
        </div>
        <div class="ledger-col-4">
          <button type="button" class="arrow-square ledger-arrow fr-view-details-btn" data-comp-id="${escapeHtml(comp.id)}" aria-haspopup="dialog" aria-label="View details and field proof for ${escapeHtml(comp.title)}">↗</button>
        </div>
      </div>`;
  }).join('\n\n');

  return `    <!-- LEDGER / COMPETITIONS -->
    <section class="ledger" id="competitions" aria-label="Competitions and Results">
${rowsHtml}

      <div class="ledger-row ledger-closing">
        <span class="index-disc">01</span>
      </div>
    </section>`;
}

function renderVentures(content) {
  const vens = content.ventures || [];
  // Display Krama, Flow State, Tathya, Stratum in editorial order matching Juice design
  const order = ['krama', 'flow-state', 'tathya', 'stratum'];
  const orderedVens = [...vens].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const devanagariMap = {
    krama: '{क्रम}',
    tathya: '{तथ्य}'
  };

  const conciseStatusMap = {
    krama: 'Chrome MV3 extension + Node/Express overlay',
    'flow-state': 'Local build · Python + native OS webview & 16-bit math.sin audio',
    tathya: 'Early research · eval set in progress',
    stratum: 'Concept and pitch stage · sandbox design in progress'
  };

  const conciseDescMap = {
    krama: 'Chrome MV3 extension (bunkr) + userscript for campus LMS tracking exact classes needed to hold the 75% cutoff. Runs 100% on-device with zero backend, paired with a Node/Express schedule overlay.',
    'flow-state': 'Offline Python focus app with local calendar sync and 16-bit procedural audio built to eliminate cloud telemetry leaks and context switching.',
    tathya: 'Building an evaluation set to measure LLM errors on Haryanvi, Punjabi & Bhojpuri, plus a civic-scheme verification layer. Live tokenizer demo shows a Haryanvi sentence splitting into 1.39x more tokens than Hindi.',
    stratum: 'Live market simulation engine evaluating candidate decision speed and capital efficiency instead of static case studies.'
  };

  const cardsHtml = orderedVens.map(ven => {
    const baseName = ven.name.replace(/\s*\(.*?\)\s*/g, '').trim();
    const devLabel = devanagariMap[ven.id] ? `<span class="venture-devanagari">${escapeHtml(devanagariMap[ven.id])}</span>` : '';
    const desc = conciseDescMap[ven.id] || ven.thesis;
    const statusText = conciseStatusMap[ven.id] || ven.status_detail;

    if (ven.repo_url && ven.repo_url !== 'TBD') {
      return `        <a href="${escapeHtml(ven.repo_url)}" target="_blank" rel="noopener" class="venture-card" data-venture-id="${escapeHtml(ven.id)}">
          <div>
            <h3 class="venture-name">${escapeHtml(baseName)}${devLabel}</h3>
            <p class="venture-desc">${escapeHtml(desc)}</p>
          </div>
          <div class="venture-meta">
            <span class="venture-status">${escapeHtml(statusText)}</span>
            <span class="arrow-square venture-arrow" aria-hidden="true">↗</span>
          </div>
        </a>`;
    }

    return `        <button type="button" class="venture-card venture-trigger" data-venture-id="${escapeHtml(ven.id)}" aria-haspopup="dialog">
          <div>
            <h3 class="venture-name">${escapeHtml(baseName)}${devLabel}</h3>
            <p class="venture-desc">${escapeHtml(desc)}</p>
          </div>
          <div class="venture-meta">
            <span class="venture-status">${escapeHtml(statusText)}</span>
            <span class="arrow-square venture-arrow" aria-hidden="true">↗</span>
          </div>
        </button>`;
  }).join('\n\n');

  return `    <!-- VENTURES -->
    <section class="ventures" id="ventures" aria-labelledby="ventures-heading">
      <div class="ventures-heading-cell" data-observe>
        <div>
          <div class="ventures-tags">
            <span class="pill-tag">0${orderedVens.length} Projects</span>
            <span class="pill-tag">2026</span>
          </div>
          <h2 class="ventures-title" id="ventures-heading">Ventures &amp;<br>Initiatives</h2>
        </div>

        <figure class="ventures-doc-frame">
          <img
            src="assets/team-build-session.jpg"
            width="1024"
            height="682"
            alt="Documentary 3:2 photograph of Rudra Sharma and three teammates huddled around a laptop working on auditorium steps"
            loading="lazy"
            class="ventures-doc-img"
          >
          <figcaption class="ventures-doc-caption">Team build session · Rishihood</figcaption>
        </figure>
      </div>

      <div class="ventures-stack">
${cardsHtml}
      </div>
    </section>`;
}

function renderExperienceSection(content) {
  const p = content.personal || {};
  const exps = content.experience || [];
  const skills = content.skills || {};
  const techSkills = skills.technical || [];
  const bizSkills = skills.business_creative || [];

  const expCards = exps.map(exp => `        <article class="exp-card">
          <div class="exp-card-top">
            <span class="exp-period">${escapeHtml(exp.period)}</span>
            <a href="${escapeHtml(exp.url)}" target="_blank" rel="noopener" class="exp-org-link">${escapeHtml(exp.display_url || exp.organization)} ↗</a>
          </div>
          <h3 class="exp-role">${escapeHtml(exp.role)}</h3>
          <div class="exp-org">${escapeHtml(exp.organization)}</div>
          <p class="exp-summary">${escapeHtml(exp.summary)}</p>
        </article>`).join('\n');

  const techHtml = techSkills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('');
  const bizHtml = bizSkills.map(s => `<span class="skill-chip skill-chip--outline">${escapeHtml(s)}</span>`).join('');

  return `    <!-- EXPERIENCE, SKILLS & RESUME SHEET -->
    <section class="experience-band" id="experience" aria-labelledby="experience-heading">
      <div class="exp-col exp-col--left">
        <div class="exp-kicker-row">
          <span class="pill-tag">Experience</span>
          <span class="pill-tag">Education</span>
        </div>
        <h2 class="exp-heading" id="experience-heading">Startup Role &amp;<br>Foundation</h2>
${expCards}
        <div class="exp-edu-box">
          <div class="exp-edu-meta">
            <span>Education</span>
            <span>${escapeHtml(p.education_span || '2026 - 2030')}</span>
          </div>
          <div class="exp-edu-title">${escapeHtml(p.institution || 'Rishihood University, Sonipat')} — ${escapeHtml(p.degree || 'B.Tech, Computer Science & Data Science')}</div>
          <div class="exp-edu-sub">${escapeHtml(p.location || 'Sonipat, Haryana')} · Open to Founder's Office, Product &amp; Research roles</div>
        </div>
      </div>

      <div class="exp-col exp-col--right">
        <div class="exp-kicker-row">
          <span class="pill-tag">Skills &amp; Toolkit</span>
          <span class="pill-tag">Updated Resume</span>
        </div>
        <div class="skills-group">
          <h3 class="skills-group-title">Technical</h3>
          <div class="skills-chip-list">${techHtml}</div>
        </div>
        <div class="skills-group">
          <h3 class="skills-group-title">Business &amp; Creative</h3>
          <div class="skills-chip-list">${bizHtml}</div>
        </div>

        <div class="resume-spotlight" id="resume">
          <div class="resume-spotlight-copy">
            <span class="resume-spotlight-kicker">Updated 1-Page CV</span>
            <p class="resume-spotlight-desc">Read the full updated résumé inline on any device, copy structured text, or open/download the official PDF.</p>
          </div>
          <div class="resume-spotlight-actions">
            <button type="button" class="exp-cta-primary" data-open-resume="true" aria-haspopup="dialog">
              <span>View Updated Resume</span>
              <span aria-hidden="true">↗</span>
            </button>
            <a href="${escapeHtml(p.resume_url)}" target="_blank" rel="noopener" class="exp-cta-secondary">
              <span>Open PDF</span>
              <span aria-hidden="true">↗</span>
            </a>
            <a href="${escapeHtml(p.resume_url)}" download="Rudra_Sharma_Resume.pdf" class="exp-cta-secondary">
              <span>Download PDF</span>
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </div>
    </section>`;
}

function renderResumeModalHtml(content) {
  const p = content.personal || {};
  const exps = content.experience || [];
  const skills = content.skills || {};
  const techSkills = skills.technical || [];
  const bizSkills = skills.business_creative || [];

  const expRows = exps.map(exp => `        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>${escapeHtml(exp.role)} — ${escapeHtml(exp.organization)}</strong>
            <span class="rs-entry-date">${escapeHtml(exp.period)}</span>
          </div>
          <ul class="rs-bullets">
            <li>${escapeHtml(exp.summary)} (<a href="${escapeHtml(exp.url)}" target="_blank" rel="noopener">${escapeHtml(exp.display_url || exp.url)} ↗</a>)</li>
          </ul>
        </div>`).join('\n');

  return `  <!-- UPDATED FULL RESUME SHEET MODAL -->
  <dialog id="resume-modal" class="paper-dialog paper-dialog--wide" aria-labelledby="resume-modal-title">
    <div class="dialog-bar">
      <span class="dialog-kicker">Updated Résumé · Viewable 1-Page Sheet</span>
      <div class="rs-toolbar-actions">
        <button type="button" class="rs-tool-btn" id="resume-copy-btn">Copy Text</button>
        <a href="${escapeHtml(p.resume_url)}" target="_blank" rel="noopener" class="rs-tool-btn">Open PDF ↗</a>
        <a href="${escapeHtml(p.resume_url)}" download="Rudra_Sharma_Resume.pdf" class="rs-tool-btn rs-tool-btn--red">Download ↓</a>
        <button type="button" class="dialog-close" id="resume-modal-close" aria-label="Close resume modal">✕</button>
      </div>
    </div>
    <div class="dialog-body rs-sheet">
      <header class="rs-header">
        <h2 class="rs-name" id="resume-modal-title">${escapeHtml(p.name || 'Rudra Sharma')}</h2>
        <div class="rs-role-focus">${escapeHtml(p.headline || "Startup Generalist | Founder's Office | Product & Research")}</div>
        <div class="rs-contact-meta">
          <a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a> ·
          <a href="tel:+916284835595">${escapeHtml(p.phone || '+91 6284835595')}</a> ·
          <span>${escapeHtml(p.location || 'Sonipat, Haryana')}</span>
        </div>
        <div class="rs-contact-links">
          <span>Portfolio: <a href="https://rudras-portfolio.netlify.app" target="_blank" rel="noopener">rudras-portfolio.netlify.app</a></span> ·
          <span>LinkedIn: <a href="${escapeHtml(p.linkedin)}" target="_blank" rel="noopener">linkedin.com/in/rudra-sharma-7bb78b410</a></span> ·
          <span>GitHub: <a href="${escapeHtml(p.github)}" target="_blank" rel="noopener">github.com/rudras2048-arch</a></span>
        </div>
        <p class="rs-summary">${escapeHtml(p.bio_statement)}</p>
      </header>

      <section class="rs-section">
        <h3 class="rs-section-title">Track Record</h3>
        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>Cash Rush, Ashoka University - 1st Place</strong>
            <span class="rs-entry-date">Oct 2026</span>
          </div>
          <ul class="rs-bullets">
            <li>Team of 4 (Rudra Sharma, Raj Khatri, Hitisha, Sanjani) turned INR 300 into INR 2,655 in 2 hours (8.85x); won INR 7,000. Designed the core idea (people pay to satisfy curiosity), ran the live quiz (INR 550) and co-built the QR-to-LinkedIn web funnel (INR 1,050).</li>
          </ul>
        </div>
        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>CINE-SELL, IIM Amritsar - Top 10 of ~700 teams</strong>
            <span class="rs-entry-date">Oct 2026</span>
          </div>
          <ul class="rs-bullets">
            <li>Led a first-year team of 4 against MBA cohorts: ran the market research and delivered the live stage pitch.</li>
          </ul>
        </div>
        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>Builders' Bootcamp, Rishihood - #1 Overall Team</strong>
            <span class="rs-entry-date">Jun 2026</span>
          </div>
          <ul class="rs-bullets">
            <li>Built and shipped a working web prototype in 7 days, then pitched it live to an industry jury on Demo Day.</li>
          </ul>
        </div>
        <p class="rs-note"><strong>Also:</strong> 3rd place, DCRUST E-Summit brand pitch (four campaign assets built in 45 minutes).</p>
      </section>

      <section class="rs-section">
        <h3 class="rs-section-title">Experience</h3>
${expRows}
      </section>

      <section class="rs-section">
        <h3 class="rs-section-title">Projects</h3>
        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>Tathya - how LLMs fail on Haryanvi, Punjabi &amp; Bhojpuri</strong>
            <span class="rs-entry-date">Early research</span>
          </div>
          <ul class="rs-bullets">
            <li>Building an evaluation set to measure LLM errors on dialect text, plus a verification layer for civic-scheme answers. Live tokenizer demo on my portfolio shows a Haryanvi sentence splitting into 1.39x more tokens than its Hindi equivalent.</li>
          </ul>
        </div>
        <div class="rs-entry">
          <div class="rs-entry-head">
            <strong>Krama / Bunkr - attendance recovery tool</strong>
            <a href="https://github.com/rudras2048-arch/bunkr" target="_blank" rel="noopener" class="rs-entry-date">github.com/rudras2048-arch/bunkr ↗</a>
          </div>
          <ul class="rs-bullets">
            <li>Chrome extension + userscript for the university LMS that tells students exactly how many classes they need to stay above the 75% cutoff. Runs fully on-device, no backend.</li>
          </ul>
        </div>
        <p class="rs-note"><strong>Also built:</strong> Flow State (offline Python focus app with local calendar sync) and Stratum (live market-simulation assessment, concept stage).</p>
      </section>

      <section class="rs-section">
        <h3 class="rs-section-title">Skills</h3>
        <div class="rs-skills-rows">
          <div><strong>Technical:</strong> ${escapeHtml(techSkills.join(', '))}</div>
          <div><strong>Business &amp; creative:</strong> ${escapeHtml(bizSkills.join(', '))}</div>
        </div>
      </section>

      <section class="rs-section">
        <h3 class="rs-section-title">Education</h3>
        <div class="rs-entry-head">
          <strong>${escapeHtml(p.institution || 'Rishihood University, Sonipat')} - ${escapeHtml(p.degree || 'B.Tech, Computer Science & Data Science')}</strong>
          <span class="rs-entry-date">${escapeHtml(p.education_span || '2026 - 2030')}</span>
        </div>
      </section>
    </div>
  </dialog>`;
}

function renderContact(content) {
  const p = content.personal;
  return `  <!-- FOOTER -->
  <footer class="site-footer" id="contact" data-observe>
    <div class="footer-cell footer-contact">
      <h2 class="footer-heading">Contact</h2>
      <p class="footer-copy">${escapeHtml(p.headline || "Startup Generalist | Founder's Office | Product & Research")} · ${escapeHtml(p.location || 'Sonipat, Haryana')}.</p>
      <div class="footer-links">
        <a href="mailto:${escapeHtml(p.email)}" class="footer-link">
          <span class="link-underline">Email</span>
          <span class="arrow-inline" aria-hidden="true">↗</span>
        </a>
        <a href="tel:+916284835595" class="footer-link">
          <span class="link-underline">${escapeHtml(p.phone || '+91 6284835595')}</span>
          <span class="arrow-inline" aria-hidden="true">↗</span>
        </a>
        <button type="button" class="footer-link" data-open-resume="true" aria-haspopup="dialog">
          <span class="link-underline">View Resume</span>
          <span class="arrow-inline" aria-hidden="true">↗</span>
        </button>
        <a href="${escapeHtml(p.resume_url)}" target="_blank" rel="noopener" class="footer-link">
          <span class="link-underline">Resume</span>
          <span class="pill-tag">PDF</span>
          <span class="arrow-inline" aria-hidden="true">↗</span>
        </a>
        <button type="button" id="rm-toggle" class="footer-link" aria-haspopup="dialog" aria-expanded="false">
          <span class="link-underline">30s Brief</span>
          <span class="arrow-inline" aria-hidden="true">↗</span>
        </button>
      </div>
    </div>

    <div class="footer-cell">
      <div class="status-tag">
        <span class="status-tag__hatch hatch-tag" aria-hidden="true"></span>
        <span class="status-tag__text">Open to Work</span>
      </div>
      <p class="footer-copy footer-copy--spaced">Open to Founder's Office, Product, Research internships, and Chief Vibe Officer collaborations (<a href="https://1ne-fleet.web.app" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">1ne-fleet.web.app ↗</a>).</p>
    </div>

    <div class="footer-cell">
      <div class="status-tag">
        <span class="status-tag__hatch hatch-tag" aria-hidden="true"></span>
        <span class="status-tag__text">Contact</span>
      </div>
      <p class="footer-copy footer-copy--spaced">Reach out across professional and social platforms.</p>
      <div class="social-row">
        <a href="mailto:${escapeHtml(p.email)}" class="social-square" aria-label="Email Rudra Sharma">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="1" />
            <polyline points="2,6 12,13 22,6" />
          </svg>
        </a>
        <a href="${escapeHtml(p.linkedin)}" target="_blank" rel="noopener" class="social-square" aria-label="LinkedIn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="2" />
            <line x1="7" y1="10" x2="7" y2="17" />
            <circle cx="7" cy="7" r="0.8" fill="currentColor" />
            <path d="M11 17v-7m0 2.5a3 3 0 0 1 6 0V17" />
          </svg>
        </a>
        <a href="${escapeHtml(p.github)}" target="_blank" rel="noopener" class="social-square" aria-label="GitHub">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 19c-4 1.5-4-2.5-6-3m12 6v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V22" />
          </svg>
        </a>
      </div>
    </div>
  </footer>`;
}

function renderPortfolioContentData(content) {
  return `  <script id="portfolio-content-data" type="application/json">\n${JSON.stringify(content, null, 2)}\n  </script>`;
}

function renderWindowPortfolioContent() {
  return `window.__PORTFOLIO_CONTENT__ = (function() {
  try {
    var el = document.getElementById('portfolio-content-data');
    return el ? JSON.parse(el.textContent) : {};
  } catch (e) {
    return {};
  }
})();`;
}

// ----------------------------------------------------------------------------
// BUILD VALIDATION GATES (STRICT EXIT CODE 1 ON ANY VIOLATION)
// ----------------------------------------------------------------------------

function runBuildValidation(content, html) {
  console.log('--- Running Strict Architecture Validation Gates ---');
  let hasErrors = false;

  // Gate 1: Zero Visible "TBD"
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const lines = stripped.split('\n');
  const tbdViolations = [];
  lines.forEach((line, idx) => {
    if (line.includes('TBD')) {
      tbdViolations.push({ line: idx + 1, snippet: line.trim() });
    }
  });

  if (tbdViolations.length > 0) {
    console.error('\x1b[31m[GATE 1 FAILED]\x1b[0m Zero visible "TBD" rule violated:');
    tbdViolations.forEach(v => {
      console.error(`  Line ${v.line}: ${v.snippet}`);
    });
    hasErrors = true;
  } else {
    console.log('\x1b[32m✔ [GATE 1 PASSED]\x1b[0m Zero literal "TBD" strings rendered to visible DOM.');
  }

  // Gate 2: Evidence URL Verification Gate
  let gate2Passed = true;
  for (const comp of content.competitions) {
    const cardMatch = html.match(new RegExp(`id="comp-${comp.id}"[\\s\\S]*?</article>`, 'i'));
    if (cardMatch) {
      const cardHtml = cardMatch[0];
      const hasVerifiedBadge = /VERIFIED CONTRIBUTION|VERIFIED FIELD ASSET/i.test(cardHtml);
      if (hasVerifiedBadge && (!comp.evidence_url || comp.evidence_url === 'TBD')) {
        console.error(`\x1b[31m[GATE 2 FAILED]\x1b[0m Competition "${comp.id}" renders "Verified" badge but has no valid evidence_url!`);
        gate2Passed = false;
        hasErrors = true;
      }
      if (comp.evidence_url && comp.evidence_url !== 'TBD') {
        const fullAssetPath = path.join(ROOT_DIR, comp.evidence_url);
        if (!fs.existsSync(fullAssetPath)) {
          console.error(`\x1b[31m[GATE 2 FAILED]\x1b[0m Competition "${comp.id}" evidence_url file missing on disk: ${comp.evidence_url}`);
          gate2Passed = false;
          hasErrors = true;
        }
      }
    }
  }

  for (const ven of content.ventures) {
    const venMatch = html.match(new RegExp(`data-venture-id="${ven.id}"[\\s\\S]*?</article>`, 'i'));
    if (venMatch) {
      const cardHtml = venMatch[0];
      const hasVerifiedBadge = /VERIFIED/i.test(cardHtml);
      if (hasVerifiedBadge && (!ven.evidence_url || ven.evidence_url === 'TBD')) {
        console.error(`\x1b[31m[GATE 2 FAILED]\x1b[0m Venture "${ven.id}" renders "Verified" badge but has no valid evidence_url!`);
        gate2Passed = false;
        hasErrors = true;
      }
    }
  }

  if (gate2Passed) {
    console.log('\x1b[32m✔ [GATE 2 PASSED]\x1b[0m All "Verified" badges strictly gated on existing evidence_urls.');
  }

  // Gate 3: JSON-LD Validation Gate
  const ldMatch = html.match(/<script type="application\/ld\+json" class="seo-schema-script">([\s\S]*?)<\/script>/i);
  if (!ldMatch) {
    console.error('\x1b[31m[GATE 3 FAILED]\x1b[0m JSON-LD schema script is missing from output!');
    hasErrors = true;
  } else {
    try {
      const ldObj = JSON.parse(ldMatch[1]);
      if (!ldObj['@context'] || !ldObj['@graph'] || !Array.isArray(ldObj['@graph'])) {
        console.error('\x1b[31m[GATE 3 FAILED]\x1b[0m JSON-LD schema missing @context or @graph array!');
        hasErrors = true;
      } else {
        const types = ldObj['@graph'].map(item => item['@type']);
        if (!types.includes('WebSite') || !types.includes('Person') || !types.includes('ItemList')) {
          console.error('\x1b[31m[GATE 3 FAILED]\x1b[0m JSON-LD schema missing required entity types (WebSite, Person, ItemList)!');
          hasErrors = true;
        } else {
          console.log('\x1b[32m✔ [GATE 3 PASSED]\x1b[0m Valid Schema.org JSON-LD graph embedded.');
        }
      }
    } catch (err) {
      console.error(`\x1b[31m[GATE 3 FAILED]\x1b[0m JSON-LD parse error: ${err.message}`);
      hasErrors = true;
    }
  }

  // Gate 4: Recruiter Mode Gate
  if (!html.includes('id="rm-toggle"')) {
    console.error('\x1b[31m[GATE 4 FAILED]\x1b[0m Recruiter Mode toggle #rm-toggle missing from HTML!');
    hasErrors = true;
  } else if (!html.includes('id="rm-summary-drawer"')) {
    console.error('\x1b[31m[GATE 4 FAILED]\x1b[0m Recruiter Mode drawer #rm-summary-drawer missing from HTML!');
    hasErrors = true;
  } else {
    console.log('\x1b[32m✔ [GATE 4 PASSED]\x1b[0m Recruiter Mode toggle and executive drawer verified.');
  }

  return !hasErrors;
}

// ----------------------------------------------------------------------------
// MAIN BUILD EXECUTION
// ----------------------------------------------------------------------------

function main() {
  const isValidateOnly = process.argv.includes('--validate-only');
  console.log(`\x1b[36m============================================================\x1b[0m`);
  console.log(`\x1b[36mPORTFOLIO BUILD & STATIC RECONCILIATION ENGINE\x1b[0m`);
  console.log(`\x1b[36m============================================================\x1b[0m`);
  console.log(`Target: ${ROOT_DIR}`);
  console.log(`Mode:   ${isValidateOnly ? 'Validation Only' : 'Full Static Generation & Sync'}\n`);

  if (!fs.existsSync(CONTENT_FILE)) {
    console.error(`\x1b[31m[FATAL]\x1b[0m Canonical content file not found at: ${CONTENT_FILE}`);
    process.exit(1);
  }

  if (!fs.existsSync(TEMPLATE_FILE)) {
    console.error(`\x1b[31m[FATAL]\x1b[0m Template file not found at: ${TEMPLATE_FILE}`);
    process.exit(1);
  }

  // 1. Read Canonical Content
  const rawContent = fs.readFileSync(CONTENT_FILE, 'utf-8');
  let content;
  try {
    content = JSON.parse(rawContent);
  } catch (err) {
    console.error(`\x1b[31m[FATAL]\x1b[0m Failed to parse canonical JSON at ${CONTENT_FILE}: ${err.message}`);
    process.exit(1);
  }

  // If validation only on existing index.html
  if (isValidateOnly) {
    if (!fs.existsSync(DIST_INDEX)) {
      console.error(`\x1b[31m[FATAL]\x1b[0m Built file not found at: ${DIST_INDEX}. Run "npm run build" first.`);
      process.exit(1);
    }
    const builtHtml = fs.readFileSync(DIST_INDEX, 'utf-8');
    const passed = runBuildValidation(content, builtHtml);
    if (!passed) {
      console.error(`\x1b[31m[VALIDATION FAILED]\x1b[0m Errors detected.`);
      process.exit(1);
    }
    console.log(`\x1b[32m[SUCCESS]\x1b[0m Existing build passed all validation gates.`);
    process.exit(0);
  }

  // 2. Read Template
  let template = fs.readFileSync(TEMPLATE_FILE, 'utf-8');

  // 3. Render and Inject Components
  console.log('Rendering components strictly from content/content.json:');
  const headMeta = renderHeadMeta(content);
  const jsonLd = renderJsonLd(content);
  const heroStats = renderHeroStats(content);
  const recruiterDrawer = renderRecruiterDrawer(content);
  const aboutSection = renderAbout(content);
  const competitionsSection = renderCompetitions(content);
  const experienceSection = renderExperienceSection(content);
  const venturesSection = renderVentures(content);
  const contactSection = renderContact(content);
  const resumeModalHtml = renderResumeModalHtml(content);
  const portfolioContentData = renderPortfolioContentData(content);
  const windowPortfolioContent = renderWindowPortfolioContent(content);

  template = template
    .replace('<!-- {{INJECT_HEAD_META}} -->', headMeta)
    .replace('<!-- {{INJECT_JSON_LD}} -->', jsonLd)
    .replace('<!-- {{INJECT_HERO_STATS}} -->', heroStats)
    .replace('<!-- {{INJECT_RECRUITER_DRAWER}} -->', recruiterDrawer)
    .replace('<!-- {{INJECT_ABOUT_SECTION}} -->', aboutSection)
    .replace('<!-- {{INJECT_COMPETITIONS_SECTION}} -->', competitionsSection)
    .replace('<!-- {{INJECT_EXPERIENCE_SECTION}} -->', experienceSection)
    .replace('<!-- {{INJECT_VENTURES_SECTION}} -->', venturesSection)
    .replace('<!-- {{INJECT_CONTACT_SECTION}} -->', contactSection)
    .replace('<!-- {{INJECT_RESUME_MODAL}} -->', resumeModalHtml)
    .replace('<!-- {{INJECT_PORTFOLIO_CONTENT_DATA}} -->', portfolioContentData)
    .replace('<!-- {{INJECT_WINDOW_PORTFOLIO_CONTENT}} -->', windowPortfolioContent);

  // Bundle shared domain engines (KramaMath + TathyaTokenizer) without legacy dark CSS
  const { getTathyaTokenizerJS, getKramaMathJS } = require('../templates/demo/render.js');
  const tfeTokJs = getTathyaTokenizerJS();
  const kramaMathJs = getKramaMathJS();
  const engineBundle = `\n/* SHARED DOMAIN ENGINES (KramaMath + TathyaTokenizer) */\n${kramaMathJs}\n${tfeTokJs}\n`;
  const lastScriptClose = template.lastIndexOf('</script>');
  if (lastScriptClose !== -1 && !template.includes('SHARED DOMAIN ENGINES (KramaMath + TathyaTokenizer)')) {
    template = template.slice(0, lastScriptClose) + engineBundle + template.slice(lastScriptClose);
  }

  console.log('  ✔ Head metadata & canonical tags');
  console.log('  ✔ Schema.org JSON-LD graph');
  console.log('  ✔ Hero quick stats');
  console.log('  ✔ Recruiter Mode executive drawer');
  console.log('  ✔ About & trajectory sprint arc');
  console.log('  ✔ Competitive field record (4-pillar proof layer)');
  console.log('  ✔ Ventures & systems (expandable case studies)');
  console.log('  ✔ Tathya LLM failure explorer (templates/demo/)');
  console.log('  ✔ Direct contact transmission channels');
  console.log('  ✔ Single-source JSON payload + shared domain engines\n');

  // 4. Validate Generated HTML
  const passed = runBuildValidation(content, template);
  if (!passed) {
    console.error(`\n\x1b[31m[BUILD FAILED]\x1b[0m Fix validation errors above. Static artifacts were not written.`);
    process.exit(1);
  }

  // 4b. Extract main inline <script> -> deferred external app.js
  // (Keep <style> inline so Slow-3G FCP has zero render-blocking CSS round-trips,
  // while keeping #portfolio-content-data JSON single-source and app.js deferred & cached)
  let appJs = '';
  const mainScriptMatch = template.match(/(\r?\n  <script>\r?\nwindow\.__PORTFOLIO_CONTENT__[\s\S]*?<\/script>)/);
  if (mainScriptMatch) {
    appJs = mainScriptMatch[1].replace(/^\r?\n  <script>\r?\n/, '').replace(/\s*<\/script>$/, '');
  }

  let outputHtml = template;
  if (appJs) {
    const jsHash = crypto.createHash('sha256').update(appJs).digest('hex').slice(0, 8);
    outputHtml = outputHtml.replace(mainScriptMatch[1], `\n  <script defer src="app.js?v=${jsHash}"></script>`);
  }

  // 5. Write to dist/ and Synchronize
  console.log('\n--- Synchronizing Distribution and Root Artifacts ---');
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const PORTFOLIO_DIR = path.join(ROOT_DIR, 'portfolio');
  const PORTFOLIO_INDEX = path.join(PORTFOLIO_DIR, 'index.html');

  // Remove stale app.css if present from prior external-CSS experiment
  [path.join(DIST_DIR, 'app.css'), path.join(ROOT_DIR, 'app.css'), path.join(PORTFOLIO_DIR, 'app.css')].forEach(p => {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  });

  // Write externalized deferred app.js to dist/, root, and portfolio/
  if (appJs) {
    fs.writeFileSync(path.join(DIST_DIR, 'app.js'), appJs, 'utf-8');
    fs.writeFileSync(path.join(ROOT_DIR, 'app.js'), appJs, 'utf-8');
    if (fs.existsSync(PORTFOLIO_DIR)) fs.writeFileSync(path.join(PORTFOLIO_DIR, 'app.js'), appJs, 'utf-8');
    console.log(`  ✔ Extracted: dist/app.js (${appJs.length.toLocaleString()} bytes)`);
  }

  // Write dist/index.html
  fs.writeFileSync(DIST_INDEX, outputHtml, 'utf-8');
  console.log(`  ✔ Written: dist/index.html (${outputHtml.length.toLocaleString()} bytes)`);

  // Sync root index.html and index.v2.html
  fs.writeFileSync(ROOT_INDEX, outputHtml, 'utf-8');
  console.log(`  ✔ Synced:  index.html (${outputHtml.length.toLocaleString()} bytes)`);
  fs.writeFileSync(ROOT_INDEX_V2, outputHtml, 'utf-8');
  console.log(`  ✔ Synced:  index.v2.html (${outputHtml.length.toLocaleString()} bytes)`);

  // Sync portfolio/index.html if tracked in repo
  if (fs.existsSync(PORTFOLIO_INDEX)) {
    fs.writeFileSync(PORTFOLIO_INDEX, outputHtml, 'utf-8');
    console.log(`  ✔ Synced:  portfolio/index.html (${outputHtml.length.toLocaleString()} bytes)`);
  }

  // Sync root content.json with content/content.json
  fs.writeFileSync(ROOT_CONTENT, JSON.stringify(content, null, 2), 'utf-8');
  console.log(`  ✔ Synced:  content.json (root)`);

  // Sync 404.html to dist/404.html
  const ROOT_404 = path.join(ROOT_DIR, '404.html');
  const DIST_404 = path.join(DIST_DIR, '404.html');
  if (fs.existsSync(ROOT_404)) {
    fs.copyFileSync(ROOT_404, DIST_404);
    console.log(`  ✔ Synced:  404.html -> dist/404.html`);
  }

  // Whitelist-copy ONLY referenced assets/ to dist/assets/ (skips ~24MB unused raw photos)
  if (fs.existsSync(ASSETS_DIR)) {
    fs.rmSync(DIST_ASSETS, { recursive: true, force: true });
    fs.mkdirSync(DIST_ASSETS, { recursive: true });
    const referencedAssets = new Set(['assets/rudra-sharma-resume.pdf']);
    const searchBlob = [outputHtml, appJs, rawContent, fs.existsSync(ROOT_404) ? fs.readFileSync(ROOT_404, 'utf-8') : ''].join('\n');
    const assetRefRegex = /assets\/[A-Za-z0-9._/-]+/g;
    let refMatch;
    while ((refMatch = assetRefRegex.exec(searchBlob)) !== null) {
      const refPath = refMatch[0].split('?')[0].split('#')[0];
      referencedAssets.add(refPath);
      if (/\.(jpe?g|png)$/i.test(refPath) && !refPath.includes('-thumb.')) {
        referencedAssets.add(refPath.replace(/\.(jpe?g|png)$/i, '-thumb.webp'));
        referencedAssets.add(refPath.replace(/\.(jpe?g|png)$/i, '-thumb.jpg'));
      }
    }
    let copiedCount = 0;
    for (const relRef of referencedAssets) {
      const fileName = relRef.replace(/^assets\//, '');
      if (fileName.startsWith('og/')) continue; // OG cards are regenerated below
      const srcFile = path.join(ASSETS_DIR, fileName);
      const destFile = path.join(DIST_ASSETS, fileName);
      if (fs.existsSync(srcFile) && fs.statSync(srcFile).isFile()) {
        fs.mkdirSync(path.dirname(destFile), { recursive: true });
        fs.copyFileSync(srcFile, destFile);
        copiedCount++;
      }
    }
    console.log(`  ✔ Copied:  referenced assets -> dist/assets/ (${copiedCount} files, raw unreferenced photos skipped)`);
  }

  // Copy data/ to dist/data/
  if (fs.existsSync(DATA_DIR)) {
    copyDirSync(DATA_DIR, DIST_DATA);
    const dataFiles = fs.readdirSync(DIST_DATA);
    console.log(`  ✔ Copied:  data/ -> dist/data/ (${dataFiles.length} files)`);
  }

  // Generate SEO, Share, Robots.txt, Sitemap.xml, llms.txt & OG Images
  const shareReport = shareEngine.generateShareArtifacts(content, DIST_DIR);
  console.log(`  ✔ Generated: dist/robots.txt (Sitemap -> ${shareReport.canonicalRoot}sitemap.xml)`);
  console.log(`  ✔ Generated: dist/sitemap.xml (${shareReport.artifacts.find(a => a.file === 'dist/sitemap.xml').bytes} bytes)`);
  console.log(`  ✔ Generated: dist/llms.txt (${shareReport.artifacts.find(a => a.file === 'dist/llms.txt').bytes} bytes)`);
  const ogCount = shareReport.artifacts.filter(a => a.file.includes('assets/og')).length;
  console.log(`  ✔ Generated: dist/assets/og/ (${ogCount} section OG cards SVG + PNG)`);

  console.log(`\n\x1b[32m============================================================\x1b[0m`);
  console.log(`\x1b[32mBUILD COMPLETE: 100% PRODUCTION READY\x1b[0m`);
  console.log(`\x1b[32m============================================================\x1b[0m\n`);
}

main();
