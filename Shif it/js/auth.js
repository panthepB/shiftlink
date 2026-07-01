// ============================================================
// ShiftLink — Auth Module
// Login, Register, Session management
// ============================================================

const Auth = (() => {
  const SESSION_KEY = 'shiftlink_user';

  function getUser() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setUser(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = 'index.html';
  }

  function requireAuth() {
    const user = getUser();
    if (!user) {
      window.location.href = 'index.html';
      return null;
    }
    return user;
  }

  function redirectIfLoggedIn() {
    const user = getUser();
    if (user) {
      window.location.href = 'dashboard.html';
    }
  }

  return { getUser, setUser, logout, requireAuth, redirectIfLoggedIn };
})();

// ============================================================
// Toast Notification System
// ============================================================

const Toast = (() => {
  let container;

  function init() {
    container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
  }

  function show(message, type = 'info', duration = 3500) {
    if (!container) init();

    const icons = {
      success: '✅',
      error:   '❌',
      info:    '💡',
      warning: '⚠️'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || '💡'}</span>
      <span class="toast-message">${message}</span>
    `;

    container.appendChild(toast);
    // Trigger animation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add('show'));
    });

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  return { show };
})();

// ============================================================
// Utility Functions
// ============================================================

const Utils = (() => {
  function formatDate(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    return d.toLocaleDateString('th-TH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function formatDateShort(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    const now = new Date();
    const diff = now - d;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1)   return 'เมื่อกี้';
    if (mins < 60)  return `${mins} นาทีที่แล้ว`;
    if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
    if (days < 7)   return `${days} วันที่แล้ว`;
    return formatDate(isoString);
  }

  function getShiftLabel(shift) {
    const map = { day: '☀️ กะเช้า', night: '🌙 กะกลางคืน', both: '🔄 ทุกกะ' };
    return map[shift] || shift;
  }

  function getStatusLabel(status) {
    const map = { pending: 'รอดำเนินการ', 'in-progress': 'กำลังทำ', done: 'เสร็จแล้ว' };
    return map[status] || status;
  }

  function getPriorityLabel(priority) {
    const map = { low: 'ต่ำ', medium: 'ปานกลาง', high: 'ด่วน' };
    return map[priority] || priority;
  }

  function getStatusBadgeClass(status) {
    const map = { pending: 'badge-pending', 'in-progress': 'badge-progress', done: 'badge-done' };
    return map[status] || '';
  }

  function getPriorityBadgeClass(priority) {
    const map = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high' };
    return map[priority] || '';
  }

  function getShiftBadgeClass(shift) {
    const map = { day: 'badge-day', night: 'badge-night', both: 'badge-both' };
    return map[shift] || '';
  }

  function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  return {
    formatDate, formatDateShort,
    getShiftLabel, getStatusLabel, getPriorityLabel,
    getStatusBadgeClass, getPriorityBadgeClass, getShiftBadgeClass,
    getInitials, debounce
  };
})();
