/**
 * ============================================================
 *  Student Result Management System — script.js
 *
 *  Modules:
 *    1. CONFIG           — subjects, grade thresholds, constants
 *    2. STORAGE          — localStorage read/write/delete helpers
 *    3. VALIDATION       — per-field and full-form validation
 *    4. CALCULATION      — total, avg, %, grade, pass/fail
 *    5. RESULT RENDERER  — populate & animate the result card
 *    6. LIST RENDERER    — render marks list table with search/filter/sort
 *    7. EXPORT           — CSV download
 *    8. UI HELPERS       — tab switching, modal, reset, print
 *    9. INIT             — page load setup
 * ============================================================
 */

/* ==============================================================
   1. CONFIG
   ============================================================== */

const SUBJECTS = [
  { id: 'tamil',   label: 'Tamil'         },
  { id: 'english', label: 'English'       },
  { id: 'maths',   label: 'Maths'         },
  { id: 'science', label: 'Science'       },
  { id: 'social',  label: 'Social Science'},
];

const PASS_MARK        = 35;    // minimum marks per subject to pass
const MAX_PER_SUBJECT  = 100;   // maximum marks per subject
const TOPPER_THRESHOLD = 95;    // % above which student is "topper"
const STORAGE_KEY      = 'srms_students'; // localStorage key

const GRADE_THRESHOLDS = [
  { min: 90, grade: 'A+' },
  { min: 75, grade: 'A'  },
  { min: 60, grade: 'B'  },
  { min: 45, grade: 'C'  },
  { min: 35, grade: 'D'  },
];


/* ==============================================================
   2. STORAGE MODULE
   ============================================================== */

/**
 * Load all saved student records from localStorage.
 * @returns {Array} array of student result objects
 */
function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load records:', e);
    return [];
  }
}

/**
 * Save the full records array back to localStorage.
 * @param {Array} records
 */
function saveRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save records:', e);
    alert('Storage error: Could not save record. Your browser storage may be full.');
  }
}

/**
 * Append a single result to localStorage.
 * Duplicate register numbers are overwritten (update existing).
 * @param {Object} result — output of computeResult()
 */
function appendRecord(result) {
  const records = loadRecords();
  // Check for duplicate register number — update if exists
  const existingIdx = records.findIndex(
    r => r.regNo.toLowerCase() === result.regNo.toLowerCase()
  );
  if (existingIdx !== -1) {
    records[existingIdx] = result; // overwrite
  } else {
    records.push(result);
  }
  saveRecords(records);
  updateTabCount();
}

/**
 * Delete a single record by register number.
 * @param {string} regNo
 */
function deleteRecord(regNo) {
  const records = loadRecords().filter(
    r => r.regNo.toLowerCase() !== regNo.toLowerCase()
  );
  saveRecords(records);
  updateTabCount();
  renderList();
}

/**
 * Delete ALL records from localStorage.
 */
function clearAll() {
  localStorage.removeItem(STORAGE_KEY);
  updateTabCount();
  closeModal();
  renderList();
}

/**
 * Update the count badge on the Marks List tab.
 */
function updateTabCount() {
  const count = loadRecords().length;
  document.getElementById('tabCount').textContent = count;
}


/* ==============================================================
   3. VALIDATION MODULE
   ============================================================== */

function validateTextField(id, errId) {
  const input = document.getElementById(id);
  const err   = document.getElementById(errId);
  if (!input.value.trim()) { showError(input, err); return false; }
  clearError(input, err);
  return true;
}

function validateMarksField(id, errId) {
  const input = document.getElementById(id);
  const err   = document.getElementById(errId);
  const raw   = input.value.trim();
  if (raw === '' || isNaN(raw) || Number(raw) < 0 || Number(raw) > 100) {
    showError(input, err); return false;
  }
  clearError(input, err);
  return true;
}

function showError(input, errSpan) {
  input.classList.add('error-field');
  errSpan.classList.add('show');
}

function clearError(input, errSpan) {
  input.classList.remove('error-field');
  errSpan.classList.remove('show');
}

function validateForm() {
  let valid = true;
  if (!validateTextField('studentName', 'nameErr')) valid = false;
  if (!validateTextField('regNumber',   'regErr'))  valid = false;
  SUBJECTS.forEach(sub => {
    if (!validateMarksField(sub.id, sub.id + 'Err')) valid = false;
  });
  return valid;
}


/* ==============================================================
   4. CALCULATION ENGINE
   ============================================================== */

function computeResult() {
  const name  = document.getElementById('studentName').value.trim();
  const regNo = document.getElementById('regNumber').value.trim();

  const subjectResults = SUBJECTS.map(sub => ({
    label:  sub.label,
    marks:  Number(document.getElementById(sub.id).value),
    passed: Number(document.getElementById(sub.id).value) >= PASS_MARK,
  }));

  const total      = subjectResults.reduce((s, r) => s + r.marks, 0);
  const average    = total / subjectResults.length;
  const percentage = (total / (SUBJECTS.length * MAX_PER_SUBJECT)) * 100;
  const overallPass = subjectResults.every(s => s.passed);

  let grade = 'F';
  if (overallPass) {
    const found = GRADE_THRESHOLDS.find(g => percentage >= g.min);
    grade = found ? found.grade : 'F';
  }

  return {
    name,
    regNo,
    subjectResults,
    total,
    average:    parseFloat(average.toFixed(2)),
    percentage: parseFloat(percentage.toFixed(2)),
    grade,
    overallPass,
    isTopper:   overallPass && percentage >= TOPPER_THRESHOLD,
    examDate:   formatDate(new Date()),
    savedAt:    Date.now(),   // timestamp for sorting
  };
}

function formatDate(date) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun',
                  'Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${String(date.getDate()).padStart(2,'0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}


/* ==============================================================
   5. RESULT RENDERER
   ============================================================== */

function renderResult(result) {
  // Meta
  document.getElementById('resName').textContent = result.name;
  document.getElementById('resReg').textContent  = result.regNo;
  document.getElementById('resDate').textContent = result.examDate;
  document.getElementById('gradeBadge').textContent = result.grade;

  // Marks table
  const tbody = document.getElementById('marksTableBody');
  tbody.innerHTML = '';
  result.subjectResults.forEach((sub, idx) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${String(idx + 1).padStart(2,'0')}</td>
      <td>${sub.label}</td>
      <td>${MAX_PER_SUBJECT}</td>
      <td class="${!sub.passed ? 'low-mark' : ''}">${sub.marks}</td>
      <td class="${sub.passed ? 'status-pass' : 'status-fail'}">${sub.passed ? '✔ Pass' : '✘ Fail'}</td>
    `;
    row.style.opacity = '0';
    row.style.transform = 'translateX(-12px)';
    tbody.appendChild(row);
    setTimeout(() => {
      row.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
      row.style.opacity    = '1';
      row.style.transform  = 'translateX(0)';
    }, idx * 80);
  });

  // Summary stats
  document.getElementById('resTotal').textContent = result.total;
  document.getElementById('resAvg').textContent   = result.average;
  document.getElementById('resPerc').textContent  = result.percentage;
  const statusEl = document.getElementById('resStatus');
  statusEl.textContent = result.overallPass ? 'PASS' : 'FAIL';
  statusEl.className   = 's-value status-value ' + (result.overallPass ? 'pass' : 'fail');

  // Progress bar
  document.getElementById('progressPct').textContent = result.percentage + '%';
  const fill = document.getElementById('progressFill');
  fill.style.width = '0%';
  setTimeout(() => {
    fill.style.width = Math.min(result.percentage, 100) + '%';
    fill.style.background = result.percentage >= 75
      ? 'linear-gradient(90deg,#1a2e45,#c9a84c)'
      : result.percentage >= 50
        ? 'linear-gradient(90deg,#1a2e45,#d68910)'
        : 'linear-gradient(90deg,#1a2e45,#c0392b)';
  }, 400);

  // Topper banner
  const banner = document.getElementById('topperBanner');
  result.isTopper ? banner.classList.remove('hidden') : banner.classList.add('hidden');
}


/* ==============================================================
   6. LIST RENDERER
   ============================================================== */

/**
 * Render the marks list table applying current search/filter/sort.
 * Called on page load, after every save/delete, and on input events.
 */
function renderList() {
  let records = loadRecords();

  // --- Search ---
  const query = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  if (query) {
    records = records.filter(r =>
      r.name.toLowerCase().includes(query) ||
      r.regNo.toLowerCase().includes(query)
    );
  }

  // --- Filter ---
  const filter = document.getElementById('filterStatus')?.value || 'all';
  if (filter === 'pass') records = records.filter(r => r.overallPass);
  if (filter === 'fail') records = records.filter(r => !r.overallPass);

  // --- Sort ---
  const sort = document.getElementById('sortBy')?.value || 'date-desc';
  records.sort((a, b) => {
    if (sort === 'date-desc') return (b.savedAt || 0) - (a.savedAt || 0);
    if (sort === 'date-asc')  return (a.savedAt || 0) - (b.savedAt || 0);
    if (sort === 'perc-desc') return b.percentage - a.percentage;
    if (sort === 'perc-asc')  return a.percentage - b.percentage;
    if (sort === 'name-asc')  return a.name.localeCompare(b.name);
    return 0;
  });

  // --- Stats bar (over ALL records, not filtered) ---
  renderStatsBar();

  // --- Sub-label ---
  const total = loadRecords().length;
  document.getElementById('listSub').textContent =
    `${total} student${total !== 1 ? 's' : ''} saved` +
    (records.length !== total ? ` · ${records.length} shown` : '');

  const tbody = document.getElementById('listTableBody');
  tbody.innerHTML = '';

  if (records.length === 0) {
    document.getElementById('listTableWrap').classList.add('hidden');
    document.getElementById('emptyState').classList.remove('hidden');
    return;
  }

  document.getElementById('listTableWrap').classList.remove('hidden');
  document.getElementById('emptyState').classList.add('hidden');

  records.forEach((r, idx) => {
    const tr = document.createElement('tr');
    if (r.isTopper) tr.classList.add('topper-row');

    // Build marks cells — highlight fails
    const marksCells = r.subjectResults.map(s =>
      `<td class="${!s.passed ? 'low-mark' : ''}">${s.marks}</td>`
    ).join('');

    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td class="col-name">${escapeHtml(r.name)}</td>
      <td class="col-reg">${escapeHtml(r.regNo)}</td>
      ${marksCells}
      <td><strong>${r.total}</strong></td>
      <td class="col-pct" style="color:${percentColor(r.percentage)}">${r.percentage}%</td>
      <td><strong>${r.grade}</strong></td>
      <td class="${r.overallPass ? 'status-pass' : 'status-fail'}">${r.overallPass ? '✔ Pass' : '✘ Fail'}</td>
      <td style="font-size:0.78rem;color:var(--text-light)">${r.examDate}</td>
      <td>
        <button class="btn-delete" onclick="deleteRecord('${escapeHtml(r.regNo)}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          Delete
        </button>
      </td>
    `;

    // Stagger animation
    tr.style.opacity = '0';
    tr.style.transform = 'translateX(-10px)';
    tbody.appendChild(tr);
    setTimeout(() => {
      tr.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      tr.style.opacity    = '1';
      tr.style.transform  = 'translateX(0)';
    }, idx * 40);
  });
}

/**
 * Render the statistics chips above the table.
 */
function renderStatsBar() {
  const all     = loadRecords();
  const total   = all.length;
  const passed  = all.filter(r => r.overallPass).length;
  const failed  = total - passed;
  const toppers = all.filter(r => r.isTopper).length;
  const avgPerc = total
    ? (all.reduce((s, r) => s + r.percentage, 0) / total).toFixed(1)
    : 0;
  const highest = total
    ? Math.max(...all.map(r => r.percentage))
    : 0;

  const bar = document.getElementById('statsBar');
  if (!bar) return;

  bar.innerHTML = total === 0 ? '' : `
    <div class="stat-chip">
      <span>Total</span><span class="chip-num">${total}</span>
    </div>
    <div class="stat-chip green">
      <span>Pass</span><span class="chip-num">${passed}</span>
    </div>
    <div class="stat-chip red">
      <span>Fail</span><span class="chip-num">${failed}</span>
    </div>
    <div class="stat-chip amber">
      <span>Class Avg</span><span class="chip-num">${avgPerc}%</span>
    </div>
    <div class="stat-chip">
      <span>Highest</span><span class="chip-num">${highest}%</span>
    </div>
    <div class="stat-chip amber">
      <span>Toppers</span><span class="chip-num">${toppers}</span>
    </div>
  `;
}

/** Returns a CSS colour string based on percentage */
function percentColor(pct) {
  if (pct >= 75) return 'var(--pass-green)';
  if (pct >= 45) return 'var(--warn-amber)';
  return 'var(--fail-red)';
}

/** Escapes HTML special chars to prevent XSS in innerHTML */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}


/* ==============================================================
   7. EXPORT MODULE
   ============================================================== */

/**
 * Export all saved records to a CSV file and trigger download.
 */
function exportCSV() {
  const records = loadRecords();
  if (records.length === 0) {
    alert('No records to export.');
    return;
  }

  // CSV headers
  const headers = [
    'S.No','Name','Register No.',
    'Tamil','English','Maths','Science','Social Science',
    'Total','Average','Percentage','Grade','Result','Date'
  ];

  const rows = records.map((r, i) => {
    const marks = r.subjectResults.map(s => s.marks);
    return [
      i + 1,
      `"${r.name}"`,
      `"${r.regNo}"`,
      ...marks,
      r.total,
      r.average,
      r.percentage + '%',
      r.grade,
      r.overallPass ? 'Pass' : 'Fail',
      `"${r.examDate}"`
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href     = url;
  link.download = `student_results_${formatDate(new Date()).replace(/ /g,'_')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


/* ==============================================================
   8. UI HELPERS
   ============================================================== */

/**
 * Switch between "enter" and "list" tabs.
 * @param {'enter'|'list'} tab
 */
function switchTab(tab) {
  const pageEnter  = document.getElementById('pageEnter');
  const pageList   = document.getElementById('pageList');
  const btnEnter   = document.getElementById('tabEnter');
  const btnList    = document.getElementById('tabList');

  if (tab === 'enter') {
    pageEnter.classList.remove('hidden');
    pageList.classList.add('hidden');
    btnEnter.classList.add('active');
    btnList.classList.remove('active');
  } else {
    pageEnter.classList.add('hidden');
    pageList.classList.remove('hidden');
    btnEnter.classList.remove('active');
    btnList.classList.add('active');
    renderList(); // refresh list each time we open it
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Show the confirm-clear-all modal */
function confirmClearAll() {
  document.getElementById('confirmModal').classList.remove('hidden');
}

/** Close the confirm modal */
function closeModal() {
  document.getElementById('confirmModal').classList.add('hidden');
}

/** Reset the input form and hide the result card */
function resetForm() {
  document.getElementById('studentName').value = '';
  document.getElementById('regNumber').value   = '';
  SUBJECTS.forEach(sub => { document.getElementById(sub.id).value = ''; });

  document.querySelectorAll('input').forEach(i => i.classList.remove('error-field'));
  document.querySelectorAll('.error-msg').forEach(e => e.classList.remove('show'));

  document.getElementById('resultSection').classList.add('hidden');
  document.getElementById('progressFill').style.width = '0%';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Open the browser print dialog */
function printResult() {
  window.print();
}

/** Alias: reset form for a new student entry */
function newStudent() {
  resetForm();
}


/* ==============================================================
   MAIN ENTRY POINT: calculateResult
   ============================================================== */

/**
 * Validate → Compute → Save to localStorage → Render → Show result card
 */
function calculateResult() {
  // 1. Validate
  if (!validateForm()) {
    const firstErr = document.querySelector('.error-field');
    if (firstErr) firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  // 2. Compute
  const result = computeResult();

  // 3. Save to localStorage
  appendRecord(result);

  // 4. Render result card
  renderResult(result);

  // 5. Show result section
  const resultSection = document.getElementById('resultSection');
  resultSection.classList.remove('hidden');
  setTimeout(() => {
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}


/* ==============================================================
   9. INITIALISATION
   ============================================================== */
(function init() {
  // Show correct initial tab
  switchTab('enter');

  // Populate tab count badge
  updateTabCount();

  // Enter key support on all inputs
  document.querySelectorAll('input').forEach(input => {
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') calculateResult();
    });
  });

  // Live error clearing for marks fields
  document.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (input.value !== '' && v >= 0 && v <= 100) {
        input.classList.remove('error-field');
        const errEl = document.getElementById(input.id + 'Err');
        if (errEl) errEl.classList.remove('show');
      }
    });
  });

  // Live error clearing for text fields
  document.querySelectorAll('input[type="text"]').forEach(input => {
    input.addEventListener('input', () => {
      if (input.value.trim()) {
        input.classList.remove('error-field');
        const errId = input.id === 'studentName' ? 'nameErr' : 'regErr';
        const errEl = document.getElementById(errId);
        if (errEl) errEl.classList.remove('show');
      }
    });
  });

  // Close modal on overlay click
  document.getElementById('confirmModal').addEventListener('click', function(e) {
    if (e.target === this) closeModal();
  });

  console.log('✅ Student Result Management System initialised.');
})();
