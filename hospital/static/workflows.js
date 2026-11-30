'use strict';

let csrf = '';
let users = [];
let busy = false;
let statusTimeout;
const pair = (ar, en) => language === 'ar' ? ar : en;
const statusRegion = document.getElementById('appStatus');

function announce(message, error = false) {
  clearTimeout(statusTimeout);
  statusRegion.textContent = message;
  statusRegion.dataset.error = String(error);
  if (message && !error) statusTimeout = setTimeout(() => {statusRegion.textContent = '';}, 3000);
}

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf},
    body: JSON.stringify(body)
  };
  const response = await fetch('/api/' + path, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), {status: response.status});
  return result;
}

function applySession(result) {
  csrf = result.csrf;
  account = result.account;
  users = result.users || [];
  if (account) {
    db = result.state;
    if (!account.views.includes(page)) page = account.views[0];
  } else {
    db = freshDemoData();
    page = 'dashboard';
    document.getElementById('content').replaceChildren();
  }
  updateAuth();
  render();
}

async function refresh() {
  applySession(await api('session'));
}

async function command(action, data = {}) {
  if (busy) return false;
  busy = true;
  try {
    applySession(await api('command', {action, data, revision: db.revision}));
    announce(pair('تم حفظ التغيير', 'Change saved'));
    return true;
  } catch (error) {
    const message = error.status === 409 ? pair(error.message, 'The change conflicts with current data. Review the latest state and try again.') :
      error.status === 403 ? pair(error.message, 'This account cannot perform the action.') :
      error.status === 401 ? pair(error.message, 'Sign in to continue.') : pair(error.message || 'تعذر تنفيذ الإجراء', 'Check the entered details and try again.');
    if ([401,409].includes(error.status)) {
      try { await refresh(); } catch { /* Keep the original error visible. */ }
    }
    announce(message, true);
    const inline = document.getElementById('formError');
    if (document.getElementById('dialog').open && inline) inline.textContent = message;
    return false;
  } finally {
    busy = false;
  }
}

document.getElementById('loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  try {
    if (!csrf) await refresh();
    applySession(await api('login', Object.fromEntries(new FormData(form))));
    form.reset();
    document.getElementById('loginError').textContent = '';
    if (matchMedia('(max-width: 900px)').matches) document.getElementById('content').focus();
  } catch (error) {
    document.getElementById('loginError').textContent = error.status === 429 ?
      pair('تجاوزت حد المحاولات. أعد المحاولة لاحقاً.', 'Too many attempts. Try again later.') :
      pair('تعذر تسجيل الدخول. راجع بيانات الحساب.', 'Sign-in failed. Check your account details.');
  } finally {
    submit.disabled = false;
  }
});

async function logout() {
  try {
    applySession(await api('logout', {}));
    closeUserMenu();
    announce('');
    document.getElementById('loginUser').focus();
  } catch {
    announce(pair('تعذر تسجيل الخروج', 'Sign-out failed'), true);
  }
}

const requestChoices = {
  pending: {'قبول':'accepted', 'قبول مشروط':'conditional', 'رفض':'rejected'},
  conditional: {'قبول':'accepted', 'رفض':'rejected'},
  accepted: {'تخصيص سرير':'allocate', 'إغلاق الطلب':'closed'},
  reserved: {'تأكيد وصول المريض':'arrived', 'تغيير السرير المحجوز':'allocate', 'إلغاء الحجز':'cancel'},
  arrived: {'تأكيد خروج المريض':'closed', 'طلب نقل سريري':'manual'}
};

function acceptRequestInline(id) {
  return command('manageRequest', {id, step:'accepted'});
}
function rejectRequest(id) {
  if (confirm(pair('تأكيد رفض الطلب؟', 'Reject this request?'))) return command('manageRequest', {id, step:'rejected'});
}

async function manageRequest(id) {
  const request = db.requests.find(item => item.id === id);
  if (!request || !demoCan('manageRequest')) return;
  const choices = {...requestChoices[request.status]};
  if (!demoCan('allocate')) {
    for (const label of Object.keys(choices)) if (choices[label] === 'allocate') delete choices[label];
  }
  const label = await chooseAction(ui('إدارة الطلب')+' '+id, Object.keys(choices));
  const step = choices[label];
  if (!step) return;
  if (step === 'allocate') return allocate(request);
  if (step === 'manual') return alert(pair('يتطلب نقل المريض موافقة الفريق الطبي وتأكيد النقل الفعلي.', 'Clinical transfer requires approval and confirmation from the care team.'));
  if (step === 'rejected') return rejectRequest(id);
  if (['arrived','cancel','closed'].includes(step) && !confirm(ui(label)+'؟')) return;
  return command('manageRequest', {id, step});
}

async function allocate(request) {
  const beds = db.beds.filter(bed => compatible(bed, request));
  if (!beds.length) return announce(pair('لا يوجد سرير جاهز ومناسب', 'No compatible bed is ready'), true);
  const reserveOverride = db.beds.filter(bedAvailable).length <= db.settings.reserveMin;
  if (reserveOverride && !confirm(pair('هل تؤكد استخدام الاحتياطي؟', 'Use emergency reserve capacity?'))) return;
  const choices = beds.map(b => b.id+' — '+ui(b.dept));
  const selected = await chooseAction(pair('اختر سريراً مناسباً', 'Choose a compatible bed'), choices);
  if (selected && confirm(pair('تأكيد الحجز', 'Confirm reservation')+' '+selected+'؟')) {
    return command('allocate', {id:request.id, bed:beds[choices.indexOf(selected)].id, reserveOverride});
  }
}

async function simulateRedCrescent() {
  const reason = await chooseAction(pair('نوع البلاغ الوارد من الهلال الأحمر','Red Crescent call type'),
    ['حادث مروري','إصابة أو سقوط','حالة قلبية','صعوبة تنفس','فقدان وعي','حالة طبية أخرى']);
  if (!reason) return;
  const details = prompt(pair('تفاصيل إضافية (اختياري)', 'Additional details (optional)')) || '';
  if (await command('simulateRedCrescent', {reason, details})) go('requests');
}

const bedChoices = {
  ready: {'إخراج للصيانة':'maintain','إلغاء الجاهزية للتنظيف':'clean'},
  occupied: {'تأكيد خروج المريض وبدء التنظيف':'discharge'},
  reserved: {'إلغاء الحجز بعد التحقق':'cancel'},
  cleaning: {'إنهاء التنظيف':'finishCleaning','إخراج للصيانة':'maintain'},
  maintenance: {'إنهاء الصيانة (بانتظار التنظيف)':'finishMaintenance'}
};
async function manageBed(id) {
  const bed = db.beds.find(item => item.id === id);
  if (!bed || !demoCan('manageBed')) return;
  const choices = {...bedChoices[bed.status]};
  if (bed.clean) delete choices['إنهاء التنظيف'];
  const label = await chooseAction(ui('إدارة السرير')+' '+id, Object.keys(choices));
  if (label && confirm(ui(label)+'؟')) return command('manageBed', {id, step:choices[label]});
}
function finishCleaning(id) {
  if (confirm(pair('هل اكتمل التنظيف؟', 'Confirm cleaning is complete?'))) return command('finishCleaning',{id});
}
function approveBed(id) {
  if (confirm(pair('هل تعتمد جاهزية السرير؟', 'Approve bed readiness?'))) return command('approveBed',{id});
}
function arrivalFromNursing(id) { return command('nurseArrival',{id}); }
function dischargeFromNursing(id) { return command('nurseDischarge',{id}); }
function cleaningTaskAction(task,id) { return command('cleaningAction',{task,id}); }
function maintenanceTaskAction(task,id) { return command('maintenanceAction',{task,id}); }
function openMaintenanceTicket(id) {
  return command(demoCan('manageBed')?'manageBed':'maintenanceAction',{id,step:'maintain'});
}

async function editEquipment(id) {
  if (!demoCan('editEquipment')) return;
  const item = db.equipment.find(record => record.id === id);
  if (!item) return;
  const status = await chooseAction(ui('حالة الجهاز')+' '+id, ['جاهز','مستخدم','صيانة']);
  if (!status) return;
  const bed = prompt(pair('رقم السرير المرتبط (اتركه فارغاً لجهاز متنقل)', 'Linked bed (leave empty for mobile equipment)'), item.bed || '');
  if (bed !== null && confirm(pair('تأكيد تحديث الجهاز؟', 'Confirm equipment update?'))) return command('editEquipment', {id,status,bed});
}

async function manageTransfer(id) {
  if (!demoCan('manageTransfer')) return;
  const item = db.transfers.find(record => record.id === id);
  const phases = {pending:['sent','closed'],sent:['conditional','accepted','rejected','closed'],
    conditional:['accepted','rejected'],accepted:['reserved','closed'],reserved:['arrived','closed']};
  const steps = phases[item?.status] || [];
  if (!steps.length) return;
  const options = steps.map(step => labels[step]);
  const choice = await chooseAction(ui('تحديث محاكاة')+' '+id,options);
  if (choice) return command('manageTransfer',{id,step:steps[options.indexOf(choice)]});
}

function ackAlert(id) { if (demoCan('ackAlert')) return command('ackAlert',{id}); }
function ackAll() { if (demoCan('ackAll')) return command('ackAll'); }
function approveRecovery(id) {
  if (demoCan('approveRecovery') && confirm(pair('هل تم التحقق من السجل الورقي؟','Confirm that the paper record was reviewed?'))) return command('approveRecovery',{id});
}
function saveSettings() {
  if (!demoCan('saveSettings')) return;
  const data = Object.fromEntries(['hospital','actor','reserveMin','threshold'].map(key =>
    [key,document.getElementById('content').querySelector('[name="'+key+'"]').value]));
  return command('saveSettings',data);
}

async function reset(mode, target) {
  if (!demoCan('resetDemo')) return;
  if (!confirm(pair('استبدال بيانات العرض المشتركة؟', 'Replace shared demo data?'))) return;
  if (mode === 'surgery') exportJson();
  if (await command('resetDemo',{mode,confirmed:true}) && target) go(target);
}

function resetDemo() { return reset('base'); }
function prepareAcademicDemo() { return reset('academic','requests'); }
function prepareUniversityDemo() { return reset('surgery','demoGuide'); }

function importJson() {
  if (!demoCan('importJson')) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file || !confirm(pair('استبدال بيانات العرض المشتركة؟','Replace shared demo data?'))) return;
    try {
      await command('importJson',{backup:JSON.parse(await file.text()),confirmed:true});
    } catch {
      announce(pair('ملف JSON غير صالح','Invalid JSON file'),true);
    }
  };
  input.click();
}

const roles = {
  manager:['مدير الأسرة','Bed manager'],tech:['المسؤول التقني','Technical administrator'],
  coord:['تنسيق المرضى','Patient coordination'],nurse:['التمريض','Nursing'],
  cleaner:['النظافة','Housekeeping'],maintenance:['الصيانة','Maintenance']
};

function roleLabel(role) { return pair(...roles[role]); }
function usersPanel() {
  const active = users.filter(user => user.active).length;
  const label = pair('إدارة المستخدمين','Users');
  const rows = users.map(user => tr([
    '<bdi>'+esc(user.username)+'</bdi>',esc(ui(user.label)),esc(roleLabel(user.role)),
    esc(ui(user.department || '—')),
    '<span class="pill '+(user.active?'ready':'maintenance')+'">'+(user.active?pair('نشط','Active'):pair('معطّل','Disabled'))+'</span>',
    '<button class="secondary" data-user="'+attr(user.username)+'">'+pair('تعديل','Edit')+'</button>'
  ]));
  return '<h1 class="page-heading">'+label+'</h1>'+panel(
    pair('حسابات الفريق','Team accounts'),
    '<div class="toolbar users-toolbar"><button class="primary" id="addUser">'+pair('إضافة مستخدم','Add user')+
    '</button><label>'+pair('بحث عن حساب','Search accounts')+' <input id="userSearch" type="search"></label>'+
    '<span role="status" id="userCount">'+active+' / '+users.length+' '+pair('نشط','active')+'</span></div>'+
    table([pair('اسم المستخدم','Username'),pair('الاسم','Name'),pair('الدور','Role'),pair('القسم','Department'),
      pair('الحالة','Status'),pair('إجراء','Action')],rows));
}

function bindUsers() {
  document.getElementById('addUser').onclick = () => editUser();
  document.querySelectorAll('[data-user]').forEach(button => {
    button.onclick = () => editUser(users.find(user => user.username === button.dataset.user));
  });
  document.getElementById('userSearch').oninput = event => {
    const query = event.target.value.trim().toLowerCase();
    document.querySelectorAll('#content tbody tr').forEach(row => row.hidden = !row.textContent.toLowerCase().includes(query));
  };
}

function editUser(user) {
  const roleOptions = Object.keys(roles).map(role => [role,roleLabel(role)]);
  const deptOptions = [['','—'],...departments().map(dept => [dept,ui(dept)])];
  showForm(user?pair('تعديل حساب','Edit account'):pair('إضافة مستخدم','Add user'),
    field(pair('اسم المستخدم','Username'),'username')+field(pair('الاسم المعروض','Display name'),'label')+
    field(pair('الدور','Role'),'role','select',roleOptions)+field(pair('قسم التمريض','Nursing department'),'department','select',deptOptions,false)+
    field(pair('الحالة','Status'),'active','select',[['1',pair('نشط','Active')],['0',pair('معطّل','Disabled')]])+
    field(user?pair('كلمة مرور جديدة (اختياري)','New password (optional)'):pair('كلمة المرور','Password'),'password','password',[],!user),
    data => command('users',{...data,active:data.active==='1'}));
  const form = document.getElementById('entryForm');
  form.elements.password.minLength = 12;
  form.elements.password.maxLength = 128;
  form.elements.password.autocomplete = 'new-password';
  if (user) {
    for (const name of ['username','label','role','department']) form.elements[name].value = user[name];
    form.elements.username.readOnly = true;
    form.elements.active.value = String(user.active);
  }
  const syncDepartment = () => {
    const nursing = form.elements.role.value === 'nurse';
    form.elements.department.closest('label').hidden = !nursing;
    form.elements.department.required = nursing;
  };
  form.elements.role.addEventListener('change',syncDepartment);
  syncDepartment();
}

// Existing HTML controls describe a command and one optional literal parameter.
const controls = {
  toggleLanguage,toggleTheme,toggleSidebar,toggleUserMenu,toggleAlertPage,go,logout,render,showScenarioTests,
  drawBeds,filterRequestCards,filterAuditRows,addBed,addRequest,simulateRedCrescent,manageRequest,finishCleaning,
  approveBed,addEquipment,editEquipment,addTransfer,manageTransfer,addRecovery,approveRecovery,openMaintenanceTicket,
  exportBeds,exportAudit,exportJson,importJson,prepareAcademicDemo,prepareUniversityDemo,resetDemo,saveSettings
};
const special = {
  "document.getElementById('dialog').close()": () => document.getElementById('dialog').close(),
  "go('settings');closeUserMenu()": () => {go('settings');closeUserMenu();},
  'logout();closeUserMenu()': logout,
  'window.print()': () => window.print()
};
for (const name of ['click','input','change']) {
  document.addEventListener(name, event => {
    const target = event.target.closest?.('[data-'+name+']');
    if (!target) return;
    const call = target.dataset[name];
    if (Object.hasOwn(special, call)) return special[call]();
    const match = /^([A-Za-z]+)\((?:'([\p{L}\p{N}_.-]+)'|(this\.value))?\)$/u.exec(call);
    if (match && Object.hasOwn(controls,match[1])) controls[match[1]](match[3]?target.value:match[2]);
  });
}

applyLanguage();
applyTheme();
applySidebar();
refresh().catch(() => announce(pair('تعذر الاتصال بالخادم','Could not reach the server'),true));
setInterval(updateHero,30000);
