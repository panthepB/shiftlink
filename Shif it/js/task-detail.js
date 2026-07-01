// ============================================================
// ShiftLink — Task Detail Logic
// ============================================================

let currentTask = null;
let currentUser = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  currentUser = Auth.requireAuth();
  if (!currentUser) return;

  initNavbar();
  loadTask();
});

function initNavbar() {
  const badge = document.getElementById('nav-shift-badge');
  const avatar = document.getElementById('nav-avatar');
  const dName  = document.getElementById('dropdown-name');
  const dUser  = document.getElementById('dropdown-username');

  badge.textContent  = currentUser.shift === 'day' ? '☀️ กะเช้า' : '🌙 กะกลางคืน';
  badge.className    = 'nav-shift-badge ' + currentUser.shift;
  avatar.textContent = Utils.getInitials(currentUser.displayName);
  dName.textContent  = currentUser.displayName;
  dUser.textContent  = '@' + currentUser.username;
}

function toggleDropdown() {
  const menu = document.getElementById('nav-dropdown-menu');
  const avatar = document.getElementById('nav-avatar');
  const isOpen = menu.classList.toggle('open');
  avatar.setAttribute('aria-expanded', isOpen);
}

document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('nav-dropdown');
  if (dropdown && !dropdown.contains(e.target)) {
    const menu = document.getElementById('nav-dropdown-menu');
    if (menu) menu.classList.remove('open');
  }
});

// ---- Load Task ----
async function loadTask() {
  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('id');

  if (!taskId) {
    showError('ไม่ระบุ Task ID');
    return;
  }

  try {
    const result = await API.getTask(taskId);
    if (result.success && result.task) {
      currentTask = result.task;
      renderTask(currentTask);
    } else {
      showError(result.error || 'ไม่พบงานนี้');
    }
  } catch (err) {
    // Demo mode
    currentTask = getDemoTask(taskId);
    if (currentTask) {
      renderTask(currentTask);
      Toast.show('Demo mode — API ยังไม่ได้ตั้งค่า', 'warning');
    } else {
      showError('ไม่สามารถโหลดข้อมูลได้ (API ยังไม่ได้ตั้งค่า)');
    }
  }
}

// ---- Render ----
function renderTask(task) {
  document.getElementById('loading-state').style.display = 'none';
  document.getElementById('task-detail-content').style.display = 'block';

  // Title & breadcrumb
  const title = task.title || 'ไม่มีชื่อ';
  document.getElementById('detail-title').textContent = title;
  document.getElementById('breadcrumb-title').textContent = title.length > 40 ? title.slice(0, 40) + '...' : title;
  document.title = title + ' — ShiftLink';

  // Badges
  const badgesEl = document.getElementById('detail-badges');
  badgesEl.innerHTML = `
    <span class="badge ${Utils.getStatusBadgeClass(task.status)}">
      <span class="badge-dot"></span>${Utils.getStatusLabel(task.status)}
    </span>
    <span class="badge ${Utils.getPriorityBadgeClass(task.priority)}">
      ${Utils.getPriorityLabel(task.priority)}
    </span>
    <span class="badge ${Utils.getShiftBadgeClass(task.shiftTarget)}">
      ${Utils.getShiftLabel(task.shiftTarget)}
    </span>
  `;

  // Description
  const desc = document.getElementById('detail-description');
  desc.textContent = task.description || 'ไม่มีรายละเอียด';

  // Sidebar meta
  document.getElementById('meta-by').textContent       = task.assignedByName || '—';
  document.getElementById('meta-shift').textContent    = Utils.getShiftLabel(task.shiftTarget);
  document.getElementById('meta-priority').textContent = Utils.getPriorityLabel(task.priority);
  document.getElementById('meta-created').textContent  = Utils.formatDate(task.createdAt);
  document.getElementById('meta-updated').textContent  = Utils.formatDate(task.updatedAt);

  if (task.completedAt) {
    document.getElementById('meta-completed-row').style.display = 'flex';
    document.getElementById('meta-completed').textContent = Utils.formatDate(task.completedAt);
  }

  // Status buttons
  highlightActiveStatus(task.status);

  // Images
  renderImages(task.images || []);

  // Notes
  renderNotes(task.notes || []);

  // Show delete only if owner
  const deleteBtn = document.getElementById('delete-btn');
  if (task.assignedBy !== currentUser.id) {
    deleteBtn.style.display = 'none';
  }
}

// ---- Images + Lightbox ----
let lightboxImages = [];
let lightboxIndex  = 0;

function renderImages(images) {
  const section  = document.getElementById('images-section');
  const grid     = document.getElementById('images-grid');
  const countEl  = document.getElementById('images-count');

  if (!images || images.length === 0) {
    section.style.display = 'none';
    return;
  }

  lightboxImages = images;
  countEl.textContent = images.length;
  section.style.display = 'block';

  grid.innerHTML = images.map((url, i) => `
    <div class="image-thumb" onclick="openLightbox(${i})" title="คลิกเพื่อดูรูปเต็ม">
      <img src="${escapeHtml(url)}" alt="รูปที่ ${i + 1}" loading="lazy"
           onerror="this.parentElement.style.display='none'" />
    </div>
  `).join('');
}

function openLightbox(index) {
  lightboxIndex = index;
  updateLightboxImg();
  document.getElementById('lightbox').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeLightboxDirect() {
  document.getElementById('lightbox').classList.remove('open');
  document.body.style.overflow = '';
}

function closeLightbox(e) {
  if (e.target === document.getElementById('lightbox')) closeLightboxDirect();
}

function lightboxNav(dir) {
  lightboxIndex = (lightboxIndex + dir + lightboxImages.length) % lightboxImages.length;
  updateLightboxImg();
}

function updateLightboxImg() {
  document.getElementById('lightbox-img').src = lightboxImages[lightboxIndex];
  document.getElementById('lightbox-counter').textContent =
    (lightboxIndex + 1) + ' / ' + lightboxImages.length;
  const show = lightboxImages.length > 1 ? 'flex' : 'none';
  document.getElementById('lb-prev').style.display = show;
  document.getElementById('lb-next').style.display = show;
}

document.addEventListener('keydown', (e) => {
  const lb = document.getElementById('lightbox');
  if (!lb || !lb.classList.contains('open')) return;
  if (e.key === 'Escape') closeLightboxDirect();
  if (e.key === 'ArrowLeft')  lightboxNav(-1);
  if (e.key === 'ArrowRight') lightboxNav(1);
});

// ---- Active Status ----
function highlightActiveStatus(status) {
  document.querySelectorAll('.status-btn').forEach(btn => {
    btn.classList.toggle('active-status', btn.dataset.status === status);
  });
}

// ---- Notes ----
function renderNotes(notes) {
  const list  = document.getElementById('notes-list');
  const count = document.getElementById('notes-count');
  count.textContent = notes.length;

  if (!notes || notes.length === 0) {
    list.innerHTML = `
      <div class="empty-state" style="padding:30px 0;">
        <div class="empty-state-icon" style="font-size:2rem;">📭</div>
        <div class="empty-state-text">ยังไม่มีบันทึก</div>
      </div>`;
    return;
  }

  list.innerHTML = notes.map(n => `
    <div class="note-item">
      <div class="note-header">
        <span class="note-author">👤 ${escapeHtml(n.author || '—')}</span>
        <span class="note-time">${Utils.formatDateShort(n.at)}</span>
      </div>
      <div class="note-text">${escapeHtml(n.text || '')}</div>
    </div>
  `).join('');
}

// ---- Update Status ----
async function handleUpdateStatus(newStatus) {
  if (!currentTask) return;
  if (currentTask.status === newStatus) return;

  const btns = document.querySelectorAll('.status-btn');
  btns.forEach(b => b.disabled = true);

  try {
    const result = await API.updateTask(currentTask.id, newStatus);
    if (result.success) {
      currentTask.status = newStatus;
      currentTask.updatedAt = new Date().toISOString();
      if (newStatus === 'done') currentTask.completedAt = new Date().toISOString();

      highlightActiveStatus(newStatus);

      // Update badges
      const badgesEl = document.getElementById('detail-badges');
      const firstBadge = badgesEl.querySelector('.badge');
      if (firstBadge) {
        firstBadge.className = 'badge ' + Utils.getStatusBadgeClass(newStatus);
        firstBadge.innerHTML = '<span class="badge-dot"></span>' + Utils.getStatusLabel(newStatus);
      }

      // Update sidebar
      document.getElementById('meta-updated').textContent = Utils.formatDate(currentTask.updatedAt);
      if (newStatus === 'done' && currentTask.completedAt) {
        document.getElementById('meta-completed-row').style.display = 'flex';
        document.getElementById('meta-completed').textContent = Utils.formatDate(currentTask.completedAt);
      }

      Toast.show('อัปเดตสถานะเป็น "' + Utils.getStatusLabel(newStatus) + '" แล้ว ✅', 'success');
    } else {
      Toast.show('ไม่สามารถอัปเดตสถานะได้: ' + result.error, 'error');
    }
  } catch (err) {
    // Demo mode
    currentTask.status = newStatus;
    highlightActiveStatus(newStatus);
    Toast.show('[Demo] อัปเดตสถานะเป็น "' + Utils.getStatusLabel(newStatus) + '"', 'info');
  } finally {
    btns.forEach(b => b.disabled = false);
  }
}

// ---- Add Note ----
async function handleAddNote() {
  const noteInput = document.getElementById('note-input');
  const note = noteInput.value.trim();
  if (!note) {
    Toast.show('กรุณาพิมพ์บันทึกก่อน', 'warning');
    return;
  }

  const btn = document.getElementById('add-note-btn');
  btn.innerHTML = '<div class="btn-spinner"></div>';
  btn.disabled = true;

  try {
    const result = await API.addNote(currentTask.id, note, currentUser.displayName);
    if (result.success) {
      currentTask.notes = result.notes || [...(currentTask.notes || []),
        { text: note, author: currentUser.displayName, at: new Date().toISOString() }];
      renderNotes(currentTask.notes);
      noteInput.value = '';
      Toast.show('เพิ่มบันทึกสำเร็จ 📝', 'success');
    } else {
      Toast.show('ไม่สามารถเพิ่มบันทึกได้: ' + result.error, 'error');
    }
  } catch (err) {
    // Demo mode
    const newNote = { text: note, author: currentUser.displayName, at: new Date().toISOString() };
    currentTask.notes = [...(currentTask.notes || []), newNote];
    renderNotes(currentTask.notes);
    noteInput.value = '';
    Toast.show('[Demo] เพิ่มบันทึกสำเร็จ 📝', 'info');
  } finally {
    btn.innerHTML = '<span class="btn-text">➕ เพิ่มบันทึก</span>';
    btn.disabled = false;
  }
}

// ---- Delete Task ----
async function handleDeleteTask() {
  if (!currentTask) return;
  if (!confirm('ต้องการลบงาน "' + currentTask.title + '" หรือไม่?\n\nการดำเนินการนี้ไม่สามารถย้อนกลับได้')) return;

  const btn = document.getElementById('delete-btn');
  btn.textContent = '⏳ กำลังลบ...';
  btn.disabled = true;

  try {
    const result = await API.deleteTask(currentTask.id);
    if (result.success) {
      Toast.show('ลบงานสำเร็จ', 'success');
      setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } else {
      Toast.show('ไม่สามารถลบงานได้: ' + result.error, 'error');
      btn.textContent = '🗑️ ลบงาน';
      btn.disabled = false;
    }
  } catch (err) {
    Toast.show('[Demo] ลบงานสำเร็จ', 'info');
    setTimeout(() => window.location.href = 'dashboard.html', 1000);
  }
}

// ---- Error State ----
function showError(msg) {
  document.getElementById('loading-state').style.display = 'none';
  document.getElementById('error-state').style.display = 'flex';
  document.getElementById('error-message').textContent = msg;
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

// ---- Demo Data ----
function getDemoTask(id) {
  const demos = {
    'demo-1': {
      id: 'demo-1',
      title: '[DEMO] ตรวจสอบสัญญาณ GPS อาคาร B',
      description: 'สัญญาณ GPS ในพื้นที่อาคาร B ชั้น 3 มีปัญหา ขาดหาย\n\nขั้นตอนการตรวจสอบ:\n1. ตรวจสอบ receiver ทุกตัว\n2. ตรวจสอบสาย antenna\n3. รีสตาร์ท unit ที่มีปัญหา\n4. บันทึกผลการตรวจสอบ',
      shiftTarget: 'night', priority: 'high', status: 'pending',
      assignedBy: currentUser ? currentUser.id : 'demo',
      assignedByName: currentUser ? currentUser.displayName : 'Demo',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      updatedAt: new Date().toISOString(), completedAt: '',
      notes: [{ text: 'รับทราบแล้ว จะเข้าตรวจสอบเร็วๆ นี้', author: 'กะกลางคืน', at: new Date(Date.now() - 1800000).toISOString() }],
      images: []
    },
    'demo-2': {
      id: 'demo-2',
      title: '[DEMO] อัปเดต Firmware GPS Tracker รุ่น GT-300',
      description: 'มี Firmware version ใหม่ 2.4.1 ที่แก้ปัญหา drift ของ signal\n\nต้อง update อุปกรณ์ทั้งหมด 20 ตัวในคลัง',
      shiftTarget: 'day', priority: 'medium', status: 'in-progress',
      assignedBy: 'other-user', assignedByName: 'สมหญิง รักงาน',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      updatedAt: new Date().toISOString(), completedAt: '',
      notes: [{ text: 'อัปเดตไปแล้ว 5/20 ตัว', author: 'Demo', at: new Date().toISOString() }],
      images: []
    },
    'demo-3': {
      id: 'demo-3',
      title: '[DEMO] สำรองข้อมูล Log ประจำเดือน',
      description: 'Backup log file ทั้งหมดจาก server ไปยัง NAS backup',
      shiftTarget: 'both', priority: 'low', status: 'done',
      assignedBy: 'other-user-2', assignedByName: 'วิชัย ขยัน',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(), notes: [],
      images: []
    }
  };
  return demos[id] || null;
}
