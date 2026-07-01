// ============================================================
// ShiftLink — Google Apps Script Backend API
// วิธีใช้: copy โค้ดนี้ทั้งหมดไปวางใน script.google.com
// แล้ว Deploy > New Deployment > Web App
// Execute as: Me | Who has access: Anyone
// ============================================================

const SHEET_ID = 'YOUR_GOOGLE_SHEET_ID_HERE'; // <-- ใส่ Sheet ID ของคุณ
const USERS_SHEET = 'Users';
const TASKS_SHEET = 'Tasks';
const DRIVE_FOLDER_NAME = 'ShiftLink_Images'; // โฟลเดอร์เก็บรูปใน Google Drive

// ============================================================
// HELPERS
// ============================================================

function getSheet(name) {
  return SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
}

function generateId() {
  return Utilities.getUuid();
}

function now() {
  return new Date().toISOString();
}

function hashPassword(password) {
  const rawHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password,
    Utilities.Charset.UTF_8
  );
  return rawHash.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function errorResponse(message, code) {
  return jsonResponse({ success: false, error: message, code: code || 400 });
}

// ============================================================
// GOOGLE DRIVE HELPERS
// ============================================================

function getDriveFolder() {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

function saveImagesToDrive(imagesBase64, taskId) {
  if (!imagesBase64 || imagesBase64.length === 0) return [];
  const folder = getDriveFolder();
  const urls = [];

  imagesBase64.forEach(function(dataUrl, i) {
    try {
      const matches = dataUrl.match(/^data:(.+);base64,(.+)$/);
      if (!matches) return;
      const mimeType = matches[1];
      const base64Data = matches[2];
      const ext = mimeType.split('/')[1] || 'jpg';
      const fileName = 'task_' + taskId + '_' + (i + 1) + '_' + Date.now() + '.' + ext;

      const blob = Utilities.newBlob(
        Utilities.base64Decode(base64Data), mimeType, fileName
      );
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      // URL ที่ใช้กับ <img> ได้โดยตรง (lh3 ทำงานกับ public files)
      urls.push('https://lh3.googleusercontent.com/d/' + file.getId());
    } catch (err) {
      Logger.log('saveImagesToDrive error: ' + err.message);
    }
  });

  return urls;
}

function deleteImagesFromDrive(imageUrls) {
  if (!imageUrls || imageUrls.length === 0) return;
  imageUrls.forEach(function(url) {
    try {
      // รองรับทั้ง lh3.googleusercontent.com/d/ID และ uc?id=ID
      const match = url.match(/\/d\/([^/?&]+)/) || url.match(/[?&]id=([^&]+)/);
      if (!match) return;
      const fileId = match[1];
      DriveApp.getFileById(fileId).setTrashed(true);
    } catch (err) {
      Logger.log('deleteImagesFromDrive error: ' + err.message);
    }
  });
}

// ============================================================
// ROUTER
// ============================================================

function doGet(e) {
  const action = e.parameter.action;
  try {
    switch (action) {
      case 'getTasks':    return getTasks(e);
      case 'getTask':     return getTask(e);
      case 'ping':        return jsonResponse({ success: true, message: 'ShiftLink API OK' });
      default:            return errorResponse('Unknown action', 404);
    }
  } catch (err) {
    return errorResponse('Server error: ' + err.message, 500);
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return errorResponse('Invalid JSON body', 400);
  }

  const action = body.action;
  try {
    switch (action) {
      case 'register':       return register(body);
      case 'login':          return login(body);
      case 'createTask':     return createTask(body);
      case 'updateTask':     return updateTask(body);
      case 'addNote':        return addNote(body);
      case 'deleteTask':     return deleteTask(body);
      default:               return errorResponse('Unknown action', 404);
    }
  } catch (err) {
    return errorResponse('Server error: ' + err.message, 500);
  }
}

// ============================================================
// AUTH
// ============================================================

function register(body) {
  const { username, password, displayName, shift } = body;
  if (!username || !password || !displayName || !shift) {
    return errorResponse('กรุณากรอกข้อมูลให้ครบถ้วน');
  }

  const sheet = getSheet(USERS_SHEET);
  const data = sheet.getDataRange().getValues();

  // Check duplicate username (skip header row)
  for (let i = 1; i < data.length; i++) {
    if (data[i][1] === username) {
      return errorResponse('ชื่อผู้ใช้นี้ถูกใช้แล้ว');
    }
  }

  const id = generateId();
  const hashed = hashPassword(password);
  sheet.appendRow([id, username, hashed, displayName, shift, now()]);

  return jsonResponse({
    success: true,
    user: { id, username, displayName, shift }
  });
}

function login(body) {
  const { username, password } = body;
  if (!username || !password) {
    return errorResponse('กรุณากรอก username และ password');
  }

  const sheet = getSheet(USERS_SHEET);
  const data = sheet.getDataRange().getValues();
  const hashed = hashPassword(password);

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row[1] === username && row[2] === hashed) {
      return jsonResponse({
        success: true,
        user: {
          id: row[0],
          username: row[1],
          displayName: row[3],
          shift: row[4]
        }
      });
    }
  }

  return errorResponse('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
}

// ============================================================
// TASKS
// ============================================================

function createTask(body) {
  const { title, description, shiftTarget, priority, assignedBy, assignedByName, images } = body;
  if (!title || !shiftTarget || !assignedBy) {
    return errorResponse('ข้อมูลไม่ครบ');
  }

  const id = generateId();

  // บันทึกรูปลง Google Drive แล้วเก็บ URL
  const imageUrls = saveImagesToDrive(Array.isArray(images) ? images : [], id);

  const sheet = getSheet(TASKS_SHEET);
  sheet.appendRow([
    id,
    title,
    description || '',
    shiftTarget,
    priority || 'medium',
    'pending',
    assignedBy,
    assignedByName || '',
    now(),
    now(),
    '',
    '',                              // notes
    JSON.stringify(imageUrls)        // images (Drive URLs)
  ]);

  return jsonResponse({ success: true, taskId: id });
}

function getTasks(e) {
  const shift = e.parameter.shift;       // day | night | both | all
  const status = e.parameter.status;    // optional filter
  const userId = e.parameter.userId;    // optional filter

  const sheet = getSheet(TASKS_SHEET);
  const data = sheet.getDataRange().getValues();

  const tasks = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row[0]) continue; // skip empty rows

    const task = rowToTask(row);

    // Filter by shift
    if (shift && shift !== 'all') {
      if (task.shiftTarget !== shift && task.shiftTarget !== 'both') continue;
    }
    // Filter by status
    if (status && task.status !== status) continue;

    tasks.push(task);
  }

  // Sort newest first
  tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return jsonResponse({ success: true, tasks });
}

function getTask(e) {
  const taskId = e.parameter.id;
  if (!taskId) return errorResponse('ต้องระบุ Task ID');

  const sheet = getSheet(TASKS_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === taskId) {
      return jsonResponse({ success: true, task: rowToTask(data[i]) });
    }
  }

  return errorResponse('ไม่พบงานนี้', 404);
}

function updateTask(body) {
  const { taskId, status, userId } = body;
  if (!taskId || !status) return errorResponse('ข้อมูลไม่ครบ');

  const sheet = getSheet(TASKS_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === taskId) {
      const row = i + 1; // 1-indexed
      sheet.getRange(row, 6).setValue(status);       // status col
      sheet.getRange(row, 10).setValue(now());        // updated_at col
      if (status === 'done') {
        sheet.getRange(row, 11).setValue(now());      // completed_at col
      }
      return jsonResponse({ success: true });
    }
  }

  return errorResponse('ไม่พบงานนี้', 404);
}

function addNote(body) {
  const { taskId, note, authorName } = body;
  if (!taskId || !note) return errorResponse('ข้อมูลไม่ครบ');

  const sheet = getSheet(TASKS_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === taskId) {
      const row = i + 1;
      let notes = [];
      try { notes = JSON.parse(data[i][11] || '[]'); } catch (e) { notes = []; }
      notes.push({ text: note, author: authorName || 'ไม่ระบุ', at: now() });
      sheet.getRange(row, 12).setValue(JSON.stringify(notes)); // notes col
      sheet.getRange(row, 10).setValue(now());                  // updated_at
      return jsonResponse({ success: true, notes });
    }
  }

  return errorResponse('ไม่พบงานนี้', 404);
}

function deleteTask(body) {
  const { taskId } = body;
  if (!taskId) return errorResponse('ต้องระบุ Task ID');

  const sheet = getSheet(TASKS_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === taskId) {
      // ลบรูปจาก Google Drive ด้วย
      try {
        const imageUrls = JSON.parse(data[i][12] || '[]');
        deleteImagesFromDrive(imageUrls);
      } catch (e) {}
      sheet.deleteRow(i + 1);
      return jsonResponse({ success: true });
    }
  }

  return errorResponse('ไม่พบงานนี้', 404);
}

// ============================================================
// HELPERS
// ============================================================

function rowToTask(row) {
  let notes = [];
  try { notes = JSON.parse(row[11] || '[]'); } catch (e) { notes = []; }
  let images = [];
  try { images = JSON.parse(row[12] || '[]'); } catch (e) { images = []; }

  return {
    id:             row[0],
    title:          row[1],
    description:    row[2],
    shiftTarget:    row[3],
    priority:       row[4],
    status:         row[5],
    assignedBy:     row[6],
    assignedByName: row[7],
    createdAt:      row[8] ? new Date(row[8]).toISOString() : '',
    updatedAt:      row[9] ? new Date(row[9]).toISOString() : '',
    completedAt:    row[10] ? new Date(row[10]).toISOString() : '',
    notes:          notes,
    images:         images   // Drive URLs
  };
}

// ============================================================
// SETUP: Run this once manually to create sheet headers
// ============================================================

function setupSheets() {
  const ss = SpreadsheetApp.openById(SHEET_ID);

  // Users sheet
  let usersSheet = ss.getSheetByName(USERS_SHEET);
  if (!usersSheet) usersSheet = ss.insertSheet(USERS_SHEET);
  usersSheet.getRange(1, 1, 1, 6).setValues([[
    'id', 'username', 'password_hash', 'display_name', 'shift', 'created_at'
  ]]);
  usersSheet.setFrozenRows(1);

  // Tasks sheet
  let tasksSheet = ss.getSheetByName(TASKS_SHEET);
  if (!tasksSheet) tasksSheet = ss.insertSheet(TASKS_SHEET);
  tasksSheet.getRange(1, 1, 1, 13).setValues([[
    'id', 'title', 'description', 'shift_target', 'priority',
    'status', 'assigned_by', 'assigned_by_name',
    'created_at', 'updated_at', 'completed_at', 'notes', 'images'
  ]]);
  tasksSheet.setFrozenRows(1);

  Logger.log('✅ ShiftLink: Sheets setup complete!');
}
