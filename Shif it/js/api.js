// ============================================================
// ShiftLink — API Layer
// Handles all communication with Google Apps Script backend
// ============================================================

const API = (() => {
  // ⚠️ Replace with your deployed Apps Script URL after deployment
  const BASE_URL = 'https://script.google.com/macros/s/AKfycbyaTm5TMr5Z9vsYpa0WGax-ZT3XbAY1IBqQPVXv2NlwgLns9mx8o-MQ7Ql_-fOR3m3W/exec';

  // ---- Internal fetch wrapper ----
  async function get(params = {}) {
    const url = new URL(BASE_URL);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url.toString(), { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function post(body = {}) {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  // ---- Auth ----
  async function register(username, password, displayName, shift) {
    return post({ action: 'register', username, password, displayName, shift });
  }

  async function login(username, password) {
    return post({ action: 'login', username, password });
  }

  // ---- Tasks ----
  async function getTasks(shift = 'all', status = null) {
    const params = { action: 'getTasks', shift };
    if (status) params.status = status;
    return get(params);
  }

  async function getTask(id) {
    return get({ action: 'getTask', id });
  }

  async function createTask(data) {
    return post({ action: 'createTask', ...data });
  }

  async function updateTask(taskId, status) {
    return post({ action: 'updateTask', taskId, status });
  }

  async function addNote(taskId, note, authorName) {
    return post({ action: 'addNote', taskId, note, authorName });
  }

  async function deleteTask(taskId) {
    return post({ action: 'deleteTask', taskId });
  }

  async function ping() {
    return get({ action: 'ping' });
  }

  return { register, login, getTasks, getTask, createTask, updateTask, addNote, deleteTask, ping };
})();
