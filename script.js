// ===== STATE =====
let currentUser = null;
let medicines = [];
let reminders = [];
let currentView = 'dashboard';
let currentReminderId = null;
let dailyChart = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  const user = localStorage.getItem('currentUser');
  if (user) {
    currentUser = JSON.parse(user);
    showMainApp();
  } else {
    showLoginScreen();
  }
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
});

// ===== AUTH =====
function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  let users = JSON.parse(localStorage.getItem('users') || '[]');
  let user = users.find(u => u.email === email);
  if (!user) {
    user = { id: Date.now(), name: email.split('@')[0], email, phone: '', password, createdAt: new Date().toISOString() };
    users.push(user);
    localStorage.setItem('users', JSON.stringify(users));
  }
  currentUser = user;
  localStorage.setItem('currentUser', JSON.stringify(user));
  showMainApp();
  toast('Welcome back, ' + user.name + '!', 'success');
}

function demoLogin() {
  currentUser = { id: 99999, name: 'Demo User', email: 'demo@medicare.com', phone: '9876543210', password: 'demo', createdAt: new Date().toISOString() };
  localStorage.setItem('currentUser', JSON.stringify(currentUser));
  // seed demo data
  const today = new Date().toISOString().split('T')[0];
  medicines = [
    { id: 1, name: 'Amoxicillin', dosage: '500mg', frequency: 'thrice', timings: ['08:00','14:00','20:00'], startDate: today, duration: 7, meal: 'after meals', instructions: 'Complete the full course', status: 'active', createdAt: new Date().toISOString() },
    { id: 2, name: 'Vitamin D3', dosage: '1000 IU', frequency: 'once', timings: ['09:00'], startDate: today, duration: 30, meal: 'with food', instructions: '', status: 'active', createdAt: new Date().toISOString() },
    { id: 3, name: 'Metformin', dosage: '500mg', frequency: 'twice', timings: ['08:00','20:00'], startDate: today, duration: 90, meal: 'after meals', instructions: 'Monitor blood sugar', status: 'active', createdAt: new Date().toISOString() }
  ];
  reminders = [];
  medicines.forEach(m => createReminders(m));
  // seed some past adherence
  seedDemoAdherence();
  saveUserData();
  showMainApp();
  toast('Demo loaded with sample medicines!', 'success');
}

function seedDemoAdherence() {
  const today = new Date();
  for (let d = 6; d >= 1; d--) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    const dateStr = date.toDateString();
    reminders.forEach(r => {
      if (new Date(r.time).toDateString() === dateStr) {
        r.taken = Math.random() > 0.2;
        r.missed = !r.taken;
        if (r.taken) r.takenAt = r.time;
      }
    });
  }
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('registerName').value;
  const email = document.getElementById('registerEmail').value;
  const phone = document.getElementById('registerPhone').value;
  const password = document.getElementById('registerPassword').value;
  currentUser = { id: Date.now(), name, email, phone, password, createdAt: new Date().toISOString() };
  let users = JSON.parse(localStorage.getItem('users') || '[]');
  users.push(currentUser);
  localStorage.setItem('users', JSON.stringify(users));
  localStorage.setItem('currentUser', JSON.stringify(currentUser));
  showMainApp();
  toast('Account created! Welcome, ' + name, 'success');
}

function logout() {
  saveUserData();
  localStorage.removeItem('currentUser');
  currentUser = null; medicines = []; reminders = [];
  showLoginScreen();
}

function showLoginScreen() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('mainApp').style.display = 'none';
}

function showMainApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('mainApp').style.display = 'flex';
  document.getElementById('userName').textContent = currentUser.name;
  document.getElementById('userEmail').textContent = currentUser.email;
  document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  loadUserData();
  showDashboard();
  // Check every minute, also immediately
  setInterval(checkReminders, 60000);
  setTimeout(checkReminders, 2000); // slight delay on first load
  requestNotifPermission();
}

function requestNotifPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission().then(p => {
      if (p === 'granted') toast('Notifications enabled! You\'ll get medicine alarms.', 'success');
    });
  }
  // Show enable button in profile if not granted
  const box = document.getElementById('notifPermissionBox');
  if (box) box.style.display = Notification.permission !== 'granted' ? 'block' : 'none';
}

function showLogin() {
  document.getElementById('loginForm').style.display = 'block';
  document.getElementById('registerForm').style.display = 'none';
  document.querySelectorAll('.tab-btn').forEach((b,i) => b.classList.toggle('active', i===0));
}
function showRegister() {
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'block';
  document.querySelectorAll('.tab-btn').forEach((b,i) => b.classList.toggle('active', i===1));
}

// ===== DATA =====
function loadUserData() {
  if (!currentUser) return;
  const uid = currentUser.id;
  medicines = JSON.parse(localStorage.getItem('medicines_' + uid) || '[]');
  reminders = JSON.parse(localStorage.getItem('reminders_' + uid) || '[]');
}
function saveUserData() {
  if (!currentUser) return;
  const uid = currentUser.id;
  localStorage.setItem('medicines_' + uid, JSON.stringify(medicines));
  localStorage.setItem('reminders_' + uid, JSON.stringify(reminders));
}

// ===== NAVIGATION =====
function switchView(view) {
  document.querySelectorAll('.main-content').forEach(el => el.style.display = 'none');
  const el = document.getElementById(view + 'Content');
  if (el) el.style.display = 'block';
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  const map = { dashboard:0, prescription:1, medicines:2, trends:3, profile:4 };
  const navItems = document.querySelectorAll('.nav-item');
  if (navItems[map[view]]) navItems[map[view]].classList.add('active');
  currentView = view;
}

function showDashboard() { switchView('dashboard'); updateDashboardStats(); displayTodaySchedule(); }
function showPrescription() { switchView('prescription'); }
function showMedicines() { switchView('medicines'); displayMedicines(); }
function showTrends() { switchView('trends'); updateTrends(); }
function showProfile() { switchView('profile'); loadProfileData(); }

// ===== OCR =====
let uploadedFile = null;

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (file) loadPreview(file);
}
function handleDrop(e) {
  e.preventDefault();
  document.getElementById('uploadZone').classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) loadPreview(file);
}
function loadPreview(file) {
  uploadedFile = file;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('prescriptionPreview').src = ev.target.result;
    document.getElementById('imagePreviewBox').style.display = 'block';
    document.getElementById('scanBtn').style.display = 'flex';
    document.getElementById('uploadZone').style.display = 'none';
  };
  reader.readAsDataURL(file);
}
function clearUpload() {
  uploadedFile = null;
  document.getElementById('prescriptionPreview').src = '';
  document.getElementById('imagePreviewBox').style.display = 'none';
  document.getElementById('scanBtn').style.display = 'none';
  document.getElementById('uploadZone').style.display = 'block';
  document.getElementById('extractedText').value = '';
  document.getElementById('parseBtn').style.display = 'none';
  document.getElementById('ocrProgress').style.display = 'none';
  document.getElementById('prescriptionFile').value = '';
}

// Pre-process image on canvas for better OCR accuracy (contrast + grayscale)
function preprocessImage(file) {
  return new Promise(resolve => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // Scale up small images for better OCR
      const scale = Math.max(1, Math.min(3, 2000 / Math.max(img.width, img.height)));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Convert to grayscale + boost contrast
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        // Grayscale
        const gray = 0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2];
        // Contrast stretch: push toward black/white
        const contrast = 1.6;
        const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));
        const val = Math.min(255, Math.max(0, factor * (gray - 128) + 128));
        data[i] = data[i+1] = data[i+2] = val;
      }
      ctx.putImageData(imageData, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => resolve(blob), 'image/png');
    };
    img.src = url;
  });
}

async function runOCR() {
  if (!uploadedFile) return;
  const progressBox = document.getElementById('ocrProgress');
  const progressBar = document.getElementById('ocrProgressBar');
  const statusText = document.getElementById('ocrStatus');
  progressBox.style.display = 'block';
  document.getElementById('scanBtn').disabled = true;
  progressBar.style.width = '5%';
  statusText.textContent = 'Preprocessing image...';

  try {
    // Preprocess for better accuracy
    const processedBlob = await preprocessImage(uploadedFile);
    statusText.textContent = 'Starting OCR engine...';
    progressBar.style.width = '15%';

    const { data } = await Tesseract.recognize(processedBlob, 'eng', {
      logger: m => {
        if (m.status === 'recognizing text') {
          const pct = 15 + Math.round(m.progress * 80);
          progressBar.style.width = pct + '%';
          statusText.textContent = 'Recognizing text... ' + pct + '%';
        } else if (m.status === 'loading tesseract core') {
          statusText.textContent = 'Loading OCR engine...';
        } else if (m.status === 'initializing api') {
          statusText.textContent = 'Initializing...';
          progressBar.style.width = '10%';
        }
      },
      // Tesseract config for better medical text recognition
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/-:() ',
      preserve_interword_spaces: '1',
    });

    // Post-process: clean up common OCR errors in medical text
    const cleaned = postProcessOCR(data.text);
    document.getElementById('extractedText').value = cleaned;
    document.getElementById('parseBtn').style.display = 'flex';
    statusText.textContent = '✓ OCR complete! Review the text and click Auto-Fill.';
    progressBar.style.width = '100%';
    toast('Text extracted! Review and click Auto-Fill.', 'success');
  } catch (err) {
    statusText.textContent = 'OCR failed. Try a clearer image.';
    toast('OCR failed: ' + err.message, 'error');
    console.error('OCR error:', err);
  }
  document.getElementById('scanBtn').disabled = false;
}

// Fix common OCR misreads in medical prescriptions
function postProcessOCR(text) {
  return text
    // Fix common letter/number confusions
    .replace(/\b0([a-zA-Z])/g, 'O$1')       // 0 → O before letters
    .replace(/\bl([0-9])/g, '1$1')            // l → 1 before numbers
    .replace(/([0-9])l\b/g, '$11')            // l → 1 after numbers
    .replace(/\bI([0-9])/g, '1$1')            // I → 1 before numbers
    // Fix common medical abbreviation OCR errors
    .replace(/\bT[Aa][Bb][Ss]?\b/g, 'Tab')
    .replace(/\bC[Aa][Pp][Ss]?\b/g, 'Cap')
    .replace(/\bS[Yy][Rr][Uu][Pp]\b/g, 'Syrup')
    .replace(/\bm[Gg]\b/g, 'mg')
    .replace(/\bM[Ll]\b/g, 'ml')
    .replace(/\bB[Dd]\b/g, 'BD')
    .replace(/\bT[Dd][Ss]\b/g, 'TDS')
    .replace(/\bO[Dd]\b/g, 'OD')
    .replace(/\bQ[Ii][Dd]\b/g, 'QID')
    // Remove garbage characters but keep medical symbols
    .replace(/[|\\{}[\]<>~`^*]/g, ' ')
    // Normalize whitespace
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ===== NLP PARSER =====
function parseAndFill() {
  const text = document.getElementById('extractedText').value;
  if (!text.trim()) { toast('No text to parse', 'warning'); return; }

  const parsed = nlpParsePrescription(text);
  const container = document.getElementById('parsedMedicinesContainer');

  if (parsed.length === 0) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><h3>No medicines detected</h3><p>Try editing the extracted text or use manual entry.</p></div>';
    return;
  }

  container.innerHTML = parsed.map((med, i) => `
    <div class="parsed-medicine-card" id="parsedCard_${i}">
      <h4><i class="fas fa-pills"></i> Detected Medicine ${i+1}</h4>
      <div class="form-row">
        <div class="form-group"><label>Medicine Name *</label><input type="text" id="pName_${i}" value="${med.name}" required></div>
        <div class="form-group"><label>Dosage</label><input type="text" id="pDosage_${i}" value="${med.dosage}"></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Frequency</label>
          <select id="pFreq_${i}" onchange="updateTimingFields('pTimings_${i}', this.value)">
            <option value="once" ${med.frequency==='once'?'selected':''}>Once daily</option>
            <option value="twice" ${med.frequency==='twice'?'selected':''}>Twice daily</option>
            <option value="thrice" ${med.frequency==='thrice'?'selected':''}>Three times daily</option>
            <option value="four" ${med.frequency==='four'?'selected':''}>Four times daily</option>
          </select>
        </div>
        <div class="form-group"><label>Duration (days)</label><input type="number" id="pDuration_${i}" value="${med.duration}" min="1"></div>
      </div>
      <div class="form-group"><label>Timings</label><div id="pTimings_${i}" class="timing-chips"></div></div>
      <div class="form-row">
        <div class="form-group">
          <label>Meal Instruction</label>
          <select id="pMeal_${i}">
            <option value="">None</option>
            <option value="before meals" ${med.meal==='before meals'?'selected':''}>Before meals</option>
            <option value="after meals" ${med.meal==='after meals'?'selected':''}>After meals</option>
            <option value="with food" ${med.meal==='with food'?'selected':''}>With food</option>
            <option value="empty stomach" ${med.meal==='empty stomach'?'selected':''}>Empty stomach</option>
          </select>
        </div>
        <div class="form-group"><label>Start Date</label><input type="date" id="pStart_${i}" value="${new Date().toISOString().split('T')[0]}"></div>
      </div>
      <div class="form-group"><label>Instructions</label><textarea id="pInstr_${i}">${med.instructions}</textarea></div>
      <button class="btn btn-success" onclick="addParsedMedicine(${i})"><i class="fas fa-plus"></i> Add This Medicine</button>
    </div>
  `).join('');

  // init timing chips for each
  parsed.forEach((med, i) => {
    updateTimingFields('pTimings_' + i, med.frequency, med.timings);
  });

  toast(parsed.length + ' medicine(s) detected and form filled!', 'success');
}

// ===== KNOWN MEDICINE DATABASE (common prescriptions) =====
const KNOWN_MEDICINES = [
  'paracetamol','acetaminophen','amoxicillin','amoxycillin','azithromycin','ciprofloxacin',
  'metformin','metformine','atorvastatin','amlodipine','lisinopril','omeprazole','pantoprazole',
  'ranitidine','cetirizine','loratadine','ibuprofen','diclofenac','aspirin','clopidogrel',
  'metronidazole','doxycycline','levofloxacin','cefixime','cefpodoxime','ceftriaxone',
  'prednisolone','dexamethasone','hydrocortisone','betamethasone','salbutamol','montelukast',
  'atenolol','metoprolol','amlodipine','nifedipine','ramipril','telmisartan','losartan',
  'glimepiride','glibenclamide','sitagliptin','insulin','levothyroxine','thyroxine',
  'vitamin','calcium','iron','folic','zinc','magnesium','potassium','sodium','b12','d3',
  'multivitamin','omega','probiotic','lactulose','domperidone','ondansetron','metoclopramide',
  'tramadol','codeine','morphine','gabapentin','pregabalin','amitriptyline','sertraline',
  'fluoxetine','escitalopram','alprazolam','clonazepam','diazepam','zolpidem',
  'hydroxychloroquine','chloroquine','ivermectin','albendazole','mebendazole',
  'acyclovir','oseltamivir','fluconazole','itraconazole','clotrimazole',
  'furosemide','spironolactone','hydrochlorothiazide','torsemide',
  'warfarin','heparin','enoxaparin','rivaroxaban','dabigatran',
  'allopurinol','colchicine','febuxostat','naproxen','piroxicam','meloxicam',
  'pantoprazole','esomeprazole','lansoprazole','rabeprazole',
  'ursodeoxycholic','silymarin','lactulose','rifaximin',
  'tamsulosin','finasteride','sildenafil','tadalafil',
  'methylprednisolone','budesonide','fluticasone','beclomethasone',
  'clobetasol','mometasone','triamcinolone',
  'erythromycin','clarithromycin','roxithromycin','clindamycin',
  'nitrofurantoin','trimethoprim','sulfamethoxazole',
  'phenytoin','carbamazepine','valproate','levetiracetam','topiramate',
  'donepezil','memantine','rivastigmine',
  'bisoprolol','carvedilol','digoxin','amiodarone',
  'simvastatin','rosuvastatin','fenofibrate','gemfibrozil',
  'acarbose','voglibose','pioglitazone','empagliflozin','dapagliflozin',
  'rabies','tetanus','hepatitis','typhoid','influenza',
  'tab','cap','syrup','suspension','injection','ointment','cream','gel','drops','inhaler','patch'
];

function nlpParsePrescription(text) {
  // Step 1: Normalize
  const normalized = text
    .replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    .replace(/(\d)(mg|ml|mcg|iu|g)\b/gi, '$1 $2')
    .toLowerCase();

  const lines = normalized.split('\n').map(l => l.trim()).filter(l => l.length > 2);

  // ---- Shared regex patterns ----
  const dosageRx   = /(\d+\.?\d*)\s*(mg|ml|mcg|iu|g|%|units?)\b/i;
  const mealRx     = /\b(before\s+meal[s]?|after\s+meal[s]?|with\s+food|empty\s+stomach|with\s+water|at\s+bedtime|before\s+sleep|after\s+food|before\s+breakfast|after\s+breakfast|before\s+lunch|after\s+lunch|before\s+dinner|after\s+dinner)\b/i;
  const freqPatterns = [
    { rx: /\b(qid|four\s+times|4\s*times|4x|1-1-1-1|q\.?i\.?d)\b/i,                                          val: 'four'   },
    { rx: /\b(tds|tid|thrice|three\s+times|3\s*times|3x|1-1-1|t\.?d\.?s|t\.?i\.?d)\b/i,                      val: 'thrice' },
    { rx: /\b(bd|bid|twice|two\s+times|2\s*times|2x|1-0-1|0-1-1|1-1-0|b\.?d|b\.?i\.?d)\b/i,                  val: 'twice'  },
    { rx: /\b(od|once|once\s+daily|1\s*time|1x|1-0-0|0-0-1|o\.?d|q\.?d|every\s+day|daily)\b/i,               val: 'once'   },
  ];

  // ---- Improved duration extractor — handles many real-world patterns ----
  function extractDuration(src) {
    // "for 10 days", "x 5 days", "× 7 days", "10 days", "2 weeks", "1 month"
    const patterns = [
      /(?:for|x|×|#)\s*(\d+)\s*(day|days|d|week|weeks|wk|wks|month|months|mth|mths)\b/i,
      /(\d+)\s*(day|days|d|week|weeks|wk|wks|month|months|mth|mths)\b/i,
      // "D/5", "D5", "D-5" — common shorthand for "5 days"
      /\bD[\/-]?(\d+)\b/i,
      // "#30 tablets" → 30 days (1 tablet/day assumed)
      /#\s*(\d+)\s*(?:tab|tablet|cap|capsule)?s?\b/i,
      // "30 tabs" / "30 tablets"
      /(\d+)\s*(?:tab|tablet|cap|capsule)s?\b/i,
    ];
    for (const rx of patterns) {
      const m = src.match(rx);
      if (!m) continue;
      const num = parseInt(m[1]);
      if (!num || num < 1) continue;
      const unit = (m[2] || 'day').toLowerCase();
      if (unit.startsWith('week') || unit === 'wk' || unit === 'wks') return Math.min(num * 7, 365);
      if (unit.startsWith('month') || unit === 'mth' || unit === 'mths') return Math.min(num * 30, 365);
      return Math.min(num, 365);
    }
    return null; // not found — do NOT default here
  }

  // ---- Extract duration from the WHOLE text (global context) ----
  // Prescriptions often write duration once for all medicines
  const globalDuration = extractDuration(normalized);

  const results = [];

  // Strategy 1: Line-by-line
  lines.forEach((line, idx) => {
    const entry = extractMedicineFromLine(
      line, dosageRx, mealRx, freqPatterns,
      extractDuration, globalDuration,
      lines, idx
    );
    if (entry) results.push(entry);
  });

  // Strategy 2: Combined text fallback
  if (results.length === 0) {
    const combined = lines.join(' ');
    const entry = extractMedicineFromLine(
      combined, dosageRx, mealRx, freqPatterns,
      extractDuration, globalDuration,
      [], 0
    );
    if (entry) results.push(entry);
  }

  // Strategy 3: Known medicine fuzzy scan
  if (results.length === 0) {
    KNOWN_MEDICINES.forEach(med => {
      if (med.length < 4) return;
      const rx = new RegExp('\\b' + med + '\\w*', 'i');
      const match = normalized.match(rx);
      if (match) {
        const matchLine = lines.find(l => rx.test(l)) || match[0];
        const lineIdx = lines.indexOf(matchLine);
        const entry = extractMedicineFromLine(
          matchLine, dosageRx, mealRx, freqPatterns,
          extractDuration, globalDuration,
          lines, lineIdx, match[0]
        );
        if (entry) results.push(entry);
      }
    });
  }

  const seen = new Set();
  return results.filter(r => {
    const key = r.name.toLowerCase().replace(/\s+/g, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 10);
}

function extractMedicineFromLine(line, dosageRx, mealRx, freqPatterns, extractDuration, globalDuration, allLines, lineIdx, forcedName) {
  const hasMedSignal = /\b(tab|cap|mg|ml|mcg|iu|syrup|inj|drops|od|bd|tds|qid|daily|twice|thrice|once|days?|weeks?)\b/i.test(line);
  if (!hasMedSignal && !forcedName) return null;
  if (line.length < 3 || line.length > 400) return null;

  // Dosage
  const dosageMatch = line.match(dosageRx);
  const dosage = dosageMatch ? dosageMatch[0].replace(/\s+/g, '') : '';

  // Duration — try current line first, then ±2 surrounding lines, then global
  let duration = extractDuration(line);
  if (!duration && allLines.length > 0) {
    // Look at surrounding lines (prescriptions often put duration on next line)
    for (let offset = 1; offset <= 2; offset++) {
      const prev = allLines[lineIdx - offset];
      const next = allLines[lineIdx + offset];
      if (!duration && prev) duration = extractDuration(prev);
      if (!duration && next) duration = extractDuration(next);
    }
  }
  if (!duration) duration = globalDuration; // use global if found anywhere in text
  if (!duration) duration = 7;              // absolute last resort default

  // Frequency
  let frequency = 'once';
  for (const { rx, val } of freqPatterns) {
    if (rx.test(line)) { frequency = val; break; }
  }

  // Meal
  const mealMatch = line.match(mealRx);
  const meal = mealMatch ? mealMatch[0].toLowerCase().replace(/\s+/g, ' ').trim() : '';

  // Name
  let name = forcedName || '';
  if (!name) {
    let cleaned = line
      .replace(dosageRx, '')
      .replace(/(\d+)\s*(day|days|d|week|weeks|wk|wks|month|months|mth|mths)\b/gi, '')
      .replace(mealRx, '')
      .replace(/\b(tab|tablet|cap|capsule|syrup|inj|injection|drops|oint|ointment|cream|gel|inhaler)\b/gi, '')
      .replace(/\b(od|bd|tds|qid|bid|tid|once|twice|thrice|daily|times?|every|day|week|month|for|x)\b/gi, '')
      .replace(/\b(take|use|apply|give|rx|no\.|sl\.no|s\.no|\d+\.)\b/gi, '')
      .replace(/[^a-zA-Z0-9\s\-]/g, ' ')
      .replace(/\s+/g, ' ').trim();

    const knownMatch = KNOWN_MEDICINES.find(m => m.length >= 4 && new RegExp('\\b' + m, 'i').test(cleaned));
    if (knownMatch) {
      const fullMatch = cleaned.match(new RegExp('\\b' + knownMatch + '\\w*', 'i'));
      name = fullMatch ? fullMatch[0] : knownMatch;
    } else {
      const words = cleaned.split(' ').filter(w => w.length > 2 && !/^\d+$/.test(w));
      name = words.slice(0, 3).join(' ');
    }
  }

  name = name.replace(/\b\w/g, c => c.toUpperCase()).trim();
  if (name.length < 2) return null;

  return { name, dosage, frequency, duration, meal, instructions: meal ? 'Take ' + meal : '', timings: getDefaultTimings(frequency) };
}

function getDefaultTimings(frequency) {
  const map = { once: ['09:00'], twice: ['08:00','20:00'], thrice: ['08:00','14:00','20:00'], four: ['08:00','12:00','16:00','20:00'] };
  return map[frequency] || ['09:00'];
}

function addParsedMedicine(i) {
  const name = document.getElementById('pName_' + i).value.trim();
  const dosage = document.getElementById('pDosage_' + i).value.trim();
  const frequency = document.getElementById('pFreq_' + i).value;
  const duration = parseInt(document.getElementById('pDuration_' + i).value) || 7;
  const meal = document.getElementById('pMeal_' + i).value;
  const startDate = document.getElementById('pStart_' + i).value || new Date().toISOString().split('T')[0];
  const instructions = document.getElementById('pInstr_' + i).value.trim();
  const timings = getTimingsFromChips('pTimings_' + i);

  if (!name) { toast('Medicine name is required', 'error'); return; }

  const med = { id: Date.now() + i, name, dosage, frequency, timings, startDate, duration, meal, instructions, status: 'active', createdAt: new Date().toISOString() };
  medicines.push(med);
  createReminders(med);
  saveUserData();
  toast(name + ' added successfully!', 'success');
  document.getElementById('parsedCard_' + i).style.opacity = '0.5';
  document.getElementById('parsedCard_' + i).querySelector('button').textContent = '✓ Added';
  document.getElementById('parsedCard_' + i).querySelector('button').disabled = true;
}

// ===== TIMING CHIPS =====
function updateTimingFields(containerId, frequency, existingTimings) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const defaults = existingTimings || getDefaultTimings(frequency);
  container.innerHTML = defaults.map((t, i) => `
    <div class="timing-chip">
      <i class="fas fa-clock" style="color:#667eea;font-size:.85rem"></i>
      <input type="time" value="${t}" data-index="${i}">
    </div>
  `).join('');
}

function getTimingsFromChips(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return ['09:00'];
  return Array.from(container.querySelectorAll('input[type=time]')).map(i => i.value).filter(Boolean);
}

// ===== MANUAL FORM =====
function switchFormTab(tab) {
  document.querySelectorAll('.form-tab').forEach((b, i) => b.classList.toggle('active', (i===0 && tab==='auto') || (i===1 && tab==='manual')));
  document.getElementById('parsedMedicinesContainer').style.display = tab === 'auto' ? 'block' : 'none';
  document.getElementById('manualFormContainer').style.display = tab === 'manual' ? 'block' : 'none';
}

function submitManualForm(e) {
  e.preventDefault();
  const name = document.getElementById('mName').value.trim();
  const dosage = document.getElementById('mDosage').value.trim();
  const frequency = document.getElementById('mFrequency').value;
  const duration = parseInt(document.getElementById('mDuration').value) || 7;
  const meal = document.getElementById('mMeal').value;
  const startDate = document.getElementById('mStartDate').value || new Date().toISOString().split('T')[0];
  const instructions = document.getElementById('mInstructions').value.trim();
  const timings = getTimingsFromChips('mTimings');

  const med = { id: Date.now(), name, dosage, frequency, timings, startDate, duration, meal, instructions, status: 'active', createdAt: new Date().toISOString() };
  medicines.push(med);
  createReminders(med);
  saveUserData();
  toast(name + ' added!', 'success');
  e.target.reset();
  document.getElementById('mTimings').innerHTML = '';
}

// ===== ADD MEDICINE MODAL =====
function openAddMedicineModal() {
  document.getElementById('amStartDate').value = new Date().toISOString().split('T')[0];
  openModal('addMedicineModal');
}

function saveMedicineFromModal(e) {
  e.preventDefault();
  const name = document.getElementById('amName').value.trim();
  const dosage = document.getElementById('amDosage').value.trim();
  const frequency = document.getElementById('amFrequency').value;
  const duration = parseInt(document.getElementById('amDuration').value) || 7;
  const meal = document.getElementById('amMeal').value;
  const startDate = document.getElementById('amStartDate').value || new Date().toISOString().split('T')[0];
  const instructions = document.getElementById('amInstructions').value.trim();
  const timings = getTimingsFromChips('amTimings');

  const med = { id: Date.now(), name, dosage, frequency, timings, startDate, duration, meal, instructions, status: 'active', createdAt: new Date().toISOString() };
  medicines.push(med);
  createReminders(med);
  saveUserData();
  closeModal('addMedicineModal');
  toast(name + ' added!', 'success');
  e.target.reset();
  document.getElementById('amTimings').innerHTML = '';
  if (currentView === 'dashboard') { updateDashboardStats(); displayTodaySchedule(); }
  if (currentView === 'medicines') displayMedicines();
}

// ===== REMINDERS =====
function createReminders(medicine) {
  const startDate = new Date(medicine.startDate);
  for (let day = 0; day < medicine.duration; day++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + day);
    medicine.timings.forEach(time => {
      const [h, m] = time.split(':');
      const rt = new Date(d);
      rt.setHours(parseInt(h), parseInt(m), 0, 0);
      reminders.push({
        id: `${medicine.id}_${day}_${time}`,
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        meal: medicine.meal,
        time: rt.toISOString(),
        taken: false,
        missed: false
      });
    });
  }
}

// Track which reminders have already been alerted this session
const alertedReminders = new Set();

function checkReminders() {
  const now = new Date();
  const todayStr = now.toDateString();

  reminders.forEach(r => {
    if (r.taken || r.missed) return;
    if (alertedReminders.has(r.id)) return;

    const rt = new Date(r.time);
    if (rt.toDateString() !== todayStr) return;

    const diffMs = now - rt; // positive = past due
    // Fire if within 0–2 min past scheduled time (catches the 1-min check interval)
    if (diffMs >= 0 && diffMs <= 2 * 60 * 1000) {
      alertedReminders.add(r.id);
      triggerAlarm(r);
    }
  });
}

function triggerAlarm(reminder) {
  // 1. Loud alarm sound
  playAlarmSound();

  // 2. Voice announcement using Speech Synthesis
  speakReminder(reminder);

  // 3. Browser notification
  if ('Notification' in window && Notification.permission === 'granted') {
    const notif = new Notification('💊 Medicine Reminder — Action Required!', {
      body: `⚠️ You should take ${reminder.medicineName} ${reminder.dosage} RIGHT NOW!\n${reminder.meal ? '📌 ' + reminder.meal : ''}\nDo not skip your dose.`,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💊</text></svg>',
      requireInteraction: true,
      tag: reminder.id,
      vibrate: [300, 100, 300, 100, 300]
    });
    notif.onclick = () => { window.focus(); showReminderModal(reminder); notif.close(); };
  }

  // 4. In-app modal
  showReminderModal(reminder);

  // 5. Persistent top banner
  showAlarmBanner(reminder);
}

function speakReminder(reminder) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel(); // stop any ongoing speech
  const msg = new SpeechSynthesisUtterance();
  msg.text = `Attention! It is time to take your medicine. ${reminder.medicineName}, ${reminder.dosage}. ${reminder.meal ? 'Please take it ' + reminder.meal + '.' : ''} You should take it right now. Do not skip your dose.`;
  msg.lang = 'en-US';
  msg.rate = 0.88;
  msg.pitch = 1.1;
  msg.volume = 1.0;
  // Pick a clear voice if available
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => v.lang === 'en-US' && v.name.toLowerCase().includes('female'))
    || voices.find(v => v.lang === 'en-US')
    || voices[0];
  if (preferred) msg.voice = preferred;
  window.speechSynthesis.speak(msg);
}

function playAlarmSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Urgent repeating alarm pattern — louder and more attention-grabbing
    const pattern = [
      { freq: 1046, start: 0,    dur: 0.18 },
      { freq: 880,  start: 0.22, dur: 0.18 },
      { freq: 1046, start: 0.44, dur: 0.18 },
      { freq: 880,  start: 0.66, dur: 0.18 },
      { freq: 1318, start: 0.9,  dur: 0.35 },
    ];
    pattern.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square'; // harsher, more audible than sine
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.6, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.01);
    });
  } catch(e) { /* Audio not supported */ }
}

function showAlarmBanner(reminder) {
  // Remove existing banner if any
  const existing = document.getElementById('alarmBanner');
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = 'alarmBanner';
  banner.className = 'alarm-banner';
  banner.innerHTML = `
    <div class="alarm-banner-inner">
      <div class="alarm-icon-pulse"><i class="fas fa-bell"></i></div>
      <div class="alarm-text">
        <strong>⏰ Medicine Time!</strong>
        <span>Take <b>${reminder.medicineName}</b> ${reminder.dosage}${reminder.meal ? ' — ' + reminder.meal : ''}</span>
      </div>
      <div class="alarm-actions">
        <button class="btn btn-success btn-sm" onclick="markReminderAsTaken('${reminder.id}');document.getElementById('alarmBanner').remove()">
          <i class="fas fa-check"></i> Taken
        </button>
        <button class="btn btn-warning btn-sm" onclick="snoozeBanner('${reminder.id}')">
          <i class="fas fa-clock"></i> Snooze
        </button>
        <button class="btn btn-outline btn-sm" onclick="document.getElementById('alarmBanner').remove()" style="padding:7px 10px">
          <i class="fas fa-times"></i>
        </button>
      </div>
    </div>`;
  document.body.appendChild(banner);

  // Auto-dismiss after 60 seconds if not acted on
  setTimeout(() => { if (document.getElementById('alarmBanner')) banner.remove(); }, 60000);
}

function snoozeBanner(reminderId) {
  const r = reminders.find(r => r.id === reminderId);
  if (r) {
    alertedReminders.delete(reminderId); // allow re-trigger after snooze
    setTimeout(() => triggerAlarm(r), 5 * 60 * 1000);
  }
  const banner = document.getElementById('alarmBanner');
  if (banner) banner.remove();
  toast('Snoozed for 5 minutes', 'info');
}

function showReminderModal(reminder) {
  currentReminderId = reminder.id;
  const scheduledTime = formatTime(new Date(reminder.time).toTimeString().slice(0,5));
  document.getElementById('reminderBody').innerHTML = `
    <div class="reminder-body-content">
      <div class="reminder-pill-icon"><i class="fas fa-pills"></i></div>
      <h4>It's time to take your medicine!</h4>
      <div class="reminder-med-name">${reminder.medicineName}</div>
      <div class="reminder-details">
        <span><i class="fas fa-capsules"></i> ${reminder.dosage}</span>
        ${reminder.meal ? `<span><i class="fas fa-utensils"></i> ${reminder.meal}</span>` : ''}
        <span><i class="fas fa-clock"></i> Scheduled at ${scheduledTime}</span>
      </div>
    </div>`;
  openModal('reminderModal');
}

function markCurrentAsTaken() {
  if (!currentReminderId) return;
  const r = reminders.find(r => r.id === currentReminderId);
  if (r) { r.taken = true; r.takenAt = new Date().toISOString(); }
  saveUserData();
  closeModal('reminderModal');
  toast('Medicine marked as taken!', 'success');
  if (currentView === 'dashboard') { updateDashboardStats(); displayTodaySchedule(); }
}

function markCurrentAsMissed() {
  if (!currentReminderId) return;
  const r = reminders.find(r => r.id === currentReminderId);
  if (r) { r.missed = true; r.missedAt = new Date().toISOString(); }
  saveUserData();
  closeModal('reminderModal');
  toast('Marked as missed', 'warning');
  if (currentView === 'dashboard') { updateDashboardStats(); displayTodaySchedule(); }
}

function snoozeReminder() {
  if (!currentReminderId) return;
  const r = reminders.find(r => r.id === currentReminderId);
  if (r) {
    alertedReminders.delete(currentReminderId);
    setTimeout(() => triggerAlarm(r), 5 * 60 * 1000);
  }
  closeModal('reminderModal');
  toast('Snoozed for 5 minutes', 'info');
}

function markReminderAsTaken(id) {
  const r = reminders.find(r => r.id === id);
  if (r) { r.taken = true; r.takenAt = new Date().toISOString(); r.missed = false; }
  saveUserData();
  toast('Marked as taken!', 'success');
  updateDashboardStats(); displayTodaySchedule();
}

function markReminderAsMissed(id) {
  const r = reminders.find(r => r.id === id);
  if (r) { r.missed = true; r.missedAt = new Date().toISOString(); }
  saveUserData();
  toast('Marked as missed', 'warning');
  updateDashboardStats(); displayTodaySchedule();
}

// ===== DASHBOARD =====
function updateDashboardStats() {
  const today = new Date().toDateString();
  const todayR = reminders.filter(r => new Date(r.time).toDateString() === today);
  const now = new Date();
  document.getElementById('totalMedicines').textContent = medicines.length;
  document.getElementById('takenToday').textContent = todayR.filter(r => r.taken).length;
  document.getElementById('pendingToday').textContent = todayR.filter(r => !r.taken && !r.missed && new Date(r.time) > now).length;
  document.getElementById('missedToday').textContent = todayR.filter(r => r.missed || (!r.taken && new Date(r.time) < now)).length;
}

function displayTodaySchedule() {
  const container = document.getElementById('todaySchedule');
  if (!container) return;
  const today = new Date().toDateString();
  const now = new Date();
  const todayR = reminders.filter(r => new Date(r.time).toDateString() === today).sort((a,b) => new Date(a.time)-new Date(b.time));

  if (todayR.length === 0) {
    container.innerHTML = `<div class="empty-state"><i class="fas fa-calendar-check"></i><h3>No medicines scheduled today</h3><p>Add medicines to see your daily schedule</p></div>`;
    return;
  }

  container.innerHTML = todayR.map(r => {
    const t = new Date(r.time);
    let status = 'pending';
    if (r.taken) status = 'taken';
    else if (r.missed) status = 'missed';
    else if (t < now) status = 'overdue';

    const statusIcon = { taken:'<i class="fas fa-check-circle" style="color:#10b981"></i>', missed:'<i class="fas fa-times-circle" style="color:#ef4444"></i>', overdue:'<i class="fas fa-exclamation-circle" style="color:#ef4444"></i>', pending:'<i class="fas fa-clock" style="color:#f59e0b"></i>' };

    return `<div class="schedule-item ${status}">
      <div class="schedule-time">${formatTime(t.toTimeString().slice(0,5))}</div>
      <div class="schedule-medicine">
        <div class="med-name">${r.medicineName}</div>
        <div class="med-dose">${r.dosage}${r.meal ? ' · ' + r.meal : ''}</div>
      </div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:10px">
        ${statusIcon[status]}
        ${!r.taken && !r.missed ? `
          <button class="btn btn-success btn-sm" onclick="markReminderAsTaken('${r.id}')"><i class="fas fa-check"></i> Taken</button>
          <button class="btn btn-danger btn-sm" onclick="markReminderAsMissed('${r.id}')"><i class="fas fa-times"></i> Missed</button>
        ` : ''}
      </div>
    </div>`;
  }).join('');
}

// ===== MEDICINES =====
function displayMedicines(filter = 'all') {
  const grid = document.getElementById('medicinesGrid');
  if (!grid) return;
  let list = medicines;
  if (filter === 'active') list = medicines.filter(m => getMedicineStatus(m) === 'active');
  if (filter === 'completed') list = medicines.filter(m => getMedicineStatus(m) === 'completed');

  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-pills"></i><h3>No medicines found</h3><p>Upload a prescription or add medicines manually</p><button class="btn btn-primary" onclick="openAddMedicineModal()" style="margin-top:16px"><i class="fas fa-plus"></i> Add Medicine</button></div>`;
    return;
  }

  grid.innerHTML = list.map(med => {
    const prog = calcProgress(med);
    const status = getMedicineStatus(med);
    return `<div class="medicine-card ${status}">
      <div class="med-card-header">
        <div>
          <div class="med-card-title">${med.name}</div>
          <div style="margin-top:4px"><span class="dosage-badge">${med.dosage}</span></div>
        </div>
        <span style="font-size:.8rem;font-weight:700;padding:4px 10px;border-radius:12px;background:${status==='active'?'#dcfce7':status==='completed'?'#f1f5f9':'#fee2e2'};color:${status==='active'?'#16a34a':status==='completed'?'#64748b':'#dc2626'}">${status}</span>
      </div>
      <div class="med-card-details">
        <div class="detail-row"><i class="fas fa-redo"></i>${getFreqText(med.frequency)}</div>
        <div class="detail-row"><i class="fas fa-calendar"></i>Started: ${formatDate(med.startDate)}</div>
        <div class="detail-row"><i class="fas fa-hourglass-half"></i>${prog.daysRemaining} days remaining</div>
        ${med.meal ? `<div class="detail-row"><i class="fas fa-utensils"></i>${med.meal}</div>` : ''}
        ${med.instructions ? `<div class="detail-row"><i class="fas fa-info-circle"></i>${med.instructions}</div>` : ''}
      </div>
      <div class="timing-badges">${med.timings.map(t => `<span class="timing-badge"><i class="fas fa-clock" style="font-size:.7rem"></i> ${formatTime(t)}</span>`).join('')}</div>
      <div class="med-progress">
        <div class="progress-label"><span>Progress</span><span>${prog.percentage}%</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${prog.percentage}%"></div></div>
      </div>
      <div class="med-card-actions">
        <button class="btn btn-secondary btn-sm" onclick="viewMedicineDetail(${med.id})"><i class="fas fa-eye"></i> Details</button>
        <button class="btn btn-danger btn-sm" onclick="deleteMedicine(${med.id})"><i class="fas fa-trash"></i></button>
      </div>
    </div>`;
  }).join('');
}

function filterMedicines(filter, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  displayMedicines(filter);
}

function deleteMedicine(id) {
  if (!confirm('Delete this medicine and all its reminders?')) return;
  medicines = medicines.filter(m => m.id !== id);
  reminders = reminders.filter(r => r.medicineId !== id);
  saveUserData();
  displayMedicines();
  toast('Medicine deleted', 'info');
}

function viewMedicineDetail(id) {
  const med = medicines.find(m => m.id === id);
  if (!med) return;
  const medReminders = reminders.filter(r => r.medicineId === id);
  const taken = medReminders.filter(r => r.taken).length;
  const missed = medReminders.filter(r => r.missed).length;
  const total = medReminders.length;
  const adherence = total > 0 ? Math.round((taken / total) * 100) : 0;

  // Build daily log (last 7 days)
  const today = new Date();
  const logRows = [];
  for (let d = 6; d >= 0; d--) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    const dateStr = date.toDateString();
    const dayR = medReminders.filter(r => new Date(r.time).toDateString() === dateStr);
    if (dayR.length === 0) continue;
    const allTaken = dayR.every(r => r.taken);
    const anyMissed = dayR.some(r => r.missed);
    const status = allTaken ? 'taken' : anyMissed ? 'missed' : 'pending';
    logRows.push(`<div class="log-row"><span class="log-date">${date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</span><span class="log-status log-${status}">${status.charAt(0).toUpperCase()+status.slice(1)}</span></div>`);
  }

  document.getElementById('detailMedicineName').textContent = med.name;
  document.getElementById('medicineDetailBody').innerHTML = `
    <div class="detail-section">
      <h4>Medicine Information</h4>
      <div class="detail-grid">
        <div class="detail-item"><label>Name</label><span>${med.name}</span></div>
        <div class="detail-item"><label>Dosage</label><span>${med.dosage}</span></div>
        <div class="detail-item"><label>Frequency</label><span>${getFreqText(med.frequency)}</span></div>
        <div class="detail-item"><label>Duration</label><span>${med.duration} days</span></div>
        <div class="detail-item"><label>Start Date</label><span>${formatDate(med.startDate)}</span></div>
        <div class="detail-item"><label>Meal</label><span>${med.meal || 'No restriction'}</span></div>
      </div>
      ${med.instructions ? `<div style="margin-top:12px;padding:12px;background:#f8fafc;border-radius:8px;font-size:.9rem;color:#475569"><i class="fas fa-info-circle" style="color:#667eea"></i> ${med.instructions}</div>` : ''}
    </div>
    <div class="detail-section">
      <h4>Adherence Summary</h4>
      <div class="detail-grid">
        <div class="detail-item"><label>Adherence Rate</label><span style="color:#667eea">${adherence}%</span></div>
        <div class="detail-item"><label>Total Doses</label><span>${total}</span></div>
        <div class="detail-item"><label>Taken</label><span style="color:#10b981">${taken}</span></div>
        <div class="detail-item"><label>Missed</label><span style="color:#ef4444">${missed}</span></div>
      </div>
    </div>
    <div class="detail-section">
      <h4>Daily Log (Last 7 Days)</h4>
      <div class="daily-log">${logRows.length > 0 ? logRows.join('') : '<p style="color:#94a3b8;text-align:center;padding:20px">No history yet</p>'}</div>
    </div>`;
  openModal('medicineDetailModal');
}

// ===== TRENDS =====
function updateTrends() {
  const period = parseInt(document.getElementById('trendPeriod').value) || 7;
  const today = new Date();

  // Collect data for period
  let totalDoses = 0, takenDoses = 0, missedDoses = 0;
  const dailyData = [];

  for (let d = period - 1; d >= 0; d--) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    const dateStr = date.toDateString();
    const dayR = reminders.filter(r => new Date(r.time).toDateString() === dateStr);
    const dayTaken = dayR.filter(r => r.taken).length;
    const dayTotal = dayR.length;
    totalDoses += dayTotal;
    takenDoses += dayTaken;
    missedDoses += dayR.filter(r => r.missed).length;
    dailyData.push({ date, label: date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}), taken: dayTaken, total: dayTotal, pct: dayTotal > 0 ? Math.round((dayTaken/dayTotal)*100) : 0 });
  }

  const adherence = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

  // Adherence ring
  document.getElementById('adherencePercent').textContent = adherence + '%';
  const circumference = 2 * Math.PI * 50;
  const offset = circumference - (adherence / 100) * circumference;
  const ring = document.getElementById('adherenceRing');
  ring.style.strokeDasharray = circumference;
  ring.style.strokeDashoffset = offset;
  ring.style.stroke = adherence >= 80 ? '#10b981' : adherence >= 50 ? '#f59e0b' : '#ef4444';

  // Stats
  document.getElementById('totalTaken').textContent = takenDoses;
  document.getElementById('totalMissed').textContent = missedDoses;

  // Streak
  let streak = 0;
  for (let d = 0; d < 30; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    const dateStr = date.toDateString();
    const dayR = reminders.filter(r => new Date(r.time).toDateString() === dateStr);
    if (dayR.length === 0) continue;
    if (dayR.every(r => r.taken)) streak++;
    else break;
  }
  document.getElementById('streakDays').textContent = streak;

  // Best day
  const dayTotals = {};
  reminders.forEach(r => {
    if (!r.taken) return;
    const day = new Date(r.time).toLocaleDateString('en-US',{weekday:'long'});
    dayTotals[day] = (dayTotals[day] || 0) + 1;
  });
  const bestDay = Object.entries(dayTotals).sort((a,b) => b[1]-a[1])[0];
  document.getElementById('bestDay').textContent = bestDay ? bestDay[0].slice(0,3) : '-';

  // Daily chart
  const ctx = document.getElementById('dailyChart').getContext('2d');
  if (dailyChart) dailyChart.destroy();
  dailyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: dailyData.slice(-7).map(d => d.label),
      datasets: [
        { label: 'Taken', data: dailyData.slice(-7).map(d => d.taken), backgroundColor: 'rgba(16,185,129,.8)', borderRadius: 6 },
        { label: 'Missed', data: dailyData.slice(-7).map(d => d.total - d.taken), backgroundColor: 'rgba(239,68,68,.6)', borderRadius: 6 }
      ]
    },
    options: { responsive: true, plugins: { legend: { position: 'top' } }, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } } } }
  });

  // Heatmap (last 35 days)
  const heatmap = document.getElementById('heatmapContainer');
  let heatHtml = '';
  for (let d = 34; d >= 0; d--) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    const dateStr = date.toDateString();
    const dayR = reminders.filter(r => new Date(r.time).toDateString() === dateStr);
    const pct = dayR.length > 0 ? dayR.filter(r => r.taken).length / dayR.length : -1;
    const level = pct < 0 ? 0 : pct === 0 ? 0 : pct < 0.5 ? 1 : pct < 1 ? 2 : 3;
    const tip = pct < 0 ? 'No data' : `${Math.round(pct*100)}% adherence`;
    heatHtml += `<div class="heat-cell heat-${level}" data-tip="${date.toLocaleDateString()} — ${tip}" title="${date.toLocaleDateString()} — ${tip}"></div>`;
  }
  heatmap.innerHTML = heatHtml;

  // Per-medicine adherence
  const pmContainer = document.getElementById('perMedicineStats');
  if (medicines.length === 0) { pmContainer.innerHTML = '<p style="color:#94a3b8;text-align:center;padding:20px">No medicines added yet</p>'; return; }
  pmContainer.innerHTML = medicines.map(med => {
    const medR = reminders.filter(r => r.medicineId === med.id);
    const taken = medR.filter(r => r.taken).length;
    const total = medR.length;
    const pct = total > 0 ? Math.round((taken/total)*100) : 0;
    return `<div class="pm-row">
      <span class="pm-name">${med.name}</span>
      <div class="pm-bar-wrap"><div class="pm-bar-fill" style="width:${pct}%"></div></div>
      <span class="pm-pct">${pct}%</span>
    </div>`;
  }).join('');
}

// ===== PROFILE =====
function loadProfileData() {
  if (!currentUser) return;
  document.getElementById('profileName').value = currentUser.name || '';
  document.getElementById('profileEmail').value = currentUser.email || '';
  document.getElementById('profilePhone').value = currentUser.phone || '';
}

function saveProfile(e) {
  e.preventDefault();
  currentUser.name = document.getElementById('profileName').value;
  currentUser.email = document.getElementById('profileEmail').value;
  currentUser.phone = document.getElementById('profilePhone').value;
  localStorage.setItem('currentUser', JSON.stringify(currentUser));
  document.getElementById('userName').textContent = currentUser.name;
  document.getElementById('userEmail').textContent = currentUser.email;
  toast('Profile updated!', 'success');
}

// ===== MODALS =====
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
// Close on backdrop click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal')) closeModal(e.target.id);
});

// ===== UTILS =====
function calcProgress(med) {
  const start = new Date(med.startDate);
  const end = new Date(start);
  end.setDate(start.getDate() + med.duration);
  const now = new Date();
  const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
  return { percentage: Math.round(pct), daysRemaining: Math.max(0, Math.ceil((end - now) / 86400000)) };
}

function getMedicineStatus(med) {
  const p = calcProgress(med);
  if (p.percentage >= 100) return 'completed';
  return 'active';
}

function getFreqText(f) {
  return { once:'Once daily', twice:'Twice daily', thrice:'Three times daily', four:'Four times daily' }[f] || f;
}

function formatDate(ds) {
  return new Date(ds).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
}

function formatTime(ts) {
  const [h, m] = ts.split(':');
  const hour = parseInt(h);
  return `${hour % 12 || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function toast(msg, type = 'info') {
  const icons = { success:'fa-check-circle', error:'fa-times-circle', warning:'fa-exclamation-triangle', info:'fa-info-circle' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fas ${icons[type]}"></i><span>${msg}</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ===== CHATBOT =====
let chatbotOpen = false;

document.addEventListener('DOMContentLoaded', () => {
  // Set welcome time
  const wt = document.getElementById('botWelcomeTime');
  if (wt) wt.textContent = nowTime();
  // Show FAB after 2s
  setTimeout(() => {
    const fab = document.getElementById('chatbotFab');
    if (fab) { fab.style.display = 'flex'; document.getElementById('fabBadge').style.display = 'flex'; }
  }, 2000);
});

function nowTime() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function toggleChatbot() {
  chatbotOpen = !chatbotOpen;
  const widget = document.getElementById('chatbotWidget');
  const fab = document.getElementById('chatbotFab');
  const badge = document.getElementById('fabBadge');
  widget.style.display = chatbotOpen ? 'flex' : 'none';
  fab.style.display = chatbotOpen ? 'none' : 'flex';
  if (chatbotOpen) {
    badge.style.display = 'none';
    setTimeout(() => document.getElementById('chatInput').focus(), 100);
    scrollChat();
  }
}

function clearChat() {
  document.getElementById('chatMessages').innerHTML = `
    <div class="chat-date-divider">Today</div>
    <div class="chat-msg bot">
      <div class="bot-avatar-sm"><i class="fas fa-robot"></i></div>
      <div class="chat-bubble-wrap">
        <div class="chat-bubble">Chat cleared! How can I help you? 😊</div>
        <span class="chat-time">${nowTime()}</span>
      </div>
    </div>`;
  document.getElementById('quickCats').style.display = 'flex';
}

function scrollChat() {
  const msgs = document.getElementById('chatMessages');
  if (msgs) msgs.scrollTop = msgs.scrollHeight;
}

function sendSuggestion(btn) {
  const text = btn.textContent.replace(/^\s*\S+\s/, '').trim(); // strip icon text
  document.getElementById('quickCats').style.display = 'none';
  appendUserMsg(text);
  const typingId = showTyping();
  setTimeout(() => { removeTyping(typingId); appendBotMsg(getBotResponse(text)); }, 700 + Math.random() * 500);
}

function sendChat() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  document.getElementById('quickCats').style.display = 'none';
  appendUserMsg(text);
  const typingId = showTyping();
  setTimeout(() => { removeTyping(typingId); appendBotMsg(getBotResponse(text)); }, 700 + Math.random() * 600);
}

function appendUserMsg(text) {
  const msgs = document.getElementById('chatMessages');
  msgs.innerHTML += `
    <div class="chat-msg user">
      <div class="chat-bubble-wrap">
        <div class="chat-bubble">${escapeHtml(text)}</div>
        <span class="chat-time">${nowTime()}</span>
      </div>
    </div>`;
  scrollChat();
}

function appendBotMsg(html) {
  const msgs = document.getElementById('chatMessages');
  msgs.innerHTML += `
    <div class="chat-msg bot">
      <div class="bot-avatar-sm"><i class="fas fa-robot"></i></div>
      <div class="chat-bubble-wrap">
        <div class="chat-bubble">${html}</div>
        <span class="chat-time">${nowTime()}</span>
      </div>
    </div>`;
  scrollChat();
}

function showTyping() {
  const id = 'typing_' + Date.now();
  const msgs = document.getElementById('chatMessages');
  msgs.innerHTML += `
    <div class="chat-msg bot" id="${id}">
      <div class="bot-avatar-sm"><i class="fas fa-robot"></i></div>
      <div class="chat-bubble-wrap">
        <div class="chat-bubble typing-bubble"><span></span><span></span><span></span></div>
      </div>
    </div>`;
  scrollChat();
  return id;
}

function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function escapeHtml(t) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// Voice input
let recognition = null;
function toggleVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { toast('Voice input not supported in this browser', 'warning'); return; }
  if (recognition) { recognition.stop(); recognition = null; document.getElementById('micBtn').classList.remove('mic-active'); return; }
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  document.getElementById('micBtn').classList.add('mic-active');
  recognition.onresult = e => {
    document.getElementById('chatInput').value = e.results[0][0].transcript;
    document.getElementById('micBtn').classList.remove('mic-active');
    recognition = null;
    sendChat();
  };
  recognition.onerror = () => { document.getElementById('micBtn').classList.remove('mic-active'); recognition = null; };
  recognition.onend = () => { document.getElementById('micBtn').classList.remove('mic-active'); recognition = null; };
  recognition.start();
}

// ===== BOT KNOWLEDGE BASE =====
function getBotResponse(input) {
  const q = input.toLowerCase().trim();

  // --- My medicines / schedule ---
  if (/my medicine|today.*medicine|medicine.*today|what.*take|schedule|my dose/.test(q)) {
    if (!medicines || medicines.length === 0)
      return "You haven't added any medicines yet. Go to <b>Prescription</b> to upload or add medicines manually.";
    const today = new Date().toDateString();
    const todayR = reminders.filter(r => new Date(r.time).toDateString() === today).sort((a,b)=>new Date(a.time)-new Date(b.time));
    if (todayR.length === 0) return "No medicines scheduled for today. Check your medicine list to verify start dates.";
    const list = todayR.map(r => {
      const status = r.taken ? '✅ Taken' : r.missed ? '❌ Missed' : '⏳ Pending';
      return `<li><b>${r.medicineName}</b> ${r.dosage} at ${formatTime(new Date(r.time).toTimeString().slice(0,5))} — ${status}</li>`;
    }).join('');
    return `Here's your medicine schedule for today:<ul style="margin:8px 0 0 16px">${list}</ul>`;
  }

  // --- Missed dose ---
  if (/miss|forgot|skip|didn.t take/.test(q)) {
    return "⚠️ <b>Missed a dose?</b><br>• If it's close to the scheduled time, take it as soon as you remember.<br>• If it's almost time for the next dose, skip the missed one — never double dose.<br>• For critical medicines (blood pressure, diabetes, antibiotics), consult your doctor if you miss frequently.<br>• Mark it as missed in the app so your adherence is tracked accurately.";
  }

  // --- Adherence / streak ---
  if (/adherence|streak|compliance|how.*doing|progress/.test(q)) {
    const total = reminders.filter(r => new Date(r.time) < new Date()).length;
    const taken = reminders.filter(r => r.taken).length;
    const pct = total > 0 ? Math.round((taken/total)*100) : 0;
    return `📊 <b>Your Adherence Stats:</b><br>• Overall adherence: <b>${pct}%</b><br>• Doses taken: <b>${taken}</b> out of <b>${total}</b><br>${pct >= 80 ? '🌟 Great job! Keep it up!' : pct >= 50 ? '💪 Good effort, try to be more consistent.' : '⚠️ Your adherence is low. Try setting reminders and keeping medicines visible.'}`;
  }

  // --- Medicine info ---
  if (/paracetamol|acetaminophen/.test(q)) {
    return "💊 <b>Paracetamol (Acetaminophen)</b><br>• Used for: Fever, mild to moderate pain (headache, toothache, body ache)<br>• Dosage: Usually 500mg–1g every 4–6 hours, max 4g/day<br>• Take with or without food<br>• ⚠️ Avoid alcohol; don't exceed recommended dose — liver damage risk<br>• Safe for most adults and children (weight-based dosing for kids)";
  }
  if (/amoxicillin|amoxycillin/.test(q)) {
    return "💊 <b>Amoxicillin</b><br>• Used for: Bacterial infections (throat, ear, chest, UTI, skin)<br>• Important: Complete the full course even if you feel better<br>• Common side effects: Nausea, diarrhea, rash<br>• ⚠️ Tell your doctor if you're allergic to penicillin<br>• Take with food to reduce stomach upset";
  }
  if (/metformin/.test(q)) {
    return "💊 <b>Metformin</b><br>• Used for: Type 2 diabetes — lowers blood sugar<br>• Take with meals to reduce nausea<br>• Common side effects: Nausea, diarrhea (usually improves over time)<br>• ⚠️ Stay hydrated; avoid alcohol<br>• Regular blood sugar monitoring is important";
  }
  if (/ibuprofen/.test(q)) {
    return "💊 <b>Ibuprofen</b><br>• Used for: Pain, inflammation, fever<br>• Always take with food or milk to protect stomach<br>• ⚠️ Avoid if you have kidney issues, ulcers, or are on blood thinners<br>• Don't take for more than 10 days without doctor advice";
  }
  if (/azithromycin/.test(q)) {
    return "💊 <b>Azithromycin</b><br>• Used for: Bacterial infections (respiratory, skin, ear)<br>• Usually a 3–5 day course<br>• Can be taken with or without food<br>• ⚠️ May cause heart rhythm changes — inform doctor of any heart conditions";
  }
  if (/omeprazole|pantoprazole|rabeprazole/.test(q)) {
    return "💊 <b>Proton Pump Inhibitors (Omeprazole/Pantoprazole)</b><br>• Used for: Acidity, GERD, stomach ulcers<br>• Best taken 30 minutes before breakfast<br>• Don't crush or chew — swallow whole<br>• Long-term use: discuss with doctor (may affect magnesium/B12 levels)";
  }
  if (/cetirizine|loratadine|antihistamine/.test(q)) {
    return "💊 <b>Antihistamines (Cetirizine/Loratadine)</b><br>• Used for: Allergies, hay fever, hives, runny nose<br>• Cetirizine may cause drowsiness — avoid driving<br>• Loratadine is non-drowsy<br>• Can be taken with or without food";
  }
  if (/vitamin d|vitamin d3/.test(q)) {
    return "💊 <b>Vitamin D3</b><br>• Used for: Bone health, immunity, calcium absorption<br>• Take with a fatty meal for best absorption<br>• Deficiency symptoms: fatigue, bone pain, muscle weakness<br>• Normal range: 30–100 ng/mL — get blood test to check levels";
  }

  // --- Side effects ---
  if (/side effect|adverse|reaction/.test(q)) {
    return "⚠️ <b>About Side Effects:</b><br>• All medicines can have side effects — most are mild and temporary<br>• Common ones: nausea, headache, dizziness, stomach upset<br>• Serious signs to watch: difficulty breathing, severe rash, swelling of face/throat<br>• Always read the medicine leaflet<br>• Report side effects to your doctor — don't stop medicine without consulting them";
  }

  // --- Drug interactions ---
  if (/interact|combination|mix|together|two medicine/.test(q)) {
    return "🔄 <b>Drug Interactions:</b><br>• Always tell your doctor ALL medicines you're taking (including supplements)<br>• Common risky combos: blood thinners + NSAIDs, antidepressants + certain painkillers<br>• Avoid grapefruit juice with many medicines (affects absorption)<br>• Alcohol interacts with most medicines — avoid or limit<br>• Use a pharmacist or doctor to check interactions before combining";
  }

  // --- Storage ---
  if (/store|storage|keep medicine|refrigerat/.test(q)) {
    return "🌡️ <b>Medicine Storage Tips:</b><br>• Most medicines: cool, dry place away from sunlight (15–25°C)<br>• Some (insulin, certain eye drops): refrigerate but don't freeze<br>• Keep away from children and pets<br>• Don't store in bathroom — humidity degrades medicines<br>• Check expiry dates regularly and dispose of expired medicines safely";
  }

  // --- Expiry ---
  if (/expir|expired|old medicine/.test(q)) {
    return "📅 <b>Expired Medicines:</b><br>• Never take expired medicines — potency decreases and they can be harmful<br>• Dispose safely: return to pharmacy, don't flush down toilet<br>• Check expiry dates when you pick up new prescriptions<br>• The app tracks your medicine duration — use it to stay on schedule";
  }

  // --- Pregnancy ---
  if (/pregnan|breastfeed|nursing/.test(q)) {
    return "🤰 <b>Medicines During Pregnancy/Breastfeeding:</b><br>• Always consult your doctor before taking ANY medicine<br>• Even OTC medicines like ibuprofen can be harmful in pregnancy<br>• Paracetamol is generally considered safer but still consult<br>• Some medicines pass into breast milk — doctor guidance is essential<br>• Never self-medicate during pregnancy";
  }

  // --- Children ---
  if (/child|kid|baby|infant|pediatric/.test(q)) {
    return "👶 <b>Medicines for Children:</b><br>• Always use weight-based dosing for children — not adult doses<br>• Use child-specific formulations (syrups, chewables)<br>• Never give aspirin to children under 16 (Reye's syndrome risk)<br>• Keep all medicines out of children's reach<br>• Consult a pediatrician for any medicine for infants under 2";
  }

  // --- Diabetes ---
  if (/diabet|blood sugar|glucose|insulin/.test(q)) {
    return "🩸 <b>Diabetes Management Tips:</b><br>• Take medicines at the same time every day<br>• Monitor blood sugar regularly as advised<br>• Never skip meals when on insulin or sulfonylureas (hypoglycemia risk)<br>• Exercise helps — but check blood sugar before and after<br>• Signs of low blood sugar: shakiness, sweating, confusion — eat sugar immediately<br>• Regular HbA1c tests (every 3 months) to track long-term control";
  }

  // --- Blood pressure ---
  if (/blood pressure|hypertension|bp/.test(q)) {
    return "❤️ <b>Blood Pressure Tips:</b><br>• Take BP medicines at the same time daily — never skip<br>• Reduce salt intake (less than 5g/day)<br>• Exercise regularly (30 min/day, 5 days/week)<br>• Avoid smoking and limit alcohol<br>• Stress management: meditation, yoga<br>• Monitor BP at home — keep a log<br>• Normal: below 120/80 mmHg";
  }

  // --- Fever ---
  if (/fever|temperature|high temp/.test(q)) {
    return "🌡️ <b>Managing Fever:</b><br>• Paracetamol or Ibuprofen for fever above 38.5°C<br>• Stay hydrated — drink plenty of fluids<br>• Rest and avoid strenuous activity<br>• Lukewarm sponging can help<br>• ⚠️ See a doctor if: fever above 39.5°C, lasts more than 3 days, accompanied by rash, stiff neck, or difficulty breathing";
  }

  // --- Headache ---
  if (/headache|migraine|head pain/.test(q)) {
    return "🤕 <b>Headache Relief:</b><br>• Mild headache: Paracetamol 500mg–1g, rest, hydration<br>• Migraine: Triptans (prescription), dark quiet room, cold compress<br>• Tension headache: Ibuprofen, neck stretches, stress reduction<br>• ⚠️ Seek urgent care if: sudden severe headache ('thunderclap'), headache with fever+stiff neck, or after head injury";
  }

  // --- Cold / cough ---
  if (/cold|cough|flu|runny nose|sore throat/.test(q)) {
    return "🤧 <b>Cold & Cough:</b><br>• Most colds are viral — antibiotics won't help<br>• Rest, fluids, and steam inhalation<br>• Paracetamol for fever/body ache<br>• Antihistamines for runny nose<br>• Cough syrups: expectorants for productive cough, suppressants for dry cough<br>• ⚠️ See doctor if: cough lasts more than 2 weeks, blood in sputum, high fever, difficulty breathing";
  }

  // --- Sleep ---
  if (/sleep|insomnia|can.t sleep/.test(q)) {
    return "😴 <b>Sleep & Medicines:</b><br>• Maintain a consistent sleep schedule<br>• Avoid caffeine after 2 PM<br>• Some medicines cause insomnia (steroids, decongestants) — take them in the morning<br>• Some medicines cause drowsiness — take at bedtime<br>• Melatonin (0.5–5mg) can help with sleep onset<br>• ⚠️ Avoid sleeping pills without doctor advice — dependency risk";
  }

  // --- Antibiotic tips ---
  if (/antibiotic|antibacterial/.test(q)) {
    return "💊 <b>Antibiotic Tips:</b><br>• Always complete the full course — stopping early causes resistance<br>• Take at evenly spaced intervals (e.g., every 8 hours for TDS)<br>• Some need food, some need empty stomach — check the label<br>• Probiotics can help prevent antibiotic-associated diarrhea<br>• ⚠️ Never share antibiotics or use leftover ones<br>• Antibiotics don't work for viral infections (cold, flu)";
  }

  // --- Reminder tips ---
  if (/remind|forget|tip|remember/.test(q)) {
    return "💡 <b>Tips to Never Miss a Dose:</b><br>• Keep medicines in a visible place (breakfast table, bedside)<br>• Use a pill organizer (weekly box)<br>• Link medicine time to a daily habit (after brushing, with meals)<br>• Enable browser notifications in this app<br>• Ask a family member to remind you<br>• Set multiple phone alarms<br>• The app's reminder system will alert you automatically!";
  }

  // --- Emergency ---
  if (/emergency|overdose|too much medicine|accidental/.test(q)) {
    return "🚨 <b>EMERGENCY — Medicine Overdose:</b><br>• Call emergency services immediately (112 / 911)<br>• Do NOT induce vomiting unless instructed by medical staff<br>• Keep the medicine bottle/packaging to show doctors<br>• Stay with the person and keep them calm<br>• If conscious, give water only if advised<br>• Time is critical — act immediately";
  }

  // --- General health ---
  if (/healthy|health tip|stay healthy|wellness/.test(q)) {
    return "🌿 <b>General Health Tips:</b><br>• 💧 Drink 8 glasses of water daily<br>• 🥗 Eat balanced meals — fruits, vegetables, whole grains<br>• 🏃 Exercise 30 minutes daily<br>• 😴 Sleep 7–8 hours per night<br>• 🚭 Avoid smoking and limit alcohol<br>• 🧘 Manage stress through meditation or hobbies<br>• 🩺 Regular health checkups (annually)<br>• 💊 Take medicines as prescribed — adherence saves lives";
  }

  // --- What is MediBot ---
  if (/who are you|what are you|medibot|about you/.test(q)) {
    return "🤖 I'm <b>MediBot</b>, your personal health assistant built into MediCare Pro!<br><br>I can help you with:<br>• 📋 Your medicine schedule & adherence<br>• 💊 Medicine information & side effects<br>• 🏥 General health tips & advice<br>• ⚠️ Drug interactions & safety<br>• 🩺 Symptom guidance<br><br>Just ask me anything health-related!";
  }

  // --- Greeting ---
  if (/^(hi|hello|hey|good morning|good evening|good afternoon|namaste)/.test(q)) {
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return `${greet}! 👋 How can I help you today? You can ask me about your medicines, health tips, or any health questions.`;
  }

  // --- Thank you ---
  if (/thank|thanks|great|awesome|helpful/.test(q)) {
    return "You're welcome! 😊 Stay healthy and don't forget your medicines. Is there anything else I can help you with?";
  }

  // --- Default fallback ---
  return `I'm not sure about that specific question. Here are some things I can help with:<br>
    <ul style="margin:8px 0 0 16px">
      <li>Your today's medicine schedule</li>
      <li>Medicine info (e.g., "What is Paracetamol?")</li>
      <li>Side effects & drug interactions</li>
      <li>Health tips (diabetes, BP, fever, etc.)</li>
      <li>Missed dose guidance</li>
    </ul>
    <br>Try asking one of those, or consult your doctor for specific medical advice.`;
}
