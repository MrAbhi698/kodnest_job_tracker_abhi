import './style.css'
import { jobs } from './data/jobs'

const appContainer = document.getElementById('app-container');
const navLinks = document.querySelectorAll('[data-link]');
const hamburgerBtn = document.getElementById('hamburger-btn');
const navLinksContainer = document.getElementById('nav-links');
const jobModal = document.getElementById('job-modal');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');

// Create Toast Container
const toastContainer = document.createElement('div');
toastContainer.className = 'toast-container';
document.body.appendChild(toastContainer);

// Persistence Utilities
const getSavedJobIds = () => JSON.parse(localStorage.getItem('saved_jobs') || '[]');
const saveJobId = (id) => {
  const saved = getSavedJobIds();
  if (!saved.some(savedId => savedId == id)) {
    saved.push(id);
    localStorage.setItem('saved_jobs', JSON.stringify(saved));
  }
};
const removeJobId = (id) => {
  const saved = getSavedJobIds().filter(jobId => jobId != id);
  localStorage.setItem('saved_jobs', JSON.stringify(saved));
};

const getPreferences = () => JSON.parse(localStorage.getItem('jobTrackerPreferences') || 'null');
const savePreferences = (prefs) => localStorage.setItem('jobTrackerPreferences', JSON.stringify(prefs));

const getTodayKey = () => `jobTrackerDigest_${new Date().toISOString().split('T')[0]}`;
const getStoredDigest = () => JSON.parse(localStorage.getItem(getTodayKey()) || 'null');
const saveDigest = (digest) => localStorage.setItem(getTodayKey(), JSON.stringify(digest));

const getJobStatuses = () => JSON.parse(localStorage.getItem('jobTrackerStatus') || '{}');
const saveJobStatus = (id, status) => {
  const statuses = getJobStatuses();
  statuses[id] = status;
  localStorage.setItem('jobTrackerStatus', JSON.stringify(statuses));
  logStatusHistory(id, status);
};
window.saveJobStatus = (id, status) => { // Exposed to window
  saveJobStatus(id, status);
  render(window.location.pathname);
};

const getHistory = () => JSON.parse(localStorage.getItem('jobTrackerHistory') || '[]');
const logStatusHistory = (id, status) => {
  const history = getHistory();
  const job = jobs.find(j => j.id == id);
  if (!job) return;

  history.unshift({
    jobId: id,
    title: job.title,
    company: job.company,
    status: status,
    date: new Date().toISOString()
  });

  localStorage.setItem('jobTrackerHistory', JSON.stringify(history.slice(0, 20)));
};

// Test Checklist Utilities
const getTestStatus = () => JSON.parse(localStorage.getItem('jobTrackerTests') || '{}');
const saveTestToggle = (id, value) => {
  const tests = getTestStatus();
  tests[id] = value;
  localStorage.setItem('jobTrackerTests', JSON.stringify(tests));
  render(window.location.pathname);
};
window.saveTestToggle = saveTestToggle; // Exposed to window

window.toggleTest = (id) => {
  const tests = getTestStatus();
  saveTestToggle(id, !tests[id]);
};

window.resetTests = () => { // Already exposed, but the diff implies a different internal resetTests. Keeping existing.
  localStorage.removeItem('jobTrackerTests');
  render(window.location.pathname);
};

const testItems = [
  { id: 'prefs_persist', label: 'Preferences persist after refresh', hint: 'Change settings, refresh, and check if they hold.' },
  { id: 'match_calc', label: 'Match score calculates correctly', hint: 'Verify score adds up to 100% based on keywords/skills.' },
  { id: 'toggle_works', label: '"Show only matches" toggle works', hint: 'Toggle it on dashboard and see jobs filter by threshold.' },
  { id: 'save_persist', label: 'Save job persists after refresh', hint: 'Save a job, refresh, and check Saved tab.' },
  { id: 'apply_tab', label: 'Apply opens in new tab', hint: 'Click Apply and ensure it doesn\'t leave the app.' },
  { id: 'status_persist', label: 'Status update persists after refresh', hint: 'Change job status, refresh, check if same status shows.' },
  { id: 'status_filter', label: 'Status filter works correctly', hint: 'Filter by "Applied" and confirm results.' },
  { id: 'digest_score', label: 'Digest generates top 10 by score', hint: 'Check if highest match scores are at the top of digest.' },
  { id: 'digest_persist', label: 'Digest persists for the day', hint: 'Generate digest, refresh, ensure same jobs remain.' },
  { id: 'no_errors', label: 'No console errors on main pages', hint: 'Open DevTools (F12) and check for red errors.' }
];

// NEW: Proof & Submission Utilities
const getSubmissionLinks = () => JSON.parse(localStorage.getItem('jobTrackerSubmission') || '{ "lovable": "", "github": "", "vercel": "" }');
const saveSubmissionLink = (key, value) => {
  const links = getSubmissionLinks();
  links[key] = value;
  localStorage.setItem('jobTrackerSubmission', JSON.stringify(links));
};
window.saveSubmissionLink = saveSubmissionLink; // Exposed to window

window.saveProofLink = (key, value) => {
  saveSubmissionLink(key, value);
  // No refresh needed for inputs usually, but good for reactivity
  render(window.location.pathname);
};

const validateUrl = (url) => {
  try {
    new URL(url);
    return true;
  } catch (_) {
    return false;
  }
};

const getProjectStatus = () => {
  const tests = getTestStatus();
  const passedCount = testItems.filter(item => tests[item.id]).length;
  const links = getSubmissionLinks();
  const linksProvided = links.lovable && links.github && links.vercel;
  const linksValid = validateUrl(links.lovable) && validateUrl(links.github) && validateUrl(links.vercel);

  if (passedCount === testItems.length && linksProvided && linksValid) return 'Shipped';
  if (passedCount > 0 || linksProvided) return 'In Progress';
  return 'Not Started';
};

/**
 * Toast Notification
 */
const showToast = (message) => {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

/**
 * Match Score Engine
 */
const calculateMatchScore = (job, prefs) => {
  if (!prefs) return 0;
  let score = 0;

  const keywords = prefs.roleKeywords.split(',').map(k => k.trim().toLowerCase()).filter(k => k);
  const title = job.title.toLowerCase();
  const desc = job.description.toLowerCase();

  const titleMatch = keywords.some(k => title.includes(k));
  const descMatch = keywords.some(k => desc.includes(k));

  if (titleMatch) score += 25;
  if (descMatch) score += 15;
  if (prefs.preferredLocations.includes(job.location)) score += 15;
  if (prefs.preferredMode.includes(job.mode)) score += 10;
  if (job.experience === prefs.experienceLevel) score += 10;

  const userSkills = prefs.skills.split(',').map(s => s.trim().toLowerCase()).filter(s => s);
  const jobSkills = job.skills.map(s => s.toLowerCase());
  if (userSkills.some(s => jobSkills.includes(s))) score += 15;

  if (job.postedDaysAgo <= 2) score += 5;
  if (job.source === 'LinkedIn') score += 5;

  return Math.min(score, 100);
};

const getScoreClass = (score) => {
  if (score >= 80) return 'score-high';
  if (score >= 60) return 'score-mid';
  if (score >= 40) return 'score-neutral';
  return 'score-low';
};

/**
 * Renders a job card
 */
const createJobCard = (job, isSaved, prefs) => {
  const score = job._matchScore || calculateMatchScore(job, prefs);
  const scoreClass = getScoreClass(score);
  const statuses = getJobStatuses();
  const currentStatus = statuses[job.id] || 'not_applied';

  const statusLabel = currentStatus.split('_').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');

  return `
    <div class="card job-card">
      <div class="job-card-header">
        <div>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
            <h3 style="margin-bottom: 0;">${job.title}</h3>
            ${prefs ? `<span class="badge badge-score ${scoreClass}">${score}% Match</span>` : ''}
            <span class="status-badge status-${currentStatus}">${statusLabel}</span>
          </div>
          <div class="serif" style="font-size: 1.125rem; opacity: 0.8;">${job.company}</div>
        </div>
        <span class="badge badge-source">${job.source}</span>
      </div>
      <div class="job-meta">
        <span>📍 ${job.location} • ${job.mode}</span>
        <span>💼 ${job.experience} exp</span>
        <span class="job-salary">${job.salaryRange}</span>
      </div>
      <div class="muted" style="font-size: 0.75rem;">Posted ${job.postedDaysAgo} days ago</div>
      
      <div class="job-actions" style="margin-top: var(--space-2)">
        <a href="${job.applyUrl}" target="_blank" class="btn btn-primary btn-sm">Apply Now</a>
        <button class="btn btn-secondary btn-sm" onclick="window.viewJob('${job.id}')">View</button>
        <button class="btn ${isSaved ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="${isSaved ? `window.unsaveJob('${job.id}')` : `window.saveJob('${job.id}')`}">
          ${isSaved ? 'Saved' : 'Save'}
        </button>
      </div>
      <div class="filter-group" style="margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;">
        <label style="font-size: 0.75rem;">Update Status</label>
        <select onchange="window.saveJobStatus('${job.id}', this.value)" style="font-size: 0.75rem; padding: 4px 8px;">
          <option value="not_applied" ${currentStatus === 'not_applied' ? 'selected' : ''}>Not Applied</option>
          <option value="applied" ${currentStatus === 'applied' ? 'selected' : ''}>Applied</option>
          <option value="rejected" ${currentStatus === 'rejected' ? 'selected' : ''}>Rejected</option>
          <option value="selected" ${currentStatus === 'selected' ? 'selected' : ''}>Selected</option>
        </select>
      </div>
    </div>
  `;
};

/**
 * Global functions for button clicks
 */
window.updateStatus = (id, status) => {
  saveJobStatus(id, status);
  const statusLabel = status.split('_').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
  showToast(`Status updated: ${statusLabel}`);
  render(window.location.pathname);
};

window.viewJob = (id) => {
  const job = jobs.find(j => j.id == id); // Use loose equality for string/number comparison
  if (!job) return;
  modalBody.innerHTML = `
    <h3 style="margin-bottom: 4px;">${job.title}</h3>
    <div style="font-weight: 600; color: var(--accent-color); margin-bottom: 16px;">${job.company}</div>
    <div class="job-meta" style="margin-bottom: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.875rem;">
      <div>📍 ${job.location}</div>
      <div>💻 ${job.mode}</div>
      <div>💼 ${job.experience}</div>
      <div style="font-weight: 700;">💰 ${job.salaryRange}</div>
    </div>
    <div class="text-block">
      <h4 style="margin-bottom: 8px;">Description</h4>
      <p style="font-size: 0.9375rem; line-height: 1.5; color: var(--text-secondary);">${job.description}</p>
      
      <h4 style="margin-top: 20px; margin-bottom: 12px;">Skills Needed</h4>
      <div style="display: flex; flex-wrap: wrap; gap: 6px;">
        ${job.skills.map(s => `<span class="skill-tag">${s}</span>`).join('')}
      </div>
    </div>
    <div style="margin-top: 32px;">
      <a href="${job.applyUrl}" target="_blank" class="btn btn-primary" style="width: 100%;">Apply on ${job.source}</a>
    </div>
  `;
  jobModal.classList.add('active');
};

window.toggleSaveJob = (id) => {
  const savedIds = getSavedJobIds();
  const isSaved = savedIds.some(jobId => jobId == id);
  if (isSaved) {
    removeJobId(id);
    showToast('Job removed from shortlist');
  } else {
    saveJobId(id);
    showToast('Job saved to shortlist');
  }
  render(window.location.pathname);
};

window.saveJob = (id) => {
  saveJobId(id);
  showToast('Job saved to shortlist');
  render(window.location.pathname);
};

window.unsaveJob = (id) => {
  removeJobId(id);
  showToast('Job removed from shortlist');
  render(window.location.pathname);
};

window.toggleTest = (id) => {
  const tests = getTestStatus();
  saveTestToggle(id, !tests[id]);
};

window.resetTests = resetTests;

window.saveProofLink = (key, value) => {
  saveSubmissionLink(key, value);
  render(window.location.pathname);
};

window.copySubmissionText = () => {
  const links = getSubmissionLinks();
  if (!links.lovable || !links.github || !links.vercel) {
    alert('Please provide all 3 required links.');
    return;
  }

  const text = `------------------------------------------
Job Notification Tracker — Final Submission

Lovable Project:
${links.lovable}

GitHub Repository:
${links.github}

Live Deployment:
${links.vercel}

Core Features:
- Intelligent match scoring
- Daily digest simulation
- Status tracking
- Test checklist enforced
------------------------------------------`;

  navigator.clipboard.writeText(text).then(() => {
    alert('Submission text copied to clipboard.');
  });
};

modalClose.addEventListener('click', () => jobModal.classList.remove('active'));
jobModal.addEventListener('click', (e) => {
  if (e.target === jobModal) jobModal.classList.remove('active');
});

/**
 * Digest Logic
 */
window.generateTodayDigest = () => {
  const prefs = getPreferences();
  if (!prefs) return;

  const scoredJobs = jobs.map(job => ({
    ...job,
    _matchScore: calculateMatchScore(job, prefs)
  }));

  const topJobs = scoredJobs
    .sort((a, b) => b._matchScore - a._matchScore || a.postedDaysAgo - b.postedDaysAgo)
    .slice(0, 10);

  saveDigest(topJobs);
  render('/digest');
};

window.copyDigestToClipboard = () => {
  const digest = getStoredDigest();
  if (!digest) return;

  const text = `Top 10 Jobs For You — 9AM Digest\nGenerated: ${new Date().toLocaleDateString()}\n\n` +
    digest.map((j, i) => `${i + 1}. ${j.title} at ${j.company}\n   ${j.location} | ${j.experience} exp | ${j._matchScore}% Match\n   Apply: ${j.applyUrl}`).join('\n\n') +
    `\n\nThis digest was generated based on your preferences.`;

  navigator.clipboard.writeText(text).then(() => {
    alert('Digest copied to clipboard.');
  });
};

window.createEmailDraft = () => {
  const digest = getStoredDigest();
  if (!digest) return;

  const subject = "My 9AM Job Digest";
  const body = `Top 10 Jobs For You — 9AM Digest\r\nGenerated: ${new Date().toLocaleDateString()}\r\n\r\n` +
    digest.map((j, i) => `${i + 1}. ${j.title} at ${j.company}\r\n   ${j.location} | ${j.experience} exp | ${j._matchScore}% Match\r\n   Apply: ${j.applyUrl}`).join('\r\n\r\n') +
    `\r\n\r\nThis digest was generated based on your preferences.`;

  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

/**
 * Filter Bar Component
 */
const renderFilterBar = (filters, prefs) => `
  <div class="filter-bar">
    <div class="filter-group">
      <label>Search Roles</label>
      <input type="text" id="filter-search" placeholder="Search title or company..." value="${filters.search || ''}">
    </div>
    <div class="filter-group">
      <label>Location</label>
      <select id="filter-location">
        <option value="">All Locations</option>
        <option value="Bengaluru" ${filters.location === 'Bengaluru' ? 'selected' : ''}>Bengaluru</option>
        <option value="Chennai" ${filters.location === 'Chennai' ? 'selected' : ''}>Chennai</option>
        <option value="Remote" ${filters.location === 'Remote' ? 'selected' : ''}>Remote</option>
        <option value="Hyderabad" ${filters.location === 'Hyderabad' ? 'selected' : ''}>Hyderabad</option>
        <option value="Mumbai" ${filters.location === 'Mumbai' ? 'selected' : ''}>Mumbai</option>
      </select>
    </div>
    <div class="filter-group">
      <label>Mode</label>
      <select id="filter-mode">
        <option value="">All Modes</option>
        <option value="Remote" ${filters.mode === 'Remote' ? 'selected' : ''}>Remote</option>
        <option value="Hybrid" ${filters.mode === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
        <option value="Onsite" ${filters.mode === 'Onsite' ? 'selected' : ''}>Onsite</option>
      </select>
    </div>
    <div class="filter-group">
      <label>Status</label>
      <select id="filter-status">
        <option value="">All Statuses</option>
        <option value="not_applied" ${filters.status === 'not_applied' ? 'selected' : ''}>Not Applied</option>
        <option value="applied" ${filters.status === 'applied' ? 'selected' : ''}>Applied</option>
        <option value="rejected" ${filters.status === 'rejected' ? 'selected' : ''}>Rejected</option>
        <option value="selected" ${filters.status === 'selected' ? 'selected' : ''}>Selected</option>
      </select>
    </div>
    <div class="filter-group">
      <label>Source</label>
      <select id="filter-source">
        <option value="">All Sources</option>
        <option value="LinkedIn" ${filters.source === 'LinkedIn' ? 'selected' : ''}>LinkedIn</option>
        <option value="Naukri" ${filters.source === 'Naukri' ? 'selected' : ''}>Naukri</option>
        <option value="Indeed" ${filters.source === 'Indeed' ? 'selected' : ''}>Indeed</option>
      </select>
    </div>
    <div class="filter-group">
      <label>Sort By</label>
      <select id="filter-sort">
        <option value="latest" ${filters.sort === 'latest' ? 'selected' : ''}>Latest Post</option>
        <option value="score" ${filters.sort === 'score' ? 'selected' : ''}>Match Score</option>
        <option value="salary" ${filters.sort === 'salary' ? 'selected' : ''}>Salary</option>
      </select>
    </div>
  </div>
  ${prefs ? `
    <div class="toggle-container">
      <label class="switch">
        <input type="checkbox" id="match-threshold-toggle" ${filters.showOnlyMatches ? 'checked' : ''}>
        <span class="slider"></span>
      </label>
      <span>Show only jobs above my threshold (${prefs.minMatchScore}%)</span>
    </div>
  ` : ''}
`;

// Initial filter state
let currentFilters = {
  search: '',
  location: '',
  mode: '',
  status: '',
  source: '',
  sort: 'latest',
  showOnlyMatches: false
};

const extractSalary = (range) => {
  if (range.includes('month')) return 1;
  const match = range.match(/(\d+)/);
  return match ? parseInt(match[0]) : 0;
};

const filterJobs = (allJobs, filters, prefs) => {
  const statuses = getJobStatuses();
  let filtered = allJobs.map(job => ({
    ...job,
    _matchScore: calculateMatchScore(job, prefs)
  }));

  filtered = filtered.filter(job => {
    const jobStatus = statuses[job.id] || 'not_applied';
    const searchMatch = !filters.search ||
      job.title.toLowerCase().includes(filters.search.toLowerCase()) ||
      job.company.toLowerCase().includes(filters.search.toLowerCase());
    const locationMatch = !filters.location || job.location.includes(filters.location);
    const modeMatch = !filters.mode || job.mode === filters.mode;
    const statusMatch = !filters.status || jobStatus === filters.status;
    const sourceMatch = !filters.source || job.source === filters.source;
    const thresholdMatch = !filters.showOnlyMatches || !prefs || job._matchScore >= prefs.minMatchScore;

    return searchMatch && locationMatch && modeMatch && statusMatch && sourceMatch && thresholdMatch;
  });

  if (filters.sort === 'latest') {
    filtered.sort((a, b) => a.postedDaysAgo - b.postedDaysAgo);
  } else if (filters.sort === 'score') {
    filtered.sort((a, b) => b._matchScore - a._matchScore);
  } else if (filters.sort === 'salary') {
    filtered.sort((a, b) => extractSalary(b.salaryRange) - extractSalary(a.salaryRange));
  }

  return filtered;
};

/**
 * Listeners
 */
const attachFilterListeners = () => {
  const controls = ['filter-search', 'filter-location', 'filter-mode', 'filter-status', 'filter-source', 'filter-sort'];
  controls.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const field = id.replace('filter-', '');
      currentFilters[field] = e.target.value;
      render(window.location.pathname);
    });
  });

  const thresholdToggle = document.getElementById('match-threshold-toggle');
  if (thresholdToggle) {
    thresholdToggle.addEventListener('change', (e) => {
      currentFilters.showOnlyMatches = e.target.checked;
      render(window.location.pathname);
    });
  }
};

const attachSettingsListeners = () => {
  const settingsForm = document.getElementById('settings-form');
  if (!settingsForm) return;

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(settingsForm);
    const prefs = {
      roleKeywords: formData.get('roleKeywords'),
      preferredLocations: Array.from(document.querySelectorAll('#preferredLocations option:checked')).map(el => el.value),
      preferredMode: Array.from(document.querySelectorAll('input[name="preferredMode"]:checked')).map(el => el.value),
      experienceLevel: formData.get('experienceLevel'),
      skills: formData.get('skills'),
      minMatchScore: parseInt(formData.get('minMatchScore'))
    };
    savePreferences(prefs);
    alert('Preferences saved successfully.');
    navigate('/dashboard');
  });

  const rangeInput = document.getElementById('minMatchScore');
  const rangeValue = document.getElementById('match-threshold-value');
  if (rangeInput && rangeValue) {
    rangeInput.addEventListener('input', (e) => {
      rangeValue.textContent = `${e.target.value}%`;
    });
  }
};

const routes = {
  '/': {
    render: () => `
      <section class="hero">
        <div class="workspace-container" style="flex-direction: column; padding: var(--space-5) var(--space-3);">
          <h1>Stop Missing <br/>The Right Jobs.</h1>
          <p>Precision-matched job discovery delivered daily at 9AM. No noise, just relevant opportunities for your career path.</p>
          <div>
            <a href="/settings" class="btn btn-primary" data-link>Start Tracking</a>
          </div>
        </div>
      </section>
    `
  },
  '/dashboard': {
    render: () => {
      const prefs = getPreferences();
      const filtered = filterJobs(jobs, currentFilters, prefs);
      const savedIds = getSavedJobIds();

      return `
        <section class="context-header">
          <h1>Active Streams</h1>
          <p class="muted">Live job feeds matching your professional profile.</p>
        </section>
        
        <main class="workspace-container" style="flex-direction: column;">
          ${!prefs ? `<div class="match-banner">Set your preferences in <a href="/settings" data-link style="text-decoration: underline; font-weight: 600;">Settings</a> to activate intelligent matching.</div>` : ''}
          ${renderFilterBar(currentFilters, prefs)}
          
          <div class="job-grid">
            ${filtered.length > 0 ?
          filtered.map(job => createJobCard(job, savedIds.some(id => id == job.id), prefs)).join('') :
          `<div class="empty-state"><h3>No roles match your criteria.</h3><p>Adjust filters or lower your match threshold.</p></div>`
        }
          </div>
        </main>
      `;
    },
    onMount: attachFilterListeners
  },
  '/saved': {
    render: () => {
      const prefs = getPreferences();
      const savedIds = getSavedJobIds();
      const savedJobs = jobs.filter(j => savedIds.some(id => id == j.id));
      const filtered = filterJobs(savedJobs, currentFilters, prefs);

      return `
        <section class="context-header"><h1>Shortlist</h1><p class="muted">Tracked opportunities for your consideration.</p></section>
        <main class="workspace-container" style="flex-direction: column;">
          ${renderFilterBar(currentFilters, prefs)}
          <div class="job-grid">
            ${filtered.length > 0 ?
          filtered.map(job => createJobCard(job, true, prefs)).join('') :
          `<div class="empty-state"><h3>Shortlist is empty.</h3><p>Save interesting jobs from your dashboard.</p><a href="/dashboard" class="btn btn-secondary" data-link>Explore Dashboard</a></div>`
        }
          </div>
        </main>
      `;
    },
    onMount: attachFilterListeners
  },
  '/settings': {
    render: () => {
      const prefs = getPreferences() || { roleKeywords: '', preferredLocations: [], preferredMode: [], experienceLevel: '', skills: '', minMatchScore: 40 };
      return `
        <section class="context-header">
          <h1>Track Settings</h1>
          <p class="muted">Refine your intelligent discovery engine parameters.</p>
        </section>
        <main class="workspace-container" style="flex-direction: column; align-items: center;">
          <div class="card" style="max-width: 600px; width: 100%;">
            <form id="settings-form">
              <div class="filter-group" style="margin-bottom: 24px;">
                <label>Role Keywords</label>
                <input type="text" name="roleKeywords" value="${prefs.roleKeywords}" placeholder="e.g. Frontend, React, Senior">
                <div class="muted" style="font-size: 0.75rem; margin-top: 4px;">Comma separated terms used for match scoring.</div>
              </div>

              <div class="filter-group" style="margin-bottom: 24px;">
                <label>Preferred Locations</label>
                <select id="preferredLocations" name="preferredLocations" multiple style="height: 120px;">
                  <option value="Bengaluru" ${prefs.preferredLocations.includes('Bengaluru') ? 'selected' : ''}>Bengaluru</option>
                  <option value="Chennai" ${prefs.preferredLocations.includes('Chennai') ? 'selected' : ''}>Chennai</option>
                  <option value="Hyderabad" ${prefs.preferredLocations.includes('Hyderabad') ? 'selected' : ''}>Hyderabad</option>
                  <option value="Mumbai" ${prefs.preferredLocations.includes('Mumbai') ? 'selected' : ''}>Mumbai</option>
                  <option value="Remote" ${prefs.preferredLocations.includes('Remote') ? 'selected' : ''}>Remote Only</option>
                </select>
                <div class="muted" style="font-size: 0.75rem; margin-top: 4px;">Hold Ctrl (Cmd) to select multiple.</div>
              </div>

              <div class="filter-group" style="margin-bottom: 24px;">
                <label>Work Mode</label>
                <div class="checkbox-group">
                  <label class="checkbox-item"><input type="checkbox" name="preferredMode" value="Remote" ${prefs.preferredMode.includes('Remote') ? 'checked' : ''}> Remote</label>
                  <label class="checkbox-item"><input type="checkbox" name="preferredMode" value="Hybrid" ${prefs.preferredMode.includes('Hybrid') ? 'checked' : ''}> Hybrid</label>
                  <label class="checkbox-item"><input type="checkbox" name="preferredMode" value="Onsite" ${prefs.preferredMode.includes('Onsite') ? 'checked' : ''}> Onsite</label>
                </div>
              </div>

              <div class="filter-group" style="margin-bottom: 24px;">
                <label>Experience Level</label>
                <select name="experienceLevel">
                  <option value="">Select Level</option>
                  <option value="Fresher" ${prefs.experienceLevel === 'Fresher' ? 'selected' : ''}>Fresher</option>
                  <option value="1-3" ${prefs.experienceLevel === '1-3' ? 'selected' : ''}>1-3 Years</option>
                </select>
              </div>

              <div class="filter-group" style="margin-bottom: 24px;">
                <label>Skills</label>
                <textarea name="skills" rows="3" placeholder="React, Node.js, CSS...">${prefs.skills}</textarea>
              </div>

              <div class="filter-group slider-container" style="margin-bottom: 32px;">
                <label style="display: flex; justify-content: space-between;">
                  <span>Minimum Match Score</span>
                  <span id="match-threshold-value" style="font-weight: 700; color: var(--accent-color);">${prefs.minMatchScore}%</span>
                </label>
                <input type="range" id="minMatchScore" name="minMatchScore" min="0" max="100" step="5" value="${prefs.minMatchScore}">
                <div class="muted" style="font-size: 0.75rem; margin-top: 8px;">Only jobs meeting this threshold will trigger daily digests.</div>
              </div>

              <button type="submit" class="btn btn-primary" style="width: 100%;">Save Preferences</button>
            </form>
          </div>
        </main>`;
    },
    onMount: attachSettingsListeners
  },
  '/digest': {
    render: () => {
      const prefs = getPreferences();
      if (!prefs) {
        return `
          <section class="context-header">
            <h1>Daily Briefing</h1>
            <div class="card" style="text-align: center; padding: var(--space-5); border-style: dashed;">
              <div style="font-size: 3rem; margin-bottom: 20px;">🗞️</div>
              <h3>Preferences Required</h3>
              <p>Set your discovery parameters in Settings to activate your personalized 9AM briefing.</p>
              <a href="/settings" class="btn btn-primary" data-link>Configure Engine</a>
            </div>
          </section>`;
      }

      const todayDigest = getStoredDigest();
      const todayString = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const history = getHistory();

      return `
        <section class="context-header">
          <h1>Daily Briefing</h1>
          <p class="muted">Top 10 opportunities for ${todayString}.</p>
        </section>

        <main class="workspace-container" style="flex-direction: column;">
          <div class="digest-actions">
            <button class="btn btn-primary btn-sm" onclick="window.generateTodayDigest()">Regenerate Edition</button>
            ${todayDigest ? `
              <button class="btn btn-secondary btn-sm" onclick="window.copyDigestToClipboard()">Copy to Clipboard</button>
              <button class="btn btn-secondary btn-sm" onclick="window.createEmailDraft()">Send via Email</button>
            ` : ''}
          </div>

          ${todayDigest ? `
          <div class="digest-email-card">
            <div class="digest-header">
              <h2 style="color: white; margin-bottom: 8px;">The 9AM Digest</h2>
              <div style="font-size: 0.875rem; opacity: 0.8;">${todayString}</div>
            </div>
            
            <div class="digest-body">
              ${todayDigest.map(job => `
                <div class="digest-job-item">
                  <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <h4>${job.title}</h4>
                    <span style="color: var(--accent-color); font-weight: 700;">${job._matchScore}% Match</span>
                  </div>
                  <div class="digest-job-meta">${job.company} • ${job.location} • ${job.experience} exp</div>
                  <a href="${job.applyUrl}" target="_blank" class="btn btn-primary btn-sm">View & Apply</a>
                </div>
              `).join('')}
            </div>

            <div class="digest-footer">
              <p>Based on your profile: ${prefs.roleKeywords}</p>
              <div class="simulation-note">This is a simulated 9AM delivery state.</div>
            </div>
          </div>` : `
          <div class="card" style="max-width: 600px; width:100%; margin: 0 auto; text-align: center; padding: var(--space-5);">
            <h3>Morning Edition Pending</h3>
            <p>Generate your 9AM digest to see today's top opportunities.</p>
            <button class="btn btn-primary" onclick="window.generateTodayDigest()">Generate Edition</button>
          </div>`}

          <div class="history-section" style="max-width: 600px; width:100%; margin: var(--space-4) auto 0;">
            <h3 style="margin-bottom: var(--space-3);">Interaction Pulse</h3>
            ${history.length > 0 ? history.map(item => `
              <div class="history-item">
                <div>
                  <div style="font-weight: 600;">${item.title}</div>
                  <div style="font-size: 0.8125rem; opacity: 0.6;">${item.company}</div>
                </div>
                <div class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</div>
              </div>
            `).join('') : '<p class="muted">No recent activity logged.</p>'}
          </div>
        </main>`;
    }
  },
  '/jt/07-test': {
    render: () => {
      const tests = getTestStatus();
      const passedCount = testItems.filter(item => tests[item.id]).length;
      const isComplete = passedCount === testItems.length;

      return `
        <section class="context-header">
          <h1>System Integrity</h1>
          <p class="muted">Checklist for final validation of the tracking engine.</p>
        </section>
        <main class="workspace-container" style="flex-direction: column; align-items: center;">
          <div class="checklist-container">
            <div class="test-summary">
              <div>
                <div style="font-size: 1.5rem; font-weight: 700;">${passedCount} / ${testItems.length}</div>
                <div class="muted" style="font-size: 0.875rem;">Quality Gates Passed</div>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="window.resetTests()">Reset All</button>
            </div>
            
            ${!isComplete ? '<div class="test-warning">⚠️ Complete all tests to authorize final shipment.</div>' : ''}

            <div style="margin-top: var(--space-3);">
              ${testItems.map(item => `
                <div class="checklist-item">
                  <input type="checkbox" id="${item.id}" ${tests[item.id] ? 'checked' : ''} onchange="window.toggleTest('${item.id}')">
                  <label for="${item.id}">${item.label}</label>
                  <span class="tooltip-icon" data-hint="${item.hint}">?</span>
                </div>
              `).join('')}
            </div>

            <div style="margin-top: var(--space-4); text-align: center;">
              <a href="/jt/08-ship" class="btn ${isComplete ? 'btn-primary' : 'btn-secondary'}" ${!isComplete ? 'disabled' : ''} data-link>Authorize Shipment</a>
            </div>
          </div>
        </main>
      `;
    }
  },
  '/jt/08-ship': {
    render: () => `
      <main style="min-height: 80vh; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at center, var(--accent-glow) 0%, transparent 70%);">
        <div class="card" style="max-width: 600px; width: 100%; text-align: center; padding: 80px 40px; border: none; box-shadow: var(--shadow-xl); animation: slideUp 1s var(--transition-ease);">
          <div style="font-size: 5rem; margin-bottom: 24px;">🛸</div>
          <h1 style="font-size: 3rem; margin-bottom: 12px;">Mission Success</h1>
          <p class="muted" style="font-size: 1.125rem; margin-bottom: 40px;">System synchronized. Persistence verified. Data streams active. All systems are green for production.</p>
          <div style="padding: 20px; background: var(--bg-subtle); border-radius: var(--radius-md); margin-bottom: 40px; font-weight: 700; color: var(--utility-color);">
             ✓ Project 1 Shipped: ${new Date().toLocaleDateString()}
          </div>
          <a href="/dashboard" class="btn btn-primary" style="padding: 16px 40px;" data-link>Enter Dashboard</a>
        </div>
      </main>
    `
  },
  '/jt/proof': {
    render: () => {
      const tests = getTestStatus();
      const passedCount = testItems.filter(item => tests[item.id]).length;
      const links = getSubmissionLinks();
      const status = getProjectStatus();

      const steps = [
        { label: 'Branding & Aesthetics', done: true },
        { label: 'Data Injection', done: true },
        { label: 'Match Engine', done: true },
        { label: 'User Controls', done: true },
        { label: 'Digest Simulator', done: true },
        { label: 'Status Tracking', done: true },
        { label: 'Integrity Checklist', done: passedCount === testItems.length },
        { label: 'Artifact Submission', done: links.lovable && links.github && links.vercel }
      ];

      return `
        <section class="context-header">
          <h1>Final Inspection</h1>
          <p class="muted">Validation of artifacts and features for Project 1.</p>
        </section>
        <main class="workspace-container" style="flex-direction: column; align-items: center;">
          <div class="card" style="max-width: 600px; width: 100%;">
            <h3>Manifest Status: <span style="color: ${status === 'Shipped' ? 'var(--utility-color)' : 'var(--accent-color)'}">${status}</span></h3>
            <div style="margin-top: 24px;">
              ${steps.map(step => `
                <div class="step-indicator ${step.done ? 'done' : 'pending'}">
                  <span>${step.label}</span>
                  <span>${step.done ? '✓' : '○'}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card" style="max-width: 600px; width: 100%; margin-top: var(--space-3);">
            <h3>Submission Portal</h3>
            <div style="margin-top: 20px;">
              <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.875rem; margin-bottom: 8px;">Lovable Project URL</label>
                <input type="text" placeholder="https://lovable.dev/..." value="${links.lovable}" oninput="window.saveProofLink('lovable', this.value)">
              </div>
              <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.875rem; margin-bottom: 8px;">GitHub Repository URL</label>
                <input type="text" placeholder="https://github.com/..." value="${links.github}" oninput="window.saveProofLink('github', this.value)">
              </div>
              <div style="margin-bottom: 24px;">
                <label style="display: block; font-size: 0.875rem; margin-bottom: 8px;">Vercel Deployment URL</label>
                <input type="text" placeholder="https://...vercel.app" value="${links.vercel}" oninput="window.saveProofLink('vercel', this.value)">
              </div>
              <button class="btn btn-primary" style="width: 100%;" onclick="window.copySubmissionText()">Generate Submission Text</button>
            </div>
          </div>
        </main>
      `;
    }
  }
};

function render(path) {
  // ROUTE GUARD: Check if /jt/08-ship is accessible
  if (path === '/jt/08-ship') {
    const tests = getTestStatus();
    const passedCount = testItems.filter(item => tests[item.id]).length;
    const links = getSubmissionLinks();
    const linksComplete = links.lovable && links.github && links.vercel && validateUrl(links.lovable) && validateUrl(links.github) && validateUrl(links.vercel);

    if (passedCount < testItems.length || !linksComplete) {
      // Show lock screen if blocked
      appContainer.innerHTML = `
        <section class="context-header"><h1>Restricted Access</h1></section>
        <main class="workspace-container" style="flex-direction: column; align-items: center;">
          <div class="lock-screen">
            <span class="lock-icon">🔒</span>
            <h3>Final Ship Locked</h3>
            <p>You must complete all 10 system integrity tests and provide valid artifact links before accessing the shipment phase.</p>
            <div style="margin-top: var(--space-3); display: flex; gap: 12px;">
              <a href="/jt/07-test" class="btn btn-secondary" data-link>Test Checklist</a>
              <a href="/jt/proof" class="btn btn-primary" data-link>Provide Links</a>
            </div>
          </div>
        </main>
      `;
      return;
    }
  }

  const route = routes[path] || routes['/'];
  appContainer.innerHTML = route.render();
  if (route.onMount) route.onMount();
  navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === path));
  navLinksContainer.classList.remove('mobile-open');
  window.scrollTo(0, 0);
}

function navigate(url) {
  window.history.pushState(null, null, url);
  render(url);
}

document.body.addEventListener('click', e => {
  const link = e.target.closest('[data-link]');
  if (link) { e.preventDefault(); navigate(link.getAttribute('href')); }
});

window.addEventListener('popstate', () => render(window.location.pathname));
hamburgerBtn.addEventListener('click', () => navLinksContainer.classList.toggle('mobile-open'));

render(window.location.pathname);
