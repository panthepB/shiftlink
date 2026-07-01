# 📖 SETUP_GUIDE.md — คู่มือตั้งค่า ShiftLink

> ทำตามขั้นตอนทีละขั้น ใช้เวลาประมาณ 15–20 นาที

---

## ขั้นตอนที่ 1: สร้าง Google Sheet

1. เปิด [Google Sheets](https://sheets.google.com) ด้วย Google Account ของคุณ
2. คลิก **+ สร้างสเปรดชีตใหม่**
3. ตั้งชื่อว่า **ShiftLinkDB**
4. จดบันทึก **Sheet ID** ไว้ — เป็น string ที่อยู่ใน URL:
   ```
   https://docs.google.com/spreadsheets/d/[SHEET_ID_ของคุณ]/edit
   ```
5. อย่าเพิ่งกรอกข้อมูลใดๆ — จะมีสคริปต์สร้างให้อัตโนมัติ

---

## ขั้นตอนที่ 2: สร้าง Google Apps Script

1. เปิด [script.google.com](https://script.google.com)
2. คลิก **+ New project**
3. ลบโค้ดเดิมทั้งหมดออก
4. **Copy โค้ดทั้งหมดจากไฟล์ `Code.gs`** ในโฟลเดอร์ `d:\TestC\Shif it\` แล้วนำมาวาง
5. **แก้ไขบรรทัดที่ 7:**
   ```javascript
   const SHEET_ID = 'YOUR_GOOGLE_SHEET_ID_HERE';
   ```
   เปลี่ยนเป็น Sheet ID ที่ได้จากขั้นตอนที่ 1:
   ```javascript
   const SHEET_ID = 'ใส่-Sheet-ID-ของคุณ-ที่นี่';
   ```
6. บันทึกไฟล์ (Ctrl+S) ตั้งชื่อ project ว่า **ShiftLink**

---

## ขั้นตอนที่ 3: รัน setupSheets() (ครั้งแรกเท่านั้น)

1. ใน Apps Script Editor เลือก function **setupSheets** จาก dropdown
2. คลิก ▶️ **Run**
3. อนุญาต permission ที่ Google ขอ (เลือก Allow)
4. ตรวจสอบ Execution log ว่าขึ้น:
   ```
   ✅ ShiftLink: Sheets setup complete!
   ```
5. กลับไปเปิด Google Sheet — จะมี 2 sheets: `Users` และ `Tasks` พร้อม header แล้ว

---

## ขั้นตอนที่ 4: Deploy Apps Script เป็น Web App

1. ใน Apps Script Editor คลิก **Deploy** → **New deployment**
2. คลิก ⚙️ เลือก **Web app**
3. ตั้งค่าดังนี้:
   - **Description**: ShiftLink API v1
   - **Execute as**: **Me** (ชื่อ email ของคุณ)
   - **Who has access**: **Anyone**
4. คลิก **Deploy**
5. อนุญาต permission ที่ Google ขอ
6. **Copy URL** ที่แสดงขึ้นมา (รูปแบบ: `https://script.google.com/macros/s/XXXXX/exec`)

---

## ขั้นตอนที่ 5: ใส่ URL ลงในโค้ด Frontend

1. เปิดไฟล์ `d:\TestC\Shif it\js\api.js`
2. แก้ไขบรรทัดที่ 8:
   ```javascript
   const BASE_URL = 'YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';
   ```
   เปลี่ยนเป็น URL ที่ได้จากขั้นตอนที่ 4:
   ```javascript
   const BASE_URL = 'https://script.google.com/macros/s/xxxxxxxx/exec';
   ```
3. บันทึกไฟล์

---

## ขั้นตอนที่ 6: ทดสอบ Local

1. เปิดไฟล์ `index.html` ด้วย browser โดยตรง หรือ
2. ใช้ VS Code Live Server extension:
   - คลิกขวาที่ `index.html` → **Open with Live Server**
3. ทดสอบ:
   - ✅ สมัครสมาชิก (Register)
   - ✅ เข้าสู่ระบบ (Login)
   - ✅ สร้างงานใหม่
   - ✅ คลิกดูรายละเอียด
   - ✅ เปลี่ยนสถานะ
   - ✅ เพิ่มบันทึก

---

## ขั้นตอนที่ 7: Deploy บน GitHub Pages (ฟรี)

### 7.1 สร้าง GitHub Repository
1. เปิด [github.com](https://github.com) และสมัคร/เข้าสู่ระบบ
2. คลิก **+ New repository**
3. ตั้งชื่อว่า `shiftlink` (หรือชื่ออื่น)
4. เลือก **Public**
5. คลิก **Create repository**

### 7.2 อัปโหลดไฟล์
วิธีที่ง่ายที่สุด — ลาก & วาง:
1. ในหน้า repository ที่สร้าง คลิก **uploading an existing file**
2. ลากทุกไฟล์ในโฟลเดอร์ `d:\TestC\Shif it\` ไปวาง
   (ยกเว้น `Code.gs` และ `SETUP_GUIDE.md` ถ้าไม่ต้องการ)
3. เขียน commit message: `Initial ShiftLink deployment`
4. คลิก **Commit changes**

หรือใช้ Git CLI:
```bash
cd "d:\TestC\Shif it"
git init
git add .
git commit -m "Initial ShiftLink deployment"
git remote add origin https://github.com/USERNAME/shiftlink.git
git push -u origin main
```

### 7.3 เปิด GitHub Pages
1. ไปที่ repository → **Settings** tab
2. เมนูซ้าย: **Pages**
3. ใต้ "Build and deployment" เลือก **main** branch, **/ (root)** folder
4. คลิก **Save**
5. รอ 1–3 นาที
6. URL ของคุณจะเป็น: `https://USERNAME.github.io/shiftlink/`

---

## ✅ Checklist สุดท้าย

- [ ] Google Sheet สร้างแล้ว มี 2 sheets (Users, Tasks)
- [ ] Apps Script deploy แล้ว ได้ URL
- [ ] `js/api.js` ใส่ URL แล้ว
- [ ] ทดสอบ Register/Login ได้
- [ ] ทดสอบสร้างงานได้
- [ ] GitHub Pages deploy แล้ว ได้ URL

---

## 🔧 แก้ปัญหาที่พบบ่อย

### ❌ CORS Error
- ตรวจสอบว่า Apps Script deploy เป็น **"Who has access: Anyone"**
- ตรวจสอบว่า `Content-Type: text/plain` (ในโค้ดตั้งค่าไว้แล้ว)

### ❌ "Script function not found: setupSheets"
- ตรวจสอบว่า copy โค้ดครบทั้งหมด
- ตรวจสอบ syntax ของ JavaScript

### ❌ Login ไม่ผ่าน
- ตรวจสอบว่า `SHEET_ID` ถูกต้อง
- ตรวจสอบว่า Apps Script มีสิทธิ์เข้าถึง Google Sheet

### ❌ หน้าเว็บขึ้น Demo Mode
- Apps Script URL ยังไม่ได้ใส่ใน `js/api.js`
- หรือ Apps Script ยังไม่ได้ deploy

---

## 📞 การอัปเดต Apps Script

เมื่อแก้ไขโค้ดใน Apps Script แล้ว ต้อง **redeploy**:
1. **Deploy** → **Manage deployments**
2. คลิก ✏️ แก้ไข deployment เดิม
3. Version: เลือก **New version**
4. คลิก **Deploy**

> ⚠️ URL จะเปลี่ยนถ้าสร้าง New deployment — ต้องอัปเดตใน `js/api.js` ด้วย
