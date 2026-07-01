// ============================================================
// ShiftLink — Dashboard Logic
// ============================================================

// ---- State ----
let allTasks = [];
let activeFilter = { shift: 'all', status: 'all' };
let activeDateFilter = { quick: 'all', month: '', year: '' };
let currentView = 'card'; // 'card' | 'list'
let currentUser = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  currentUser = Auth.requireAuth();
  if (!currentUser) return;

  initNavbar();
  checkApiConfig();
  loadTasks();
  setGreeting();
  buildYearOptions(); // NEW: populate year dropdown
});

function initNavbar() {
  const badge = document.getElementById('nav-shift-badge');
  const avatar = document.getElementById('nav-avatar');
  const dName = document.getElementById('dropdown-name');
  const dUser = document.getElementById('dropdown-username');

  badge.textContent  = currentUser.shift === 'day' ? '☀️ กะเช้า' : '🌙 กะกลางคืน';
  badge.className    = 'nav-shift-badge ' + currentUser.shift;
  avatar.textContent = Utils.getInitials(currentUser.displayName);
  dName.textContent  = currentUser.displayName;
  dUser.textContent  = '@' + currentUser.username;
}

function checkApiConfig() {
  const banner = document.getElementById('setup-banner');
  if (typeof API !== 'undefined' &&
      API.ping.toString().includes('YOUR_APPS_SCRIPT')) {
    banner.style.display = 'flex';
  }
}

function setGreeting() {
  const hour = new Date().getHours();
  let greeting = '';
  if (hour >= 5 && hour < 12)       greeting = '🌅 อรุณสวัสดิ์';
  else if (hour >= 12 && hour < 18) greeting = '🌞 สวัสดีตอนบ่าย';
  else if (hour >= 18 && hour < 22) greeting = '🌆 สวัสดีตอนเย็น';
  else                               greeting = '🌙 สวัสดีตอนดึก';

  document.getElementById('greeting-text').textContent =
    `${greeting}, ${currentUser.displayName} — ${new Date().toLocaleDateString('th-TH', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}`;
}

function toggleDropdown() {
  const menu = document.getElementById('nav-dropdown-menu');
  const avatar = document.getElementById('nav-avatar');
  const isOpen = menu.classList.toggle('open');
  avatar.setAttribute('aria-expanded', isOpen);
}

// Close dropdown on outside click
document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('nav-dropdown');
  if (dropdown && !dropdown.contains(e.target)) {
    document.getElementById('nav-dropdown-menu').classList.remove('open');
  }
});

// ---- Load Tasks ----
async function loadTasks() {
  const refreshBtn = document.getElementById('refresh-btn');
  refreshBtn.textContent = '⏳ กำลังโหลด...';
  refreshBtn.disabled = true;

  showSkeletons();

  try {
    const result = await API.getTasks('all');
    if (result.success) {
      allTasks = result.tasks || [];
      renderAll();
    } else {
      showError('ไม่สามารถโหลดข้อมูลได้: ' + (result.error || 'ไม่ทราบสาเหตุ'));
    }
  } catch (err) {
    showError('ไม่สามารถเชื่อมต่อ API ได้ — กรุณาตั้งค่า Apps Script URL ในไฟล์ js/api.js');
    // Demo mode: load sample tasks
    allTasks = getDemoTasks();
    renderAll();
  } finally {
    refreshBtn.textContent = '🔄 รีเฟรช';
    refreshBtn.disabled = false;
  }
}

// ---- Render ----
function renderAll() {
  const filtered = applyFilters(allTasks);
  updateStats(allTasks);
  splitAndRender(filtered);
}

function applyFilters(tasks) {
  return tasks.filter(t => {
    // Shift filter
    const shiftOk = activeFilter.shift === 'all' ||
                    t.shiftTarget === activeFilter.shift ||
                    t.shiftTarget === 'both';
    // Status filter
    const statusOk = activeFilter.status === 'all' || t.status === activeFilter.status;

    // Date filter
    const dateOk = applyDateFilter(t.createdAt);

    return shiftOk && statusOk && dateOk;
  });
}

function splitAndRender(tasks) {
  // Assigned BY me
  const assigned = tasks.filter(t => t.assignedBy === currentUser.id);
  // Assigned TO my shift (not by me)
  const incoming = tasks.filter(t =>
    t.assignedBy !== currentUser.id &&
    (t.shiftTarget === currentUser.shift || t.shiftTarget === 'both')
  );

  renderList('list-assigned', 'count-assigned', assigned);
  renderList('list-incoming', 'count-incoming', incoming);
}

function renderList(listId, countId, tasks) {
  const listEl  = document.getElementById(listId);
  const countEl = document.getElementById(countId);
  countEl.textContent = tasks.length;

  if (tasks.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-title">ไม่มีงานในขณะนี้</div>
        <div class="empty-state-text">ไม่พบงานที่ตรงกับตัวกรองที่เลือก</div>
      </div>`;
    return;
  }

  if (currentView === 'list') {
    listEl.classList.add('list-view');
    listEl.innerHTML = tasks.map(t => buildTaskRow(t)).join('');
  } else {
    listEl.classList.remove('list-view');
    listEl.innerHTML = tasks.map(t => buildTaskCard(t)).join('');
  }
}

function buildTaskCard(task) {
  const statusLabel   = Utils.getStatusLabel(task.status);
  const statusClass   = Utils.getStatusBadgeClass(task.status);
  const priorityLabel = Utils.getPriorityLabel(task.priority);
  const priorityClass = Utils.getPriorityBadgeClass(task.priority);
  const shiftLabel    = Utils.getShiftLabel(task.shiftTarget);
  const shiftClass    = Utils.getShiftBadgeClass(task.shiftTarget);
  const timeAgo       = Utils.formatDateShort(task.createdAt);
  const notesCount    = Array.isArray(task.notes) ? task.notes.length : 0;
  const doneClass     = task.status === 'done' ? 'done' : '';

  return `
    <a class="task-card priority-${task.priority} ${doneClass} animate-fade-up"
       href="task-detail.html?id=${encodeURIComponent(task.id)}"
       id="task-card-${task.id}">
      <div class="task-card-header">
        <div class="task-card-title">${escapeHtml(task.title)}</div>
        <span class="badge ${priorityClass}">${priorityLabel}</span>
      </div>
      ${task.description
        ? `<div class="task-card-desc">${escapeHtml(task.description)}</div>`
        : ''}
      <div class="task-card-footer">
        <div class="task-card-meta">
          <span class="badge ${statusClass}">
            <span class="badge-dot"></span>${statusLabel}
          </span>
          <span class="badge ${shiftClass}">${shiftLabel}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          ${notesCount > 0
            ? `<span class="task-card-time">💬 ${notesCount}</span>`
            : ''}
          <span class="task-card-time">🕐 ${timeAgo}</span>
        </div>
      </div>
      <div class="task-card-author" style="margin-top:8px;font-size:0.72rem;color:var(--text-muted);">
        โดย: ${escapeHtml(task.assignedByName || '—')}
      </div>
    </a>`;
}

function buildTaskRow(task) {
  const statusLabel   = Utils.getStatusLabel(task.status);
  const statusClass   = Utils.getStatusBadgeClass(task.status);
  const priorityLabel = Utils.getPriorityLabel(task.priority);
  const priorityClass = Utils.getPriorityBadgeClass(task.priority);
  const shiftLabel    = Utils.getShiftLabel(task.shiftTarget);
  const shiftClass    = Utils.getShiftBadgeClass(task.shiftTarget);
  const dateStr       = Utils.formatDate(task.createdAt);
  const doneClass     = task.status === 'done' ? 'done' : '';

  return `
    <a class="task-row priority-${task.priority} ${doneClass} animate-fade-up"
       href="task-detail.html?id=${encodeURIComponent(task.id)}"
       id="task-row-${task.id}">
      <div>
        <div class="task-row-title">${escapeHtml(task.title)}</div>
        <div class="task-row-by">โดย: ${escapeHtml(task.assignedByName || '—')}</div>
      </div>
      <span class="badge ${statusClass}" style="justify-self:start;">
        <span class="badge-dot"></span>${statusLabel}
      </span>
      <span class="badge ${priorityClass}" style="justify-self:start;">${priorityLabel}</span>
      <span class="badge ${shiftClass}" style="justify-self:start;">${shiftLabel}</span>
      <span style="font-size:0.75rem;color:var(--text-muted);">${dateStr}</span>
      <span class="task-row-arrow">›</span>
    </a>`;
}

function updateStats(tasks) {
  document.getElementById('stat-total').textContent   = tasks.length;
  document.getElementById('stat-pending').textContent = tasks.filter(t => t.status === 'pending').length;
  document.getElementById('stat-progress').textContent= tasks.filter(t => t.status === 'in-progress').length;
  document.getElementById('stat-done').textContent    = tasks.filter(t => t.status === 'done').length;
}

function showSkeletons() {
  const skel = `
    <div class="skeleton skeleton-card animate-fade-in"></div>
    <div class="skeleton skeleton-card animate-fade-in"></div>
    <div class="skeleton skeleton-card animate-fade-in"></div>
  `;
  document.getElementById('list-assigned').innerHTML = skel;
  document.getElementById('list-incoming').innerHTML = skel;
}

function showError(msg) {
  Toast.show(msg, 'error', 5000);
}

// ---- View Toggle ----
function setView(view) {
  currentView = view;

  // Update button states
  document.getElementById('view-card-btn').classList.toggle('active', view === 'card');
  document.getElementById('view-list-btn').classList.toggle('active', view === 'list');

  // Show/hide list header
  const listHeader = document.getElementById('list-view-header');
  listHeader.style.display = view === 'list' ? 'grid' : 'none';

  // Re-render
  renderAll();
}

// ---- Filters ----
function filterBy(type, value) {
  activeFilter[type] = value;

  // Update tab UI
  const tabGroup = document.getElementById('filter-' + type);
  tabGroup.querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.val === value);
  });

  renderAll();
}

// ---- Date Filter Functions ----

function buildYearOptions() {
  const select = document.getElementById('filter-year-select');
  const currentYear = new Date().getFullYear();
  // Show current year ± 2
  for (let y = currentYear + 1; y >= currentYear - 2; y--) {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y + 543; // พ.ศ.
    if (y === currentYear) opt.selected = false;
    select.appendChild(opt);
  }
}

function filterDateQuick(val) {
  activeDateFilter = { quick: val, month: '', year: '' };

  // Reset manual selects
  document.getElementById('filter-month-select').value = '';
  document.getElementById('filter-year-select').value  = '';

  // Update quick tab UI
  document.getElementById('filter-date-quick').querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.val === val);
  });

  updateDateActiveLabel();
  renderAll();
}

function filterDateManual() {
  const month = document.getElementById('filter-month-select').value;
  const year  = document.getElementById('filter-year-select').value;

  activeDateFilter = { quick: 'manual', month, year };

  // Deactivate quick tabs (none active)
  document.getElementById('filter-date-quick').querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.remove('active');
  });

  updateDateActiveLabel();
  renderAll();
}

function resetDateFilter() {
  activeDateFilter = { quick: 'all', month: '', year: '' };
  document.getElementById('filter-month-select').value = '';
  document.getElementById('filter-year-select').value  = '';
  document.getElementById('filter-date-quick').querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.val === 'all');
  });
  updateDateActiveLabel();
  renderAll();
}

function updateDateActiveLabel() {
  const label   = document.getElementById('date-active-label');
  const text    = document.getElementById('date-active-text');
  const resetBtn = document.getElementById('date-reset-btn');

  const isActive = activeDateFilter.quick !== 'all' ||
                   activeDateFilter.month !== ''     ||
                   activeDateFilter.year  !== '';

  label.style.display    = isActive ? 'inline-flex' : 'none';
  resetBtn.style.display = isActive ? 'inline-flex' : 'none';

  const monthNames = ['','มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                      'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
  const quickLabels = { today: 'วันนี้', week: 'สัปดาห์นี้', month: 'เดือนนี้' };

  if (activeDateFilter.quick !== 'all' && activeDateFilter.quick !== 'manual') {
    text.textContent = quickLabels[activeDateFilter.quick] || '';
  } else if (activeDateFilter.month || activeDateFilter.year) {
    const m = activeDateFilter.month ? monthNames[parseInt(activeDateFilter.month)] : '';
    const y = activeDateFilter.year  ? (parseInt(activeDateFilter.year) + 543) + '' : '';
    text.textContent = [m, y].filter(Boolean).join(' ');
  }
}

function applyDateFilter(isoString) {
  if (activeDateFilter.quick === 'all' && !activeDateFilter.month && !activeDateFilter.year) {
    return true; // no filter
  }

  if (!isoString) return false;
  const d = new Date(isoString);
  const now = new Date();

  if (activeDateFilter.quick === 'today') {
    return d.toDateString() === now.toDateString();
  }

  if (activeDateFilter.quick === 'week') {
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek;
  }

  if (activeDateFilter.quick === 'month') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }

  // Manual month/year
  const m = activeDateFilter.month ? parseInt(activeDateFilter.month) : null;
  const y = activeDateFilter.year  ? parseInt(activeDateFilter.year)  : null;
  const matchMonth = m === null || (d.getMonth() + 1) === m;
  const matchYear  = y === null || d.getFullYear() === y;
  return matchMonth && matchYear;
}

// ---- Export Functions ----

function getFilteredTasksForExport() {
  return applyFilters(allTasks);
}

function getExportLabel() {
  const monthNames = ['','มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                    'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
  const quickLabels = { all: 'ทั้งหมด', today: 'วันนี้', week: 'สัปดาห์นี้', month: 'เดือนนี้' };

  if (activeDateFilter.quick !== 'all' && activeDateFilter.quick !== 'manual') {
    return quickLabels[activeDateFilter.quick];
  }
  if (activeDateFilter.month || activeDateFilter.year) {
    const m = activeDateFilter.month ? monthNames[parseInt(activeDateFilter.month)] : '';
    const y = activeDateFilter.year  ? (parseInt(activeDateFilter.year) + 543) : '';
    return [m, y].filter(Boolean).join(' พ.ศ. ');
  }
  return 'ทั้งหมด';
}

function exportExcel() {
  const tasks = getFilteredTasksForExport();
  if (tasks.length === 0) {
    Toast.show('ไม่มีข้อมูลที่จะ export', 'warning');
    return;
  }

  const label = getExportLabel();
  const shiftMap  = { all: 'ทั้งหมด', day: 'กะเช้า', night: 'กะกลางคืน', both: 'ทุกกะ' };
  const statusMap = { pending: 'รอดำเนินการ', 'in-progress': 'กำลังทำ', done: 'เสร็จแล้ว' };
  const priMap    = { low: 'ต่ำ', medium: 'ปานกลาง', high: 'ด่วน' };

  // Build CSV content (UTF-8 BOM for Excel Thai)
  const BOM = '\uFEFF';
  const headers = ['ลำดับ','หัวข้องาน','รายละเอียด','สถานะ','ความสำคัญ','กะเป้าหมาย','ฝากโดย','วันที่สร้าง','อัปเดตล่าสุด','วันที่เสร็จ'];

  const rows = tasks.map((t, i) => [
    i + 1,
    csvCell(t.title),
    csvCell(t.description),
    statusMap[t.status] || t.status,
    priMap[t.priority] || t.priority,
    shiftMap[t.shiftTarget] || t.shiftTarget,
    csvCell(t.assignedByName),
    formatDateCSV(t.createdAt),
    formatDateCSV(t.updatedAt),
    formatDateCSV(t.completedAt)
  ]);

  const csvContent = BOM + [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ShiftLink_รายงาน_${label}_${formatDateFilename()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  Toast.show(`ดาวน์โหลด Excel สำเร็จ (${tasks.length} รายการ) 📊`, 'success');
}

function exportPDF() {
  const tasks = getFilteredTasksForExport();
  if (tasks.length === 0) {
    Toast.show('ไม่มีข้อมูลที่จะ export', 'warning');
    return;
  }

  const label = getExportLabel();
  const shiftMap  = { day: '☀️ กะเช้า', night: '🌙 กะกลางคืน', both: '🔄 ทุกกะ' };
  const statusMap = {
    pending:      { label: '⏳ รอดำเนินการ', color: '#F59E0B' },
    'in-progress':{ label: '🔧 กำลังทำ',    color: '#3B82F6' },
    done:         { label: '✅ เสร็จแล้ว',       color: '#10B981' }
  };
  const priMap = {
    high:   { label: 'ด่วน',       color: '#F87171' },
    medium: { label: 'ปานกลาง', color: '#FCD34D' },
    low:    { label: 'ต่ำ',       color: '#6EE7B7' }
  };

  const stats = {
    total:    tasks.length,
    pending:  tasks.filter(t => t.status === 'pending').length,
    progress: tasks.filter(t => t.status === 'in-progress').length,
    done:     tasks.filter(t => t.status === 'done').length
  };

  const tableRows = tasks.map((t, i) => {
    const s   = statusMap[t.status] || { label: t.status, color: '#888' };
    const p   = priMap[t.priority]  || { label: t.priority, color: '#888' };
    const bg  = i % 2 === 0 ? '#f8faff' : '#ffffff';
    return `
      <tr style="background:${bg};">
        <td style="padding:8px 10px;color:#666;font-size:12px;">${i+1}</td>
        <td style="padding:8px 10px;font-weight:600;font-size:13px;max-width:220px;">${escapeHtml(t.title)}</td>
        <td style="padding:8px 10px;">
          <span style="display:inline-block;padding:3px 8px;border-radius:12px;font-size:11px;
                       font-weight:700;background:${s.color}22;color:${s.color};">${s.label}</span>
        </td>
        <td style="padding:8px 10px;">
          <span style="display:inline-block;padding:3px 8px;border-radius:12px;font-size:11px;
                       font-weight:700;background:${p.color}22;color:${p.color}88;">${p.label}</span>
        </td>
        <td style="padding:8px 10px;font-size:12px;color:#555;">${shiftMap[t.shiftTarget] || t.shiftTarget}</td>
        <td style="padding:8px 10px;font-size:12px;color:#555;">${escapeHtml(t.assignedByName || '—')}</td>
        <td style="padding:8px 10px;font-size:11px;color:#777;">${formatDateCSV(t.createdAt)}</td>
        <td style="padding:8px 10px;font-size:11px;color:#777;">${formatDateCSV(t.completedAt) || '—'}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <title>ShiftLink — รายงาน ${label}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; padding: 32px; }
    .header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24px; }
    .logo   { font-size: 22px; font-weight: 800; color: #00D4AA; letter-spacing: -1px; }
    .logo span { color: #6C63FF; }
    .title  { font-size: 18px; font-weight: 700; margin-top: 4px; }
    .subtitle { font-size: 13px; color: #64748b; margin-top: 2px; }
    .stats-row { display: flex; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
    .stat-box  { flex: 1; min-width: 100px; padding: 14px 18px; border-radius: 10px; text-align: center; }
    .stat-num  { font-size: 28px; font-weight: 800; }
    .stat-lbl  { font-size: 11px; color: #64748b; margin-top: 2px; }
    table  { width: 100%; border-collapse: collapse; font-size: 13px; }
    thead  { background: #0f1729; color: #e8f0fe; }
    thead th { padding: 10px 10px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
    tbody tr:hover { background: #f0fdf4 !important; }
    .footer { margin-top: 20px; font-size: 11px; color: #94a3b8; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="logo">📡 Shift<span>Link</span></div>
      <div class="title">รายงานการฝากงาน: ${label}</div>
      <div class="subtitle">สร้างเมื่อ: ${new Date().toLocaleDateString('th-TH', {year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'})}</div>
    </div>
    <div class="subtitle" style="text-align:right;"><b>${currentUser ? currentUser.displayName : ''}</b><br/>${currentUser ? (currentUser.shift === 'day' ? '☀️ กะเช้า' : '🌙 กะกลางคืน') : ''}</div>
  </div>

  <div class="stats-row">
    <div class="stat-box" style="background:#e8f0fe;">
      <div class="stat-num" style="color:#4DA6FF;">${stats.total}</div>
      <div class="stat-lbl">งานทั้งหมด</div>
    </div>
    <div class="stat-box" style="background:#fff7ed;">
      <div class="stat-num" style="color:#F59E0B;">${stats.pending}</div>
      <div class="stat-lbl">รอดำเนินการ</div>
    </div>
    <div class="stat-box" style="background:#eff6ff;">
      <div class="stat-num" style="color:#3B82F6;">${stats.progress}</div>
      <div class="stat-lbl">กำลังทำ</div>
    </div>
    <div class="stat-box" style="background:#f0fdf4;">
      <div class="stat-num" style="color:#10B981;">${stats.done}</div>
      <div class="stat-lbl">เสร็จแล้ว</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th><th>หัวข้องาน</th><th>สถานะ</th><th>ความสำคัญ</th><th>กะเป้าหมาย</th><th>ฝากโดย</th><th>วันที่สร้าง</th><th>วันที่เสร็จ</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
  </table>

  <div class="footer">สร้างโดย ShiftLink • ไม่เปิดเผยข้อมูล</div>
</body>
</html>`;

  const win = window.open('', '_blank');
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.print();
  }, 600);

  Toast.show(`เปิดหน้าตัวอย่าง PDF (กด Ctrl+P หรือ พิมพ์เพื่อบันทึก) 📄`, 'info', 5000);
}

// Date helpers for export
function formatDateCSV(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d)) return '';
  return d.toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

function formatDateFilename() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}

function csvCell(str) {
  if (!str) return '';
  const s = String(str).replace(/"/g, '""');
  return `"${s}"`;
}

// ---- Create Task Modal ----
function openCreateModal() {
  document.getElementById('create-modal').classList.add('open');
  document.getElementById('task-title').focus();
}

// ---- Image Upload State ----
let selectedImages = []; // [{ dataUrl, name }]
const MAX_IMAGES = 5;
const MAX_SIZE_MB = 5;

function handleImageSelect(event) {
  addImageFiles(Array.from(event.target.files));
  event.target.value = '';
}

function addImageFiles(files) {
  const errorEl = document.getElementById('create-error');
  for (const file of files) {
    if (selectedImages.length >= MAX_IMAGES) {
      errorEl.textContent = `⚠️ เพิ่มรูปได้สูงสุด ${MAX_IMAGES} รูป`;
      errorEl.style.display = 'flex';
      break;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      errorEl.textContent = `⚠️ "${file.name}" ขนาดเกิน ${MAX_SIZE_MB}MB`;
      errorEl.style.display = 'flex';
      continue;
    }
    if (!file.type.startsWith('image/')) continue;
    const reader = new FileReader();
    reader.onload = (e) => {
      resizeImage(e.target.result, 1200, 0.85, (dataUrl) => {
        const idx = selectedImages.length;
        selectedImages.push({ dataUrl, name: file.name });
        renderPreviewItem(idx, dataUrl);
        if (selectedImages.length >= MAX_IMAGES)
          document.getElementById('img-upload-placeholder').style.display = 'none';
      });
    };
    reader.readAsDataURL(file);
  }
}

function resizeImage(dataUrl, maxDim, quality, cb) {
  const img = new Image();
  img.onload = () => {
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      if (width > height) { height = Math.round(height * maxDim / width); width = maxDim; }
      else { width = Math.round(width * maxDim / height); height = maxDim; }
    }
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    c.getContext('2d').drawImage(img, 0, 0, width, height);
    cb(c.toDataURL('image/jpeg', quality));
  };
  img.src = dataUrl;
}

function renderPreviewItem(idx, dataUrl) {
  const grid = document.getElementById('img-preview-grid');
  const item = document.createElement('div');
  item.className = 'img-preview-item';
  item.id = 'img-prev-' + idx;
  item.innerHTML = `<img src="${dataUrl}" /><button class="img-preview-remove" onclick="removeImage(${idx})">✕</button>`;
  grid.appendChild(item);
}

function removeImage(idx) {
  selectedImages.splice(idx, 1);
  const grid = document.getElementById('img-preview-grid');
  grid.innerHTML = '';
  selectedImages.forEach((img, i) => renderPreviewItem(i, img.dataUrl));
  document.getElementById('img-upload-placeholder').style.display =
    selectedImages.length < MAX_IMAGES ? 'flex' : 'none';
}

function resetImageUpload() {
  selectedImages = [];
  document.getElementById('img-preview-grid').innerHTML = '';
  document.getElementById('task-images').value = '';
  document.getElementById('img-upload-placeholder').style.display = 'flex';
}

// Drag-and-drop
document.addEventListener('DOMContentLoaded', () => {
  const area = document.getElementById('img-upload-area');
  if (!area) return;
  area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('drag-over'); });
  area.addEventListener('dragleave', () => area.classList.remove('drag-over'));
  area.addEventListener('drop', (e) => {
    e.preventDefault();
    area.classList.remove('drag-over');
    addImageFiles(Array.from(e.dataTransfer.files));
  });
});

function closeCreateModal() {
  document.getElementById('create-modal').classList.remove('open');
  document.getElementById('task-title').value = '';
  document.getElementById('task-description').value = '';
  document.getElementById('task-shift-target').value = '';
  document.getElementById('task-priority').value = 'medium';
  document.getElementById('create-error').style.display = 'none';
  document.getElementById('create-submit-btn').innerHTML = '<span class="btn-text">ฝากงาน</span>';
  document.getElementById('create-submit-btn').disabled = false;
  resetImageUpload();
}

// Close modal on overlay click
document.getElementById('create-modal').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeCreateModal();
});

async function handleCreateTask() {
  const title       = document.getElementById('task-title').value.trim();
  const description = document.getElementById('task-description').value.trim();
  const shiftTarget = document.getElementById('task-shift-target').value;
  const priority    = document.getElementById('task-priority').value;
  const errorEl     = document.getElementById('create-error');

  errorEl.style.display = 'none';

  if (!title) {
    errorEl.textContent = '⚠️ กรุณาใส่หัวข้องาน';
    errorEl.style.display = 'flex';
    return;
  }
  if (!shiftTarget) {
    errorEl.textContent = '⚠️ กรุณาเลือกกะที่จะฝากงาน';
    errorEl.style.display = 'flex';
    return;
  }

  const btn = document.getElementById('create-submit-btn');
  const hasImages = selectedImages.length > 0;
  btn.innerHTML = `<div class="btn-spinner"></div><span class="btn-text" style="opacity:.5">${hasImages ? 'กำลังอัปโหลดรูป...' : 'กำลังบันทึก...'}</span>`;
  btn.disabled = true;

  try {
    const result = await API.createTask({
      title,
      description,
      shiftTarget,
      priority,
      assignedBy:     currentUser.id,
      assignedByName: currentUser.displayName,
      images:         selectedImages.map(i => i.dataUrl)
    });

    if (result.success) {
      Toast.show('ฝากงานสำเร็จ! ✅', 'success');
      closeCreateModal();
      loadTasks();
    } else {
      errorEl.textContent = '❌ ' + (result.error || 'เกิดข้อผิดพลาด');
      errorEl.style.display = 'flex';
      btn.innerHTML = '<span class="btn-text">ฝากงาน</span>';
      btn.disabled = false;
    }
  } catch (err) {
    errorEl.textContent = '❌ ไม่สามารถเชื่อมต่อ API ได้ (Demo mode — กรุณาตั้งค่า API URL)';
    errorEl.style.display = 'flex';
    btn.innerHTML = '<span class="btn-text">ฝากงาน</span>';
    btn.disabled = false;
  }
}

// ---- Utility ----
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
