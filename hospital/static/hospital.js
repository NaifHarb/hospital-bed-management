
'use strict';
const defaults={hospital:'مستشفى توضيحي',actor:'مسؤول إدارة الأسرة (توضيحي)',reserveMin:1,threshold:80};
const initial={settings:{...defaults},beds:[
{id:'ICU-012',dept:'العناية المركزة',type:'عناية مركزة',status:'ready',clean:true,equipment:true},
{id:'ICU-013',dept:'العناية المركزة',type:'عناية مركزة',status:'occupied',clean:false,equipment:true},
{id:'ICU-014',dept:'العناية المركزة',type:'عناية مركزة',status:'maintenance',clean:false,equipment:false},
{id:'MED-101',dept:'التنويم',type:'تنويم',status:'ready',clean:true,equipment:true},
{id:'MED-102',dept:'التنويم',type:'تنويم',status:'occupied',clean:false,equipment:true},
{id:'MED-103',dept:'التنويم',type:'تنويم',status:'reserved',clean:true,equipment:true},
{id:'ER-021',dept:'الطوارئ',type:'ملاحظة',status:'cleaning',clean:false,equipment:true},
{id:'ER-022',dept:'الطوارئ',type:'ملاحظة',status:'ready',clean:true,equipment:true},
{id:'PED-031',dept:'الأطفال',type:'أطفال',status:'occupied',clean:false,equipment:true},
{id:'PED-032',dept:'الأطفال',type:'أطفال',status:'ready',clean:true,equipment:true}
],requests:[
{id:'REQ-1001',patient:'مريض توضيحي ١',identity:'1000000001',source:'الطوارئ',care:'تنويم',priority:'عادي',status:'pending',bed:'',notes:''},
{id:'REQ-1002',patient:'مريض توضيحي ٢',identity:'1000000002',source:'قسم التنويم',care:'تنويم',priority:'عادي',status:'reserved',bed:'MED-103',notes:''}
],equipment:[
{id:'EQ-001',name:'جهاز مراقبة العلامات الحيوية',dept:'العناية المركزة',bed:'ICU-012',status:'ready'},
{id:'EQ-002',name:'مضخة محاليل',dept:'التنويم',bed:'',status:'ready'},
{id:'EQ-003',name:'جهاز تنفس',dept:'العناية المركزة',bed:'ICU-014',status:'maintenance'}
],transfers:[],alerts:[],logs:[],recovery:[],version:2};
function addDemoPatients(target){const examples=[
 ['نورة العتيبي','الطوارئ','ملاحظة','عاجل','pending','','حادث منزلي','','قسم الطوارئ'],
 ['سعود الشمري','مستشفى آخر','تنويم','عادي','pending','','متابعة بعد إجراء طبي','مستشفى الملك خالد بحائل','قسم التنويم'],
 ['ريم العنزي','الهلال الأحمر السعودي','ملاحظة','عاجل','pending','','حادث مروري','','قسم الطوارئ'],
 ['خالد المطيري','مستشفى آخر','عناية مركزة','حرج','pending','','حالة قلبية','مستشفى بقعاء العام','العناية المركزة'],
 ['هند الرشيدي','الطوارئ','أطفال','عادي','accepted','','ارتفاع درجة الحرارة','','قسم الأطفال'],
 ['فهد الغامدي','الهلال الأحمر السعودي','ملاحظة','عاجل','pending','','إصابة نتيجة سقوط','','قسم الطوارئ'],
 ['عبير الحربي','قسم داخلي','تنويم','عادي','pending','','متابعة سريرية','','قسم التنويم'],
 ['تركي العنزي','مستشفى آخر','عزل','عاجل','pending','','تحويل للتقييم','مستشفى الشنان العام','قسم العزل'],
 ['منال الشمري','الطوارئ','ملاحظة','عادي','pending','','دوخة وإرهاق','','قسم الطوارئ'],
 ['ناصر الرشيدي','الهلال الأحمر السعودي','عناية مركزة','حرج','pending','','صعوبة تنفس','','العناية المركزة'],
 ['لطيفة المطيري','مستشفى آخر','أطفال','عادي','pending','','متابعة تخصصية','مستشفى حائل للولادة والأطفال','عيادة الأطفال'],
 ['راشد العتيبي','قسم داخلي','تنويم','عادي','pending','','متابعة حالة','','قسم التنويم']
 ];const existing=new Set(target.requests.map(r=>r.identity));examples.forEach((x,i)=>{const identity='1999'+String(100000+i).padStart(6,'0');if(!existing.has(identity))target.requests.push({id:'DEMO-'+String(i+1).padStart(3,'0'),patient:x[0],identity,source:x[1],care:x[2],priority:x[3],status:x[4],bed:x[5],caseReason:x[6],fromHospital:x[7],destinationClinic:x[8],receivedAt:new Date().toISOString()})});target.samplePatientsV3=true;return target}
function seedOccupiedExamples(target){const demo=[['ICU-013','مريض عناية توضيحي','1000000103','عناية مركزة'],['MED-102','مريض تنويم توضيحي','1000000102','تنويم'],['PED-031','مريض أطفال توضيحي','1000000131','أطفال']];for(const [bed,patient,identity,care] of demo){if(target.beds.find(b=>b.id===bed)?.status==='occupied'&&!target.requests.some(r=>r.bed===bed&&r.status==='arrived'))target.requests.push({id:'SEED-'+bed,patient,identity,source:'قسم داخلي',care,priority:'عادي',status:'arrived',bed,receivedAt:new Date().toISOString()})}return target}
function repairOccupiedDemoLinks(target){
 const known=[['ICU-013','مريض عناية توضيحي','1000000103','عناية مركزة'],['MED-102','مريض تنويم توضيحي','1000000102','تنويم'],['PED-031','مريض أطفال توضيحي','1000000131','أطفال']];
 for(const [bed,patient,identity,care] of known){
  if(target.beds.some(b=>b.id===bed&&b.status==='occupied')&&!target.requests.some(r=>r.bed===bed&&r.status==='arrived')&&!target.requests.some(r=>r.identity===identity&&!['closed','rejected'].includes(r.status))){
   target.requests.push({id:'SEED-'+bed,patient,identity,source:'قسم داخلي',care,priority:'عادي',status:'arrived',bed,receivedAt:new Date().toISOString(),timeline:[]});
  }
 }
 return target;
}
function expandHospitalDemo(target){
 if(!target.sampleDepartmentsV4){
  const newBeds=[
   ['SUR-201','الجراحة','تنويم','ready'],['SUR-202','الجراحة','تنويم','ready'],['SUR-203','الجراحة','تنويم','occupied'],['SUR-204','الجراحة','تنويم','cleaning'],['SUR-205','الجراحة','تنويم','ready'],['SUR-206','الجراحة','تنويم','maintenance'],
   ['ISO-301','العزل','عزل','ready'],['ISO-302','العزل','عزل','ready'],['ISO-303','العزل','عزل','occupied'],['ISO-304','العزل','عزل','cleaning'],['ISO-305','العزل','عزل','ready'],['ISO-306','العزل','عزل','ready']
  ];
  newBeds.forEach(([id,dept,type,status])=>{if(!target.beds.some(b=>b.id===id))target.beds.push({id,dept,type,status,clean:status==='ready',equipment:status!=='maintenance'})});
  const occupied=[['SUR-203','مريض جراحة توضيحي','1888000203','تنويم'],['ISO-303','مريض عزل توضيحي','1888000303','عزل']];
  occupied.forEach(([bed,patient,identity,care])=>{if(target.beds.some(b=>b.id===bed&&b.status==='occupied')&&!target.requests.some(r=>r.bed===bed&&r.status==='arrived'))target.requests.push({id:'SEED-'+bed,patient,identity,source:'قسم داخلي',care,priority:'عادي',status:'arrived',bed,receivedAt:new Date().toISOString(),timeline:[]})});
  target.sampleDepartmentsV4=true;
 }
 if(!target.samplePatientsV4){
  const names=['سارة الشمري','عبدالله العنزي','أمل الحربي','محمد الرشيدي','جواهر المطيري','ماجد العتيبي','شهد الغامدي','يوسف الشمري','خلود العنزي','سلطان الحربي','أروى الرشيدي','عبدالعزيز المطيري','لينا العتيبي','فيصل الشمري','بشاير العنزي','طلال الحربي','غادة المطيري','مشعل الرشيدي','دانة العتيبي','وليد الشمري','هيا العنزي','بدر الحربي','رزان المطيري','نواف الغامدي','ابتسام الرشيدي','زياد العتيبي','مها الشمري','سلمان العنزي','أثير الحربي','إبراهيم المطيري','أسماء الغامدي','راكان الرشيدي','وفاء الشمري','حمد العنزي','مريم الحربي','فارس العتيبي'];
  const cares=['تنويم','عزل','ملاحظة','أطفال','عناية مركزة','تنويم'];
  const reasons=['متابعة ما بعد الجراحة','تقييم الحالة','مراقبة العلامات الحيوية','متابعة أطفال','ملاحظة سريرية','استكمال خطة العلاج'];
  const sources=['الطوارئ','قسم داخلي','مستشفى آخر','الهلال الأحمر السعودي'];
  names.forEach((patient,i)=>{const identity='1777'+String(i+100000).slice(-6),rid='DEMO4-'+String(i+1).padStart(3,'0');if(target.requests.some(r=>r.id===rid||r.identity===identity))return;const source=sources[i%4],care=cares[i%cares.length],priority=i%9===0?'حرج':i%3===0?'عاجل':'عادي';target.requests.push({id:rid,patient,identity,source,care,priority,status:i%7===0?'accepted':'pending',bed:'',caseReason:reasons[i%reasons.length],fromHospital:source==='مستشفى آخر'?'مستشفى محوّل افتراضي':'',destinationClinic:care==='عزل'?'قسم العزل':care==='تنويم'?'قسم الجراحة':care==='أطفال'?'قسم الأطفال':care==='عناية مركزة'?'العناية المركزة':'الطوارئ',receivedAt:new Date(Date.now()-(i+1)*37*60000).toISOString(),timeline:[]})});
  target.samplePatientsV4=true;
 }
 return target;
}
function ensureFortyDemoBeds(target){
 // Non-destructive, repeatable seed expansion: existing user beds and requests remain intact.
 const groups=[
  ['ICU','العناية المركزة','عناية مركزة',15],
  ['MED','التنويم','تنويم',110],
  ['ER','الطوارئ','ملاحظة',30],
  ['PED','الأطفال','أطفال',40],
  ['SUR','الجراحة','تنويم',210],
  ['ISO','العزل','عزل',310]
 ];
 for(let i=0;target.beds.length<40&&i<500;i++){
  const [prefix,dept,type,start]=groups[i%groups.length];
  const id=prefix+'-'+String(start+Math.floor(i/groups.length)).padStart(3,'0');
  if(target.beds.some(b=>b.id===id))continue;
  // Keep seeded additional beds ready; request lifecycle tests can move them to other states.
  const status='ready';
  target.beds.push({id,dept,type,status,clean:true,equipment:true});
 }
 target.sampleBeds40V1=true;
 return target;
}
function ensureDemoEquipment(target){
 if(target.sampleEquipmentV1)return target;
 const groups=[
 ['العناية المركزة',['جهاز تنفس صناعي','جهاز مراقبة العلامات الحيوية','مضخة حقن','مضخة محاليل','جهاز شفط طبي']],
 ['الطوارئ',['جهاز تخطيط القلب','جهاز صدمات كهربائية','جهاز مراقبة العلامات الحيوية','جهاز قياس الأكسجين','جهاز شفط متنقل']],
 ['التنويم',['مضخة محاليل','جهاز قياس ضغط الدم','جهاز قياس الأكسجين','جهاز أكسجين متنقل','كرسي متحرك']],
 ['الأطفال',['جهاز مراقبة أطفال','مضخة حقن للأطفال','جهاز استنشاق','جهاز قياس الأكسجين للأطفال','مضخة محاليل']],
 ['الجراحة',['جهاز مراقبة العلامات الحيوية','مضخة محاليل','جهاز شفط طبي','جهاز تدفئة المرضى','جهاز تخطيط القلب']],
 ['العزل',['جهاز تنفس صناعي','جهاز مراقبة العلامات الحيوية','جهاز أكسجين متنقل','مضخة محاليل','جهاز شفط طبي']]
 ];
 if(!Array.isArray(target.equipment))target.equipment=[];
 const usedBeds=new Set(target.equipment.map(e=>e.bed).filter(Boolean));
 groups.forEach(([dept,names],g)=>names.forEach((name,i)=>{
  const id='EQ-'+String(101+g*5+i);
  if(target.equipment.some(e=>e.id===id))return;
  const status=i===4?'maintenance':i===2?'used':'ready';
  const bed=i<2?target.beds.find(b=>b.dept===dept&&b.status==='ready'&&b.equipment&&!usedBeds.has(b.id)):null;
  if(bed)usedBeds.add(bed.id);
  target.equipment.push({id,name,dept,bed:bed?.id||'',status});
 }));
 target.sampleEquipmentV1=true;
 return target;
}
function freshDemoData(){return ensureDemoEquipment(ensureFortyDemoBeds(repairOccupiedDemoLinks(expandHospitalDemo(seedOccupiedExamples(addDemoPatients(structuredClone(initial)))))))}

let db=freshDemoData();
let page="dashboard", nursingDeptFilter="", dashboardBedFilter="", requestSearchValue="", requestStatusValue="";
const LANGUAGE_KEY = 'hospital-bed-language';
let language = localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'ar';
const english = {
  "إشغال الأسرة التشغيلية": "Operational bed occupancy",
  "لا توجد طلبات تطابق الفلاتر الحالية": "No requests match the current filters.",
  "جديد": "New",
  "الرعاية:": "Care:",
  "الأولوية:": "Priority:",
  "السرير:": "Bed:",
  "المريض:": "Patient:",
  "الوصول المتوقع:": "Expected arrival:",
  "رقم التحويل:": "Transfer ID:",
  "المستشفى المُحوِّل:": "Referring hospital:",
  "العيادة / القسم:": "Clinic or department:",
  "سبب الحالة:": "Reason for admission:",
  "سجل الطلب": "Request timeline",
  "إدارة الطلب": "Manage request",
  "طلب استقبال مريض": "Patient admission request",
  "اسم المريض": "Patient name",
  "رقم الهوية (10 أرقام)": "ID number (10 digits)",
  "لا يوجد مريض مرتبط": "No linked patient",
  "تسجيل خروج المريض": "Discharge patient",
  "تأكيد وصول المريض": "Confirm arrival",
  "بدء المهمة": "Start task",
  "إنهاء المهمة": "Complete task",
  "إنهاء التنظيف": "Complete cleaning",
  "فحص الجاهزية": "Review readiness",
  "السرير": "Bed",
  "المعرف": "ID",
  "الجهاز": "Device",
  "السرير المرتبط": "Linked bed",
  "متنقل / غير مرتبط": "Mobile or unassigned",
  "تحديث / نقل": "Update or move",
  "رقم التحويل": "Transfer ID",
  "الجهة المستقبلة": "Receiving facility",
  "تم الاطلاع": "Acknowledged",
  "لم يُطّلع عليه": "Unread",
  "قيد التنظيف": "Cleaning",
  "غير جاهزة": "Unavailable",
  "طلبات مفتوحة": "Open requests",
  "طلبات توضيحية": "Demo requests",
  "حالات الأسرة حسب القسم": "Bed status by department",
  "توزيع الأسرة": "Bed distribution",
  "عمليات حجز مسجلة": "Recorded reservations",
  "عمليات خروج مسجلة": "Recorded discharges",
  "طلبات عاجلة مفتوحة": "Open urgent requests",
  "تنبيهات غير مقروءة": "Unread alerts",
  "تصدير التقرير": "Export report",
  "طباعة / حفظ": "Print or save",
  "تصدير بيانات الأسرة": "Export bed data",
  "تصدير سجل التدقيق": "Export audit log",
  "الوقت الفعلي": "Event time",
  "نوع العملية": "Event type",
  "الوصف": "Description",
  "اعتماد المطابقة": "Approve reconciliation",
  "المستشفيات الأخرى": "Other hospitals",
  "التجمع الصحي": "Health cluster",
  "الهلال الأحمر": "Red Crescent",
  "واجهات API": "APIs",
  "صلاحيات المستخدمين": "User permissions",
  "النسخ الاحتياطي": "Backups",
  "غير متصل": "Disconnected",
  "اسم المستشفى": "Hospital name",
  "الدور المعروض (توضيحي)": "Display role (demo)",
  "الحد الأدنى المقترح للأسرة الجاهزة": "Minimum suggested ready beds",
  "عتبة الضغط التشغيلي (%)": "Operating pressure threshold (%)",
  "الدور التوضيحي": "Demo role",
  "إعادة الفحص": "Run checks again",
  "اختبار دورة المريض والسرير": "Test patient and bed workflow",
  "إعادة بيانات العرض": "Reset demo data",
  "لم تُكتشف تعارضات في الفحوص المحددة": "The checks found no conflicts",
  "وضع المناقشة الجامعية — رحلة الجراحة": "University demonstration · Surgical patient journey",
  "أطفال": "Pediatrics",
  "عزل": "Isolation",
  "إخراج للصيانة": "Take out of service for maintenance",
  "إلغاء الجاهزية للتنظيف": "Mark for cleaning",
  "تأكيد خروج المريض وبدء التنظيف": "Confirm discharge and start cleaning",
  "إلغاء الحجز بعد التحقق": "Cancel verified reservation",
  "إنهاء الصيانة (بانتظار التنظيف)": "Complete maintenance and queue cleaning",
  "هل تؤكد الخروج الفعلي للمريض وبدء تنظيف السرير؟": "Confirm the patient has left and start bed cleaning?",
  "هل تأكدت من عدم وصول المريض وعدم وجود نقل جارٍ؟": "Confirm the patient has not arrived and no transfer is in progress?",
  "هل اكتملت أعمال التنظيف فعلياً في هذه المحاكاة؟": "Confirm cleaning is complete in this demo?",
  "هل تعتمد جاهزية السرير التشغيلية بعد التحقق؟": "Approve this bed as operationally ready?",
  'مستشفى حايل العام':'Hail General Hospital',
  'نظام إدارة الأسرة والطاقة الاستيعابية':'Bed & Capacity Management',
  'تسجيل الدخول':'Sign in',
  'الإدارة / الجهة':'Team or department',
  'اختر الإدارة أو القسم':'Select a team or department',
  'الإدارة الرئيسية':'Hospital administration',
  'الدعم الفني':'Technical support',
  'التمريض':'Nursing',
  'تنسيق المرضى':'Patient coordination',
  'النظافة':'Cleaning',
  'الصيانة':'Maintenance',
  'المستخدم / محطة التمريض':'Account or nursing station',
  'اختر الإدارة أولاً':'Select a team first',
  'اختر المستخدم أو محطة التمريض':'Select an account or nursing station',
  'كلمة المرور':'Password',
  'دخول إلى النظام':'Sign in',
  'اسم المستخدم أو كلمة المرور غير صحيحة':'Incorrect account or password',
  'حساب العرض:':'Demo account:',
  'الإدارة الرئيسية ← مدير الأسرة':'Administration → Bed manager',
  '· كلمة المرور':'· Password',
  'تنبيه أمني: تسجيل الدخول للعرض المحلي فقط، ولا يحمي البيانات فعلياً. لا تستخدم بيانات مرضى حقيقية.':'Local demonstration only. Use synthetic patient data.',
  'مدير الأسرة':'Bed manager',
  'المسؤول التقني':'Technical administrator',
  'قسم النظافة':'Housekeeping',
  'قسم الصيانة':'Maintenance team',
  'المدير':'Manager',
  'وضع العرض المحلي':'Local demo',
  'تسجيل الخروج':'Sign out',
  'رمز وزارة الصحة':'Ministry of Health emblem',
  'رمز وزارة الصحة السعودية':'Saudi Ministry of Health emblem',
  'القائمة الجانبية':'Sidebar',
  'القائمة الرئيسية':'Main navigation',
  'طي أو توسيع القائمة':'Toggle sidebar',
  'فتح القائمة':'Open navigation',
  'تجاوز القائمة إلى المحتوى':'Skip to content',
  'فتح الإشعارات':'Open alerts',
  'تفعيل الوضع النهاري':'Switch to light theme',
  'تفعيل الوضع الليلي':'Switch to dark theme',
  'محطات التمريض':'Nursing stations',
  'مهام النظافة':'Cleaning tasks',
  'بلاغات الصيانة':'Maintenance tickets',
  'مركز العمليات':'Operations center',
  'سيناريو العرض':'University demo',
  'لوحة التحكم':'Capacity dashboard',
  'الأسرة':'Beds',
  'طلبات المرضى':'Patient requests',
  'التنظيف والصيانة':'Cleaning and maintenance',
  'المعدات':'Equipment',
  'التحويلات':'Transfers',
  'الإشعارات':'Alerts',
  'التقارير':'Reports',
  'التعافي':'Recovery',
  'التكاملات':'Integrations',
  'الإعدادات':'Settings',
  'الحساب:':'Account:',
  'غير مسجل':'Signed out',
  'الصلاحيات مرتبطة بحساب الدخول':'Actions depend on the signed-in account',
  'إجمالي الأسرة':'Total beds',
  'جميع أنواع الرعاية':'All care types',
  'جاهزة':'Ready',
  'جاهزة تشغيلياً':'Operationally ready',
  'مشغولة':'Occupied',
  'محجوزة':'Reserved',
  'الحجز لا يعني الإشغال':'Reservations awaiting arrival',
  'الأقسام والطاقة الاستيعابية':'Department capacity',
  'مراقبة الضغط التشغيلي':'Operating pressure',
  'ضمن العتبة التوضيحية':'Within demo threshold',
  'ضغط مرتفع':'High pressure',
  'أحدث النشاطات':'Recent activity',
  'لا توجد عمليات مسجلة بعد':'No activity yet',
  'جميع الأسرة':'All beds',
  'الأسرة الجاهزة':'Ready beds',
  'الأسرة المشغولة':'Occupied beds',
  'الأسرة المحجوزة':'Reserved beds',
  'إظهار بقية اللوحة':'Clear dashboard filter',
  'عرض في إدارة الأسرة':'View in bed management',
  'لا توجد أسرة ضمن هذه الحالة حالياً':'No beds in this status',
  'إدارة الأسرة':'Bed management',
  'تُفصل حالة الإشغال عن جاهزية التنظيف والمعدات. لا يجوز تحويل السرير المشغول مباشرة إلى جاهز.':'Cleaning and equipment readiness are tracked separately. An occupied bed requires discharge before it can become ready.',
  'بحث برقم السرير':'Search by bed ID',
  'الحالة':'Status',
  'كل الحالات':'All statuses',
  'جميع الحالات':'All statuses',
  'القسم':'Department',
  'جميع الأقسام':'All departments',
  '+ إضافة سرير':'+ Add bed',
  'إضافة سرير':'Add bed',
  'رقم السرير':'Bed ID',
  'نوع الرعاية':'Care type',
  'الأسرة المعروضة':'Beds shown',
  'لا توجد أسرة تطابق الفلاتر الحالية':'No beds match the current filters.',
  'إعادة ضبط الفلاتر':'Clear filters',
  'إدارة السرير':'Manage bed',
  'التفاصيل':'Details',
  'تفاصيل السرير':'Bed details',
  'النظافة مكتملة':'Cleaning complete',
  'النظافة غير مكتملة':'Cleaning incomplete',
  'المعدات متوفرة':'Equipment ready',
  'المعدات ناقصة':'Equipment missing',
  'مكتمل':'Complete',
  'غير مكتمل':'Incomplete',
  'متوفرة':'Available',
  'ناقصة':'Missing',
  'جاهز':'Ready',
  'مشغول':'Occupied',
  'محجوز':'Reserved',
  'بانتظار التنظيف':'Cleaning',
  'خارج الخدمة':'Maintenance',
  'قيد التقييم':'Under review',
  'مقبول':'Accepted',
  'قبول مشروط':'Conditional',
  'مرفوض':'Rejected',
  'وصل':'Arrived',
  'مغلق':'Closed',
  'مرسل':'Sent',
  'معتمد':'Approved',
  'تمت المعالجة':'Resolved',
  'العناية المركزة':'Intensive care',
  'عناية مركزة':'Intensive care',
  'الجراحة':'Surgery',
  'الأطفال':'Pediatrics',
  'الباطنية':'Internal medicine',
  'الطوارئ':'Emergency',
  'النساء والولادة':'Obstetrics and gynecology',
  'العزل':'Isolation',
  'تنويم':'Inpatient care',
  'التنويم':'Inpatient ward',
  'ملاحظة':'Observation',
  'حفظ':'Save',
  'إلغاء':'Cancel',
  'إغلاق':'Close',
  'لا توجد سجلات للعرض':'No records to display',
  'بحث عن مريض أو طلب أو مستشفى':'Search by patient, request, or hospital',
  'حالة الطلب':'Request status',
  'طلبات استقبال المرضى':'Patient admissions',
  'مصدر الطلب':'Request source',
  'قسم داخلي':'Internal department',
  'مستشفى آخر':'Another hospital',
  'الهلال الأحمر السعودي':'Saudi Red Crescent',
  'اسم المستشفى المُحوِّل':'Referring hospital name',
  'العيادة أو القسم المحوّل إليه':'Receiving clinic or department',
  'سبب الحالة أو البلاغ':'Reason for admission or referral',
  'وقت الوصول المتوقع':'Expected arrival time',
  'عادي':'Routine',
  'عاجل':'Urgent',
  'حرج':'Critical',
  'تجهيزات':'Equipment',
  'بانتظار الاستلام':'Awaiting pickup',
  'مكتملة':'Complete',
  'لا توجد مهام حالياً':'No active tasks',
  'تهيئة سيناريو العرض مع نسخة احتياطية':'Prepare demo scenario and back up data',
  'تهيئة السيناريو متاحة لمدير الأسرة فقط.':'Only the bed manager can prepare the demo scenario.',
  'تظهر الإشعارات داخل النظام وفق صلاحيات الحساب.':'Alerts stay in this browser.',
  'اختر حساب التمريض الخاص بالقسم لتسجيل الوصول أو الخروج. تُرسل مهمة تنظيف تلقائياً عند خروج المريض.':'Sign in to the department nursing station to confirm arrival or discharge. Discharge creates a cleaning task.',
  'تبدأ المهمة عند خروج المريض، ثم تُرفع لاعتماد جاهزية السرير بعد إنجاز التنظيف.':'Tasks start after discharge. Operational readiness is reviewed after cleaning.',
  'بعد إتمام الصيانة، يُرسل السرير تلقائياً إلى قسم النظافة.':'Completing maintenance queues the bed for cleaning.',
  'اكتمال التنظيف لا يعني جاهزية السرير تلقائياً؛ تُراجع التجهيزات وحالة الإشغال قبل اعتماده.':'Confirm equipment and occupancy before approving a cleaned bed for use.',

  '+ طلب استقبال':'+ Admission request',
  'طلب وارد من الهلال الأحمر':'Incoming Red Crescent request',
  'قبول الطلب':'Accept request',
  'محطات التمريض — إدارة حركة المرضى':'Nursing stations · Patient movements',
  'قسم النظافة — مهام الأسرة':'Housekeeping · Bed tasks',
  'قسم الصيانة — بلاغات الأسرة':'Maintenance · Bed tickets',
  'مركز العمليات — سجل جميع الأقسام':'Operations center · All departments',
  'التنظيف والصيانة واعتماد الجاهزية':'Cleaning, maintenance and readiness',
  'إدارة المعدات الطبية':'Medical equipment management',
  'التحويلات بين المستشفيات — محاكاة':'Interhospital transfers · Demo',
  'الإشعارات داخل النظام':'System alerts',
  'توزيع الحالات':'Bed status distribution',
  'استمرارية التشغيل والتعافي — إجراءات توضيحية':'Operational continuity and recovery · Demo',
  'الربط الخارجي — عرض توضيحي فقط':'External integrations · Demo',
  'إعدادات المستشفى التوضيحي':'Hospital demo settings',
  'إدارة البيانات التوضيحية':'Demo data management',
  'سجل التدقيق التوضيحي':'Demo audit log',
  'فحص اتساق البيانات':'Data consistency check',
  'المهام:':'Tasks:',
  'قيد الانتظار:':'Waiting:',
  'قيد التنفيذ:':'In progress:',
  'طلب جديد':'New request',
  'خروج وتنظيف':'Discharge and cleaning',
  'إجراء':'Action',
  'الإجراءات':'Actions',
  'التاريخ':'Date',
  'الأولوية':'Priority',
  'الرسالة':'Message',
  'الوقت':'Time',
  'العملية':'Activity',
  'حالة المراجعة':'Review status',
  'تصدير CSV':'Export CSV',
  'تصدير سجل التدقيق CSV':'Export audit CSV',
  'حفظ الإعدادات':'Save settings',
  'تصدير نسخة JSON':'Export JSON',
  'استيراد نسخة JSON':'Import JSON',
  'إعادة ضبط التجربة':'Reset demo',
  'إقرار جميع الإشعارات':'Acknowledge all alerts',
  'إقرار':'Acknowledge'
};
Object.assign(english, {
  'تصفية حسب القسم':'Filter by department',
  'لا توجد أسرة في هذا القسم':'No beds in this department',
  'المريض:':'Patient:',
  'الطلب':'Request',
  'قبول وإشغال سرير':'Accept and occupy bed',
  'رفض الطلب':'Reject request',
  'اسم المستخدم':'Username',
  'تظهر الإشعارات داخل النظام وفق صلاحيات الحساب.':'Alerts are visible according to the account permissions.',
  'تُحفظ إعدادات المستشفى على الخادم. تُدار صلاحيات الحسابات من صفحة المستخدمين.':'Hospital settings are stored on the server. Manage account permissions under Users.',
  'تُحفظ البيانات في SQLite. صدّر نسخة JSON قبل استبدال بيانات العرض.':'Records are stored in SQLite. Export a JSON backup before replacing demo data.',
  'اختبار تلقائي لقواعد البيانات الحالية: أرقام الأسرة، الحجز المزدوج، وتوافق حالة الطلب مع السرير.':'Checks bed identifiers, double booking, and agreement between request and bed status.',
  'تهيئة بيانات العرض':'Reset demo data',
  'تغيير الإعدادات':'Update settings',
  'استيراد بيانات العرض':'Import demo data',
  'إنشاء حساب مستخدم':'Create user account',
  'تحديث حساب مستخدم':'Update user account',
  'تأكيد رفض الطلب التوضيحي؟':'Reject this demo request?',
  'لا يوجد سرير جاهز ومناسب لهذا الطلب الإسعافي. بقي الطلب قيد الانتظار دون تغيير الإشغال.':
    'No suitable ready bed is available. The request remains open and occupancy is unchanged.'
});

function ui(value) {
  if (language !== 'en' || typeof value !== 'string') return value;
  if (Object.hasOwn(english, value)) return english[value];
  if (value.startsWith('تمريض ')) return 'Nursing · '+ui(value.slice(6));
  return value;
}

const originalText = new WeakMap();
function translateInterface(root, reversible = false) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (reversible && node.parentElement.closest('#content')) continue;
    if (node.parentElement.closest('#hospitalTitle,#liveDate,#liveTime,.language-toggle,#loginUser,#loginError')) continue;
    const source = originalText.get(node) ?? node.data;
    const translated = ui(source.trim());
    if (reversible && translated !== source.trim()) originalText.set(node, source);
    node.data = source.replace(source.trim(), () => translated);
  }
  for (const element of root.querySelectorAll('[title],[aria-label],[placeholder],[alt]')) {
    for (const name of ['title','aria-label','placeholder','alt']) {
      const value = element.getAttribute(name);
      if (value === null) continue;
      const originals = originalText.get(element) ?? {};
      const source = originals[name] ?? value;
      const translated = ui(source);
      if (reversible && translated !== source) {
        originals[name] = source;
        originalText.set(element, originals);
      }
      element.setAttribute(name, translated);
    }
  }
}
function applyLanguage() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = ui('نظام إدارة الأسرة والطاقة الاستيعابية');
  for (const button of document.querySelectorAll('.language-toggle')) {
    button.textContent = language === 'ar' ? 'English' : 'العربية';
    button.lang = language === 'ar' ? 'en' : 'ar';
  }
  for (const selector of ['#loginScreen','.skip-link','header','#workspace','.action-dialog','#dialog']) {
    for (const element of document.querySelectorAll(selector)) translateInterface(element, true);
  }
}
function toggleLanguage() {
  language = language === 'ar' ? 'en' : 'ar';
  localStorage.setItem(LANGUAGE_KEY, language);
  const loginError = document.getElementById('loginError');
  const hadError = !!loginError.textContent;
  const filters = ['bedSearch','filterState','filterDept'].map(id => document.getElementById(id)?.value ?? '');
  applyLanguage();
  applyTheme();
  if (hadError) loginError.textContent = ui('اسم المستخدم أو كلمة المرور غير صحيحة');
  render();
  if (page === 'beds') {
    ['bedSearch','filterState','filterDept'].forEach((id,i) => { document.getElementById(id).value = filters[i]; });
    drawBeds();
  }
}

const THEME_KEY='hospital-bed-theme';
const SIDEBAR_KEY='hospital-bed-sidebar-collapsed';
let currentTheme=localStorage.getItem(THEME_KEY)==='dark'?'dark':'light';
let sidebarCollapsed=localStorage.getItem(SIDEBAR_KEY)==='true';
function applyTheme(){document.documentElement.dataset.theme=currentTheme;const b=document.getElementById('themeToggle');if(b){b.innerHTML=currentTheme==='dark'?"<svg class=\"header-svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4\"/></svg>":"<svg class=\"header-svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z\"/></svg>";b.title=ui(currentTheme==='dark'?'تفعيل الوضع النهاري':'تفعيل الوضع الليلي');b.setAttribute('aria-label',b.title)}document.querySelector('meta[name="theme-color"]')?.setAttribute('content',currentTheme==='dark'?'#081726':'#102b49')}
function toggleTheme(){currentTheme=currentTheme==='dark'?'light':'dark';localStorage.setItem(THEME_KEY,currentTheme);applyTheme()}
const mobileLayout = window.matchMedia('(max-width:850px)');
function applySidebar() {
  const sidebar = document.getElementById('sidePanel');
  const open = mobileLayout.matches && mobileSidebarOpen;
  document.getElementById('workspace').classList.toggle('sidebar-collapsed', sidebarCollapsed);
  sidebar.classList.toggle('mobile-open', open);
  document.getElementById('sidebarBackdrop').classList.toggle('hidden', !open);
  document.querySelector('.sidebar-toggle').setAttribute('aria-expanded', mobileLayout.matches ? open : !sidebarCollapsed);
  document.querySelector('.mobile-nav-toggle').setAttribute('aria-expanded', open);
  document.querySelector('.skip-link').inert = open;
  document.querySelector('main').inert = open;
  document.querySelector('header').inert = open;
}
let mobileSidebarOpen = false;
function toggleSidebar() {
  if (mobileLayout.matches) {
    mobileSidebarOpen = !mobileSidebarOpen;
    applySidebar();
    document.querySelector(mobileSidebarOpen ? '.sidebar-toggle' : '.mobile-nav-toggle').focus();
    return;
  }
  sidebarCollapsed = !sidebarCollapsed;
  localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed));
  applySidebar();
}
mobileLayout.addEventListener('change', () => {
  mobileSidebarOpen = false;
  applySidebar();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileSidebarOpen) toggleSidebar();
});

let account = null;
function updateAuth(){
  document.getElementById('loginScreen').classList.toggle('hidden', !!account);
  document.getElementById('appShell').classList.toggle('hidden', !account);
}
const tabs=[['nursing','محطات التمريض'],['housekeeping','مهام النظافة'],['maintenancePortal','بلاغات الصيانة'],['operations','مركز العمليات'],['demoGuide','سيناريو العرض'],['dashboard','لوحة التحكم'],['beds','الأسرة'],['requests','طلبات المرضى'],['cleaning','التنظيف والصيانة'],['equipment','المعدات'],['transfers','التحويلات'],['alerts','الإشعارات'],['reports','التقارير'],['recovery','التعافي'],['integrations','التكاملات'],['settings','الإعدادات']];
const labels={ready:'جاهز',occupied:'مشغول',reserved:'محجوز',cleaning:'بانتظار التنظيف',maintenance:'خارج الخدمة',pending:'قيد التقييم',accepted:'مقبول',conditional:'قبول مشروط',rejected:'مرفوض',arrived:'وصل',closed:'مغلق',sent:'مرسل',approved:'معتمد',resolved:'تمت المعالجة'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=x=>esc(x).replace(/'/g,'&#39;');const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
const stamp=t=>new Date(t).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-GB');const count=s=>db.beds.filter(b=>b.status===s).length;
const statePaths={
  all:'<path d="M3 18v-7m18 7v-7M3 14h18M5 14V8h14v6M3 18h18"/>',
  ready:'<path d="m5 12 4 4L19 6"/>',
  occupied:'<circle cx="12" cy="7" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  reserved:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cleaning:'<path d="M12 2c-2 4-6 8-6 12a6 6 0 0 0 12 0c0-4-4-8-6-12Z"/>',
  maintenance:'<path d="M14 7a5 5 0 0 0 6 6l-8 8-4-4 8-8"/>',
  emergency:'<path d="M12 4v16M4 12h16"/>'
};
const stateIcon=status=>'<svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+statePaths[status]+'</svg>';
const bedState=status=>Object.hasOwn(statePaths,status)?' data-bed-state="'+attr(status)+'"':'';
const pill=status=>'<span class="pill '+attr(status)+'"'+bedState(status)+'>'+
  (Object.hasOwn(statePaths,status)?stateIcon(status):'')+esc(ui(labels[status]||status))+'</span>';
// Keep the Latin digits and percent sign together inside surrounding RTL text.
const percent = value => '<bdi class="percent" dir="ltr">'+Math.round(value)+'%</bdi>';
const reportStat=(name,value,sub,target,filter)=>'<button type="button" class="panel stat stat-clickable report-kpi" data-report-target="'+target+'" data-report-filter="'+(filter||'')+'" aria-label="'+attr(ui(name)+' — '+value+' — '+ui('عرض التفاصيل'))+'"><small>'+esc(ui(name))+'</small><b>'+value+'</b><small>'+esc(ui(sub))+'</small></button>';
function openReportKpi(target,filter){
 if(target==='requests'){go('requests');return}
 go('beds');
 const state=document.getElementById('filterState');
 if(state&&filter){state.value=filter;drawBeds()}
 document.getElementById('bedTable')?.scrollIntoView({block:'start',behavior:'smooth'});
}
const stat=(name,value,sub,filter)=>filter?'<button type="button" class="panel stat stat-clickable" data-dashboard-filter="'+filter+'" aria-pressed="'+(dashboardBedFilter===filter)+'"'+bedState(filter)+'><b>'+value+'</b><small class="kpi-label">'+stateIcon(filter)+esc(ui(name))+'<span class="kpi-selected" aria-hidden="true">✓</span></small><small class="kpi-caption">'+sub+'</small></button>':'<div class="panel stat"><small>'+name+'</small><b>'+value+'</b><small>'+sub+'</small></div>';
const panel=(title,body)=>'<section class="panel"><h2>'+title+'</h2>'+body+'</section>';
const note=t=>'<div class="notice">'+t+'</div>';
const table=(heads,rows)=>rows.length ? '<div class="scroll" tabindex="0" role="region" aria-label="'+pair('جدول قابل للتمرير','Scrollable table')+'"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>' : note(ui('لا توجد سجلات للعرض'));
const tr=items=>'<tr>'+items.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const btn=(text,call,cls='secondary')=>'<button class="'+cls+'" data-click="'+call+'">'+text+'</button>';
const field=(label,name,type='text',options=[],required=true)=>'<label>'+label+(type==='select'?'<select name="'+name+'" '+(required?'required':'')+'>'+options.map(o=>'<option value="'+attr(o[0])+'">'+esc(o[1])+'</option>').join('')+'</select>':type==='textarea'?'<textarea name="'+name+'" rows="3"></textarea>':'<input name="'+name+'" type="'+type+'" maxlength="120" '+(required?'required':'')+'>')+'</label>';
function showForm(title,fields,handler){document.getElementById('formTitle').textContent=title;document.getElementById('fields').innerHTML=fields;translateInterface(document.getElementById('dialog'));let form=document.getElementById('entryForm');form.onsubmit=async e=>{e.preventDefault();let values=Object.fromEntries(new FormData(form));if(await handler(values)!==false){document.getElementById('dialog').close();render()}};form.reset();document.getElementById('formError').textContent='';document.getElementById('dialog').showModal()}
function chooseAction(title,options){return new Promise(resolve=>{const d=document.getElementById('actionDialog'),box=document.getElementById('actionOptions');document.getElementById('actionTitle').textContent=title;box.replaceChildren();let done=false;const finish=v=>{if(done)return;done=true;d.close();resolve(v)};options.forEach(o=>{let b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=ui(o);b.onclick=()=>finish(o);box.appendChild(b)});document.getElementById('actionCancel').onclick=()=>finish(null);d.oncancel=e=>{e.preventDefault();finish(null)};translateInterface(d);d.showModal()})}
function bedAvailable(b){return b&&b.status==='ready'&&b.clean&&b.equipment}
function compatible(b,r){return bedAvailable(b)&&(!r.care||b.type===r.care)}
function departments(){return [...new Set(db.beds.map(b=>b.dept))]}
function updateHero(){const now=new Date(), locale=language==='ar'?'ar-SA':'en-GB';const d=document.getElementById('liveDate'),t=document.getElementById('liveTime');if(d)d.textContent=new Intl.DateTimeFormat(locale+'-u-ca-gregory',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Riyadh'}).format(now);if(t)t.textContent=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hour12:true,timeZone:'Asia/Riyadh'}).format(now);const badge=document.getElementById('headerAlertBadge');if(badge)badge.classList.toggle('hidden',!db.alerts.some(a=>!a.ack));}
function toggleUserMenu(){const menu=document.getElementById('userMenu'),button=document.getElementById('userMenuButton');const opening=menu.classList.contains('hidden');menu.classList.toggle('hidden',!opening);button.setAttribute('aria-expanded',String(opening));}
function closeUserMenu(){document.getElementById('userMenu')?.classList.add('hidden');document.getElementById('userMenuButton')?.setAttribute('aria-expanded','false');}
document.addEventListener('click',e=>{if(!e.target.closest('.hero-user'))closeUserMenu()});

function demoCan(action){return account?.actions.includes(action) ?? false;}
function rolePanel(){
  return account ? '<div class="demo-role-strip"><strong>'+esc(ui(account.label))+'</strong></div>' : '';
}
function requestFlow(){const phases=[['pending','طلب جديد'],['accepted','مقبول'],['reserved','محجوز'],['arrived','مشغول'],['closed','خروج وتنظيف']];return '<div class="workflow-strip">'+phases.map((p,i)=>'<span><b>'+(i+1)+'</b>'+p[1]+'</span>').join('<i>←</i>')+'</div>'}
function bedDistribution() {
  const statuses = ['ready','occupied','reserved','cleaning','maintenance'];
  const totals = statuses.map(status => [status,count(status)]);
  const segments = totals.filter(([,total])=>total).map(([status,total])=>
    '<span style="flex-grow:'+total+'" data-bed-state="'+status+'"></span>').join('');
  const legend = totals.map(([status,total])=>
    '<span data-bed-state="'+status+'"><i></i>'+esc(ui(labels[status]))+' <b>'+total+'</b></span>').join('');
  return panel(pair('توزيع حالات الأسرة','Bed status distribution'),
    '<div class="capacity-strip" aria-hidden="true">'+segments+'</div><div class="capacity-legend">'+legend+'</div>');
}
function reportCounts(logs) {
  // Older allocations have a distinct action label. Older closures do not identify a discharge.
  return {
    reservations: logs.filter(entry => entry.eventType === 'reservation' ||
      (entry.eventType === undefined && entry.action === 'حجز سرير')).length,
    discharges: logs.filter(entry => entry.eventType === 'discharge').length
  };
}

function reportCharts(){const all=db.beds.length;const colors=['var(--ready-ink)','var(--occupied-ink)','var(--reserved-ink)','var(--cleaning-ink)','var(--maintenance-ink)'];let html='<div class="report-visual-grid"><div class="panel"><h2>حالات الأسرة حسب القسم</h2>'+departments().map(dept=>{const beds=db.beds.filter(b=>b.dept===dept);return '<div class="report-dept"><div><b>'+esc(dept)+'</b><span>'+beds.filter(b=>b.status==='occupied').length+' / '+beds.length+' مشغول</span></div><div class="report-track" aria-hidden="true"><div style="width:'+(beds.length?100*beds.filter(b=>b.status==='occupied').length/beds.length:0)+'%"></div></div></div>'}).join('')+'</div><div class="panel"><h2>توزيع الأسرة</h2><div class="report-donut" style="background:conic-gradient('+['ready','occupied','reserved','cleaning','maintenance'].map((s,i)=>colors[i]+' '+(all?100*['ready','occupied','reserved','cleaning','maintenance'].slice(0,i).reduce((sum,k)=>sum+count(k),0)/all:0)+'% '+(all?100*['ready','occupied','reserved','cleaning','maintenance'].slice(0,i+1).reduce((sum,k)=>sum+count(k),0)/all:0)+'%').join(',')+')"><div>'+all+'<small>سرير</small></div></div><div class="report-legend">'+['ready','occupied','reserved','cleaning','maintenance'].map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+labels[s]+': '+count(s)+'</span>').join('')+'</div></div></div>';const {reservations,discharges}=reportCounts(db.logs);html+='<div class="grid">'+stat('عمليات حجز مسجلة',reservations,'وفق سجل نشاط الخادم')+stat('عمليات خروج مسجلة',discharges,'وفق سجل نشاط الخادم')+stat('طلبات عاجلة مفتوحة',db.requests.filter(r=>['عاجل','حرج'].includes(r.priority)&&!['closed','rejected'].includes(r.status)).length,'تحتاج متابعة')+stat('تنبيهات غير مقروءة',db.alerts.filter(a=>!a.ack).length,'مشتركة على الخادم')+'</div>';html+=panel('تصدير التقرير','<div class="toolbar">'+btn('طباعة / حفظ PDF','window.print()','primary')+btn('تصدير بيانات الأسرة CSV','exportBeds()')+btn('تصدير سجل التدقيق CSV','exportAudit()')+'</div>'+note('تُحتسب المؤشرات من بيانات العرض المخزنة على الخادم.'));return html}
function runDemoChecks(){return validateDemoState(db)}
function validateDemoState(data){let errors=[];const db=data;const ids=new Set();db.beds.forEach(b=>{if(ids.has(b.id))errors.push('رقم سرير مكرر: '+b.id);ids.add(b.id)});const activeIdentities=new Set();db.requests.filter(r=>!['closed','rejected'].includes(r.status)).forEach(r=>{if(activeIdentities.has(r.identity))errors.push('طلب نشط مكرر للهوية: '+r.identity);activeIdentities.add(r.identity)});const reservations=new Map();db.requests.filter(r=>['reserved','arrived'].includes(r.status)).forEach(r=>{const b=db.beds.find(b=>b.id===r.bed);if(!b)errors.push('طلب دون سرير: '+r.id);else if(b.status!==(r.status==='reserved'?'reserved':'occupied'))errors.push('تعارض حالة السرير: '+r.id);if(reservations.has(r.bed))errors.push('حجز مزدوج: '+r.bed);reservations.set(r.bed,r.id)});db.beds.forEach(b=>{if(b.status==='reserved'&&!reservations.has(b.id))errors.push('سرير محجوز بلا طلب نشط: '+b.id);if(b.status==='occupied'&&!reservations.has(b.id))errors.push('سرير مشغول بلا طلب وصول: '+b.id);if(b.status==='ready'&&(!b.clean||!b.equipment))errors.push('سرير جاهز دون اكتمال المتطلبات: '+b.id);if(b.status==='occupied'&&b.clean)errors.push('سرير مشغول مع نظافة مكتملة: '+b.id)});return errors}
function runScenarioTests(){const model=freshDemoData();const out=[];const test=(name,condition)=>out.push({name,ok:!!condition});test('سلامة البيانات الابتدائية',validateDemoState(model).length===0);const bed=model.beds.find(b=>b.id==='MED-101'),req=model.requests.find(r=>r.id==='REQ-1001');req.status='accepted';test('سرير جاهز قابل للحجز',bed.status==='ready'&&bed.clean&&bed.equipment);bed.status='reserved';req.bed=bed.id;req.status='reserved';test('بعد الحجز لا توجد تعارضات',validateDemoState(model).length===0);const duplicate={...req,id:'TEST-DUP',identity:'9999999999'};model.requests.push(duplicate);test('كشف الحجز المزدوج',validateDemoState(model).some(e=>e.includes('حجز مزدوج')));model.requests.pop();bed.status='occupied';bed.clean=false;req.status='arrived';test('تأكيد الوصول متسق',validateDemoState(model).length===0);bed.status='cleaning';req.status='closed';req.bed='';test('الخروج يؤدي للتنظيف',validateDemoState(model).length===0);bed.clean=true;bed.status='ready';test('اعتماد الجاهزية بعد التنظيف',validateDemoState(model).length===0);bed.equipment=false;test('كشف نقص المعدات',validateDemoState(model).some(e=>e.includes('دون اكتمال المتطلبات')));return out}
function showScenarioTests(){const tests=runScenarioTests();const msg=tests.map(t=>(t.ok?'✓ ':'✕ ')+t.name).join('\n');alert('نتائج اختبارات دورة المريض والسرير ('+tests.filter(t=>t.ok).length+'/'+tests.length+'):\n'+msg)}
function validationPanel(){const errors=runDemoChecks();return panel('فحص اتساق البيانات',note('اختبار تلقائي لقواعد البيانات الحالية: أرقام الأسرة، الحجز المزدوج، وتوافق حالة الطلب مع السرير.')+(errors.length?'<p class="pill critical">تم اكتشاف '+errors.length+' ملاحظة</p>'+errors.map(x=>'<div class="item">'+esc(x)+'</div>').join(''):'<p class="pill ready">لم تُكتشف تعارضات في الفحوص المحددة</p>')+'<div class="toolbar">'+btn('إعادة الفحص','render()')+btn('اختبار دورة المريض والسرير','showScenarioTests()')+btn('إعادة بيانات العرض','resetDemo()','secondary')+'</div>')}
function currentDemoAccount(){return account}
function canSeeDepartment(dept){const a=currentDemoAccount();return a&&(!a.dept||a.dept===dept)}
function portalTaskList(){if(!Array.isArray(db.departmentTasks))db.departmentTasks=[];return db.departmentTasks}
const taskStatusLabels={pending:'بانتظار الاستلام',working:'قيد التنفيذ',done:'مكتملة'};

function nursingPage(){
  const allowedBeds=db.beds.filter(b=>canSeeDepartment(b.dept));
  const depts=[...new Set(allowedBeds.map(b=>b.dept))];
  if(nursingDeptFilter&&!depts.includes(nursingDeptFilter))nursingDeptFilter='';
  const beds=allowedBeds.filter(b=>!nursingDeptFilter||b.dept===nursingDeptFilter);
  const activeTasks=portalTaskList().filter(t=>['pending','working'].includes(t.status));
  const bedStates=new Map(beds.map(b=>[b.id,b.status]));
  const visibleTasks=activeTasks.filter(t=>bedStates.get(t.bed)===t.kind);
  const filters=[...(depts.length>1?[['','جميع الأقسام']]:[]),...depts.map(dept=>[dept,dept])];
  const departmentBar='<div class="nursing-dept-bar" role="group" aria-label="'+attr(ui('تصفية حسب القسم'))+'">'+
    filters.map(([dept,label])=>{
      const group=allowedBeds.filter(b=>!dept||b.dept===dept);
      const selected=nursingDeptFilter===dept||depts.length===1;
      return '<button type="button" class="nursing-dept-button'+(selected?' is-active':'')+
        '" data-nursing-dept="'+attr(dept)+'" aria-pressed="'+selected+'"><strong>'+esc(ui(label))+
        '</strong><small>'+group.filter(b=>b.status==='occupied').length+' / '+group.length+' '+ui('مشغول')+'</small></button>';
    }).join('')+'</div>';
  const metrics=[
    ['الأسرة المعروضة',beds.length],
    ['مشغولة',beds.filter(b=>b.status==='occupied').length],
    ['محجوزة',beds.filter(b=>b.status==='reserved').length],
    ['قيد الانتظار',visibleTasks.filter(t=>t.status==='pending').length],
    ['قيد التنفيذ',visibleTasks.filter(t=>t.status==='working').length]
  ];
  const cards=beds.map(b=>{
    const request=db.requests.find(r=>r.bed===b.id&&['arrived','reserved'].includes(r.status));
    const tasks=visibleTasks.filter(t=>t.bed===b.id);
    const departure=b.status==='occupied'&&request?.status==='arrived'&&demoCan('nurseDischarge');
    const arrival=b.status==='reserved'&&request?.status==='reserved'&&demoCan('nurseArrival');
    return '<article class="portal-card"'+bedState(b.status)+'><div class="portal-card-head"><strong><bdi>'+
      esc(b.id)+'</bdi></strong>'+pill(b.status)+'</div><div class="bed-meta">'+esc(ui(b.dept))+' · '+esc(ui(b.type))+'</div>'+
      '<div class="bed-meta">'+(request?ui('المريض:')+' '+esc(request.patient)+' · '+ui('الطلب')+' <bdi>'+esc(request.id)+'</bdi>':ui('لا يوجد مريض مرتبط'))+'</div>'+
      (tasks.length?'<ul class="nursing-task">'+tasks.map(t=>'<li>'+esc(ui(labels[t.kind]||t.kind))+' · '+esc(ui(taskStatusLabels[t.status]))+'</li>').join('')+'</ul>':'')+
      (departure||arrival?'<button type="button" class="primary" data-portal-action="'+(departure?'discharge':'arrival')+
        '" data-bed="'+attr(b.id)+'">'+ui(departure?'تسجيل خروج المريض':'تأكيد وصول المريض')+'</button>':'')+'</article>';
  }).join('');
  return panel('محطات التمريض — إدارة حركة المرضى',departmentBar+
    '<div class="portal-stats" aria-live="polite">'+metrics.map(([label,value])=>'<span>'+ui(label)+' <b>'+value+'</b></span>').join('')+'</div>'+
    (cards?'<div class="portal-cards">'+cards+'</div>':note(ui('لا توجد أسرة في هذا القسم'))));
}

function portalPage(k){
if(k==='nursing')return nursingPage();
if(k==='housekeeping'||k==='maintenancePortal'){const kind=k==='housekeeping'?'cleaning':'maintenance';const tasks=portalTaskList().filter(t=>t.kind===kind);return panel(kind==='cleaning'?'قسم النظافة — مهام الأسرة':'قسم الصيانة — بلاغات الأسرة',note(kind==='cleaning'?'تبدأ المهمة عند خروج المريض، ثم تُرفع لاعتماد جاهزية السرير بعد إنجاز التنظيف.':'بعد إتمام الصيانة، يُرسل السرير تلقائياً إلى قسم النظافة.')+'<div class="portal-stats"><span>المهام: <b>'+tasks.length+'</b></span><span>قيد الانتظار: <b>'+tasks.filter(t=>t.status==='pending').length+'</b></span><span>قيد التنفيذ: <b>'+tasks.filter(t=>t.status==='working').length+'</b></span><span>مكتملة: <b>'+tasks.filter(t=>t.status==='done').length+'</b></span></div><div class="portal-cards">'+(tasks.length?tasks.map(t=>'<article class="portal-card"><div class="portal-card-head"><strong>'+esc(t.bed)+'</strong><span class="pill">'+esc(ui(taskStatusLabels[t.status]))+'</span></div><div>'+esc(db.beds.find(b=>b.id===t.bed)?.dept||'')+'</div><div class="tiny">'+esc(t.reason)+'</div><div class="tiny">آخر تحديث: '+esc(stamp(t.updatedAt))+'</div>'+(t.status!=='done'&&demoCan(kind==='cleaning'?'cleaningAction':'maintenanceAction')?'<button type="button" class="primary" data-portal-action="'+(kind==='cleaning'?'clean':'maint')+'" data-task="'+attr(t.id)+'" data-bed="'+attr(t.bed)+'">'+(t.status==='pending'?'بدء المهمة':'إنهاء المهمة')+'</button>':'')+'</article>').join(''):note('لا توجد مهام حالياً'))+'</div>')}
if(k==='operations')return panel('مركز العمليات — سجل جميع الأقسام',note('كل تغيير في حالة السرير يُسجل مع اسم الحساب الذي نفذه. يُحفظ السجل على الخادم.')+'<div class="portal-stats"><span>عدد الأسرة: <b>'+db.beds.length+'</b></span><span>مهام النظافة: <b>'+portalTaskList().filter(t=>t.kind==='cleaning'&&t.status!=='done').length+'</b></span><span>بلاغات الصيانة: <b>'+portalTaskList().filter(t=>t.kind==='maintenance'&&t.status!=='done').length+'</b></span></div>'+table(['الوقت','الجهة','العملية','التفاصيل'],db.logs.slice(0,80).map(l=>tr([stamp(l.time),esc(l.actor),esc(ui(l.action)),esc(l.detail)]))));
if(k==='demoGuide')return panel('وضع المناقشة الجامعية — رحلة الجراحة SUR-203',
note('مسار اختُبر عملياً: خروج REQ-1001، تنظيف SUR-203، اعتماد الجاهزية، حجز DEMO-002، تأكيد الوصول. جميع البيانات تجريبية ومخزنة على الخادم.')
+'<div class="toolbar">'+(demoCan('resetDemo')?btn('تهيئة سيناريو العرض مع نسخة احتياطية','prepareUniversityDemo()','primary'):'<span class="muted">تهيئة السيناريو متاحة لمدير الأسرة فقط.</span>')+btn('تصدير نسخة JSON','exportJson()')+'</div>'
+'<div class="portal-stats"><span>حالة SUR-203: <b>'+esc(labels[db.beds.find(b=>b.id==='SUR-203')?.status]||'غير موجود')+'</b></span><span>REQ-1001: <b>'+esc(labels[db.requests.find(r=>r.id==='REQ-1001')?.status]||'غير موجود')+'</b></span><span>DEMO-002: <b>'+esc(labels[db.requests.find(r=>r.id==='DEMO-002')?.status]||'غير موجود')+'</b></span></div>'
+'<div class="demo-steps">'+[
['1','مدير الأسرة','لوحة التحكم','دقيقة واحدة: استعرض أعداد الأسرة وحالاتها.'],
['2','تمريض الجراحة','محطات التمريض','دقيقتان: سجّل خروج REQ-1001 من SUR-203.'],
['3','قسم النظافة','مهام النظافة','دقيقة ونصف: ابدأ مهمة SUR-203 ثم أنهها.'],
['4','مدير الأسرة','التنظيف والصيانة','دقيقة ونصف: افحص الجاهزية واعتمد SUR-203.'],
['5','تنسيق المرضى','طلبات المرضى','دقيقتان: اقبل DEMO-002 وخصص له SUR-203.'],
['6','تمريض الجراحة','محطات التمريض','دقيقة: أكّد وصول DEMO-002.'],
['7','مدير الأسرة','مركز العمليات والتقارير','دقيقتان: راجع سجل الأحداث ومؤشرات الإشغال.']
].map(([n,who,where,desc])=>'<article class="demo-step"><b>'+n+' — '+who+'</b><code>'+where+'</code><span>'+desc+'</span></article>').join('')+'</div>'
+note('تسلسل العرض المقترح 12–13 دقيقة مع مقدمة وخاتمة. لتبديل الحساب: سجّل الخروج ثم اختر الجهة والمستخدم من شاشة الدخول. كلمة مرور التمريض Nurse2026، النظافة Clean2026، التنسيق Coord2026، الإدارة 123456.'));
return ''}
function bindPortalActions(){document.querySelectorAll('[data-nursing-dept]').forEach(b=>b.addEventListener('click',()=>{const dept=b.dataset.nursingDept;nursingDeptFilter=dept;render();[...document.querySelectorAll('[data-nursing-dept]')].find(button=>button.dataset.nursingDept===dept)?.focus()}));document.querySelectorAll('[data-portal-action]').forEach(b=>b.addEventListener('click',()=>{const action=b.dataset.portalAction;if(action==='discharge')dischargeFromNursing(b.dataset.bed);if(action==='arrival')arrivalFromNursing(b.dataset.bed);if(action==='clean')cleaningTaskAction(b.dataset.task,b.dataset.bed);if(action==='maint')maintenanceTaskAction(b.dataset.task,b.dataset.bed)}))}

function render(){
  if(!account) return;
  document.getElementById('hospitalTitle').textContent=ui(db.settings.hospital);
  document.getElementById('userMenuButton').innerHTML=esc(ui(account.label))+' <span aria-hidden="true">⌄</span>';
  updateHero();
  const nav=document.getElementById('nav');
const iconPaths={"nursing":"<path d=\"M12 3v18M3 12h18M4 18h4m8 0h4\"/>","housekeeping":"<path d=\"m4 20 9-9m-3-3 6-6 6 6-6 6\"/>","maintenancePortal":"<path d=\"M14 7a5 5 0 0 0 6 6l-9 9-5-5 9-9\"/>","operations":"<path d=\"M3 12h4l3-6 4 12 3-6h4\"/>","demoGuide":"<path d=\"M4 4h16v16H4zM8 9h8M8 13h8M8 17h5\"/>","dashboard":"<rect x=\"3\" y=\"3\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"5\" rx=\"1\"/><rect x=\"14\" y=\"12\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"3\" y=\"16\" width=\"7\" height=\"5\" rx=\"1\"/>","beds":"<path d=\"M3 18v-7m18 7v-7M3 14h18M5 14V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M3 18h18M7 10h4m2 0h4\"/>","requests":"<rect x=\"5\" y=\"4\" width=\"14\" height=\"18\" rx=\"2\"/><rect x=\"9\" y=\"2\" width=\"6\" height=\"4\" rx=\"1\"/><path d=\"M9 11h6M9 15h6M9 19h4\"/>","cleaning":"<path d=\"m4 20 9-9m-3-3 6-6 6 6-6 6m-9 3 3 3m-6-1 3 3M12 12l-3-3\"/>","equipment":"<path d=\"M6 3v5a4 4 0 0 0 8 0V3M6 3H4m10 0h2M10 12v3a5 5 0 0 0 10 0v-2\"/><circle cx=\"20\" cy=\"11\" r=\"2\"/>","transfers":"<path d=\"M4 17V8a2 2 0 0 1 2-2h9v11M4 17h16v-6l-3-3h-2M8 6V3h5v3M9 10v5m-2-2h4\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/>","alerts":"<path d=\"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4\"/>","reports":"<path d=\"M4 20V11m5 9V5m5 15v-8m5 8V3M2 20h20\"/>","recovery":"<path d=\"M3 12a9 9 0 0 1 15-6l3 3M21 3v6h-6M21 12a9 9 0 0 1-15 6l-3-3M3 21v-6h6\"/>","integrations":"<path d=\"M10 13a5 5 0 0 0 7 .4l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.4l-3 3a5 5 0 0 0 7 7l1.7-1.7\"/>","settings":"<path d=\"M12 2l1.6 2.7 3.1-.2.9 3 2.8 1.5-1 3 1 3-2.8 1.5-.9 3-3.1-.2L12 22l-1.6-2.7-3.1.2-.9-3L3.6 15l1-3-1-3 2.8-1.5.9-3 3.1.2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>"};
const sidebarIcon=k=>'<svg class="sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[k]||iconPaths.dashboard)+'</svg>';
const subtitles={nursing:'خروج ووصول المرضى حسب القسم',housekeeping:'استلام وتنفيذ مهام التنظيف',maintenancePortal:'متابعة الأعطال والإصلاحات',operations:'آخر العمليات من جميع الأقسام',demoGuide:'عرض متكامل خطوة بخطوة',beds:'حالة الأسرة وجاهزيتها',requests:'القبول والحجوزات',cleaning:'التجهيز والصيانة',equipment:'الأجهزة ومواقعها',transfers:'طلبات التحويل',alerts:'التنبيهات الداخلية',reports:'المؤشرات والإحصائيات',recovery:'مطابقة العمليات',integrations:'الجهات والربط',settings:'إعدادات النظام'};
const navGroups = [
  ['dashboard','beds','requests','operations'],
  ['nursing','housekeeping','maintenancePortal','cleaning','equipment','transfers'],
  ['alerts','reports','recovery','integrations','settings','users','demoGuide']
];
const viewNames = {...Object.fromEntries(tabs), users: language === "ar" ? "إدارة المستخدمين" : "Users"};
nav.innerHTML = '<nav class="nav" aria-label="'+attr(ui('القائمة الرئيسية'))+'">'+navGroups.map((group,index)=>[group.filter(k=>account.views.includes(k)),index]).filter(([group])=>group.length).map(([group,index])=>
  '<div class="nav-group"><span class="nav-group-title">'+pair(['السعة والطلبات','الأقسام والخدمات','المتابعة والإدارة'][index],['Capacity and admissions','Departments and services','Monitoring and administration'][index])+'</span>'+group.map(k=>{
    const label = attr(ui(viewNames[k]));
    return '<button type="button" data-view="'+k+'" title="'+label+'" aria-label="'+label+'" '+(page===k?'class="active" aria-current="page"':'')+' data-click="go(\''+k+'\')"><span class="nav-icon" aria-hidden="true">'+sidebarIcon(k)+'</span><span class="nav-label">'+label+'</span>'+(k==='alerts'&&db.alerts.some(a=>!a.ack)?'<span class="nav-dot" aria-hidden="true">●</span>':'')+'</button>';
  }).join('')+'</div>'
).join('')+'</nav>';
let html=page==='users'?usersPanel():'';
if(['nursing','housekeeping','maintenancePortal','operations','demoGuide'].includes(page))html=portalPage(page);
if(page==='dashboard'){let all=db.beds.length,oper=all-count('maintenance'),occ=count('occupied');html='<h1 class="page-heading">'+ui('لوحة التحكم')+'</h1><div class="grid dashboard-kpis">'+stat('إجمالي الأسرة',all,'جميع أنواع الرعاية','all')+stat('جاهزة',db.beds.filter(bedAvailable).length,'جاهزة تشغيلياً','ready')+stat('مشغولة',occ,ui('إشغال الأسرة التشغيلية')+' '+percent(oper?occ/oper*100:0),'occupied')+stat('محجوزة',count('reserved'),'الحجز لا يعني الإشغال','reserved')+'</div>';

if(!dashboardBedFilter) html+=bedDistribution();
if(dashboardBedFilter){const filtered=db.beds.filter(b=>dashboardBedFilter==='all'||(dashboardBedFilter==='ready'?bedAvailable(b):b.status===dashboardBedFilter));const titles={all:'جميع الأسرة',ready:'الأسرة الجاهزة',occupied:'الأسرة المشغولة',reserved:'الأسرة المحجوزة'};html+='<section class="panel dashboard-filter-panel"><div class="dashboard-filter-head"><h2>'+ui(titles[dashboardBedFilter])+' ('+filtered.length+')</h2><button type="button" class="secondary" id="clearDashboardFilter">إظهار بقية اللوحة</button></div><div class="dashboard-filter-grid">'+(filtered.length?filtered.map(b=>{return '<article class="dashboard-filter-bed"'+bedState(b.status)+'><strong><bdi>'+esc(b.id)+'</bdi></strong>'+pill(b.status)+'<div class="tiny">'+esc(b.dept)+' · '+esc(b.type)+'</div><button type="button" class="secondary dashboard-bed-open" data-bed-id="'+attr(b.id)+'">عرض في إدارة الأسرة</button></article>'}).join(''):'<div class="notice">لا توجد أسرة ضمن هذه الحالة حالياً</div>')+'</div></section>'}else{html+='<div class="capacity-layout"><div>'+panel('الأقسام والطاقة الاستيعابية','<div class="dept-compact">'+departments().map(d=>{let b=db.beds.filter(x=>x.dept===d),occ=b.filter(x=>x.status==='occupied').length,p=b.length?Math.round(occ/b.length*100):0;return '<div class="dept-line"><strong>'+esc(d)+'</strong><div class="dept-meter"><span style="width:'+p+'%"></span></div><b>'+percent(p)+'</b><small>'+occ+'/'+b.length+' '+ui('مشغول')+' · '+b.filter(bedAvailable).length+' '+ui('جاهز')+'</small></div>'}).join('')+'</div>');
let pressure=oper?occ/oper*100:0;html+='</div><div>'+panel('مراقبة الضغط التشغيلي',note(language==='ar'
  ? 'نسبة الإشغال الحالية: <b>'+percent(pressure)+'</b> من الأسرة التشغيلية. عتبة التنبيه التوضيحية: '+percent(db.settings.threshold)+'. الاحتياطي المقترح: '+db.settings.reserveMin+' سرير جاهز. الملاءمة الطبية تختلف حسب نوع الرعاية.'
  : 'Current occupancy: <b>'+percent(pressure)+'</b> of operational beds. Demo alert threshold: '+percent(db.settings.threshold)+'. Suggested reserve: '+db.settings.reserveMin+' ready beds. Clinical suitability depends on care type.')+(pressure>=db.settings.threshold?'<p class="pill critical">ضغط مرتفع</p>':'<p class="pill ready">ضمن العتبة التوضيحية</p>'));
html+=panel('أحدث النشاطات',db.logs.length?db.logs.slice(0,6).map(l=>'<div class="item"><span class="tiny">'+stamp(l.time)+'</span> — '+esc(ui(l.action))+' <span class="muted">'+esc(l.detail)+'</span></div>').join(''):note('لا توجد عمليات مسجلة بعد'))+'</div></div>'}}
if(page==='beds'){
  html=panel('إدارة الأسرة',note('تُفصل حالة الإشغال عن جاهزية التنظيف والمعدات. لا يجوز تحويل السرير المشغول مباشرة إلى جاهز.')+
    '<div class="toolbar bed-controls"><label><span>بحث برقم السرير</span><input id="bedSearch" type="search" data-input="drawBeds()"></label>'+
    '<label><span>الحالة</span><select id="filterState" data-change="drawBeds()"><option value="">كل الحالات</option>'+
    ['ready','occupied','reserved','cleaning','maintenance'].map(status=>'<option value="'+status+'">'+esc(ui(labels[status]))+'</option>').join('')+'</select></label>'+
    '<label><span>القسم</span><select id="filterDept" data-change="drawBeds()"><option value="">جميع الأقسام</option>'+
    departments().map(d=>'<option value="'+attr(d)+'">'+esc(ui(d))+'</option>').join('')+'</select></label>'+
    (demoCan('addBed')?btn('+ إضافة سرير','addBed()','primary'):'')+'</div><div id="bedResultCount" class="muted" role="status"></div><div id="bedTable"></div>');
}
if(page==='requests'){html=panel('طلبات استقبال المرضى','<div class="toolbar">'+(demoCan('addRequest')?btn('+ طلب استقبال','addRequest()','primary')+btn('طلب وارد من الهلال الأحمر','simulateRedCrescent()','secondary'):'')+'</div><div class="request-filters"><input id="requestSearch" type="search" aria-label="بحث عن مريض أو طلب أو مستشفى" placeholder="بحث عن مريض أو طلب أو مستشفى" data-input="filterRequestCards()"><select id="requestStatus" aria-label="حالة الطلب" data-change="filterRequestCards()"><option value="">جميع الحالات</option><option value="pending">جديد</option><option value="accepted">مقبول</option><option value="reserved">محجوز</option><option value="arrived">وصل</option><option value="conditional">قبول مشروط</option><option value="rejected">مرفوض</option><option value="closed">مغلق</option></select></div><p id="requestEmpty" class="notice hidden" role="status">لا توجد طلبات تطابق الفلاتر الحالية</p><div class="request-list">'+db.requests.map(r=>'<div class="request-card'+(isRedCrescent(r)?' request-red-crescent':'')+'"><div class="request-top"><b>'+esc(r.id)+'</b>'+pill(r.status)+'</div><div class="request-main"><strong>'+esc(r.patient)+'</strong><span class="request-source">'+(isRedCrescent(r)?stateIcon('emergency'):'')+esc(ui(r.source))+'</span></div><div class="request-meta"><span>الرعاية: '+esc(r.care)+'</span><span>الأولوية: '+esc(r.priority)+'</span><span>السرير: '+esc(r.bed||'—')+'</span>'+(r.eta?'<span>الوصول المتوقع: '+esc(stamp(r.eta))+'</span>':'')+(r.transferId?'<span>رقم التحويل: '+esc(r.transferId)+'</span>':'')+(r.fromHospital?'<span>المستشفى المُحوِّل: '+esc(r.fromHospital)+'</span>':'')+(r.destinationClinic?'<span>العيادة / القسم: '+esc(r.destinationClinic)+'</span>':'')+(r.caseReason?'<span>سبب الحالة: '+esc(r.caseReason)+'</span>':'')+'</div><div class="request-bottom">' +(demoCan('manageRequest')&&['pending','conditional'].includes(r.status)?'<button type="button" class="primary inline-accept" data-request-id="'+attr(r.id)+'">'+ui(isRedCrescent(r)?'قبول وإشغال سرير':'قبول الطلب')+'</button>':'')+
    (isRedCrescent(r)&&demoCan('manageRequest')&&['pending','conditional'].includes(r.status)?'<button type="button" class="danger inline-reject" data-request-id="'+attr(r.id)+'">'+ui('رفض الطلب')+'</button>':'')+'<button type="button" class="secondary request-timeline-button" data-request-id="'+attr(r.id)+'">سجل الطلب</button>'+(demoCan('manageRequest')&&!['closed','rejected'].includes(r.status)?btn('إدارة الطلب','manageRequest(&#39;'+attr(r.id)+'&#39;)'):'')+'</div></div>').join('')+'</div>')}
if(page==='cleaning'){let rows=db.beds.filter(b=>['cleaning','maintenance'].includes(b.status));html=panel('التنظيف والصيانة واعتماد الجاهزية',note('اكتمال التنظيف لا يعني جاهزية السرير تلقائياً؛ تُراجع التجهيزات وحالة الإشغال قبل اعتماده.')+table(['السرير','القسم','الحالة','النظافة','المعدات','الإجراءات'],rows.map(b=>tr([esc(b.id),esc(b.dept),pill(b.status),b.clean?'مكتمل':'غير مكتمل',b.equipment?'متوفرة':'ناقصة','<div class="actions">'+(b.status==='cleaning'&&!b.clean&&demoCan('finishCleaning')?btn('إنهاء التنظيف','finishCleaning(\''+attr(b.id)+'\')'):'')+(b.status==='cleaning'&&b.clean&&b.equipment&&demoCan('approveBed')?btn('فحص الجاهزية','approveBed(\''+attr(b.id)+'\')'):'')+'</div>']))))}
if(page==='equipment'){html=panel('إدارة المعدات الطبية',note('نقل الأجهزة وتغيير حالتها مسؤولية فريق الأجهزة الطبية والصيانة وفق قرار المشروع. هنا تُحاكى العملية مع تسجيلها في سجل التدقيق.')+'<div class="toolbar">'+btn('+ إضافة جهاز','addEquipment()','primary')+'</div>'+table(['المعرف','الجهاز','القسم','السرير المرتبط','الحالة','إجراء'],db.equipment.map(e=>tr([esc(e.id),esc(e.name),esc(e.dept),esc(e.bed||'متنقل / غير مرتبط'),pill(e.status),'<div class="actions">'+btn('تحديث / نقل','editEquipment(\''+attr(e.id)+'\')')+'</div>']))))}
if(page==='transfers'){html=panel('التحويلات بين المستشفيات — محاكاة',note('لا يتم إرسال أي طلب فعلي. المستشفى المستقبل والتجمع الصحي والهلال الأحمر جهات افتراضية للعرض. القبول لا يعني تخصيص سرير أو وصول المريض.')+'<div class="toolbar">'+btn('+ طلب تحويل توضيحي','addTransfer()','primary')+'</div>'+table(['رقم التحويل','الجهة المستقبلة','الحالة','نوع الرعاية','الأولوية','الإجراء'],db.transfers.map(t=>tr([esc(t.id),esc(t.target),pill(t.status),esc(t.care),esc(t.priority)+(t.requestId?'<div class="tiny">طلب: '+esc(t.requestId)+'</div>':''),btn('تحديث محاكاة','manageTransfer(\''+attr(t.id)+'\')')]))))}
if(page==='alerts'){html=panel('الإشعارات داخل النظام',note('تظهر الإشعارات داخل النظام وفق صلاحيات الحساب.')+'<div class="toolbar">'+'<button type="button" class="secondary" id="ackAllInline">إقرار جميع الإشعارات</button>'+'</div>'+table(['التاريخ','الأولوية','الرسالة','الحالة','إجراء'],db.alerts.map(a=>tr([stamp(a.time),pill(a.severity),a.code==='capacity'?esc(a.text).replace(/(\d+)٪/g,(_,value)=>percent(Number(value))):esc(a.text),a.ack?'تم الاطلاع':'لم يُطّلع عليه',a.ack?'—':'<button type="button" class="primary inline-ack" data-alert-id="'+attr(a.id)+'">إقرار</button>']))))}
if(page==='reports'){let all=db.beds.length,oper=all-count('maintenance'),occ=count('occupied');html='<div class="grid">'+reportStat('إشغال الأسرة التشغيلية',percent(oper?occ/oper*100:0),'عرض الأسرة المشغولة','beds','occupied')+reportStat('جاهزة',db.beds.filter(bedAvailable).length,'عرض الأسرة الجاهزة','beds','ready')+reportStat('قيد التنظيف',count('cleaning'),'عرض الأسرة قيد التنظيف','beds','cleaning')+reportStat('طلبات مفتوحة',db.requests.filter(r=>!['closed','rejected'].includes(r.status)).length,'عرض طلبات المرضى','requests','')+'</div>';}
if(page==='recovery'){html=panel('استمرارية التشغيل والتعافي — إجراءات توضيحية',note('عند توقف الخادم الحقيقي تُستخدم النماذج الورقية المعتمدة. يمكن تسجيل العمليات الورقية بعد عودة الخادم للمراجعة.')+'<div class="toolbar">'+btn('+ إدخال حدث ورقي للمطابقة','addRecovery()','primary')+'</div>'+table(['الوقت الفعلي','نوع العملية','السرير','الوصف','حالة المراجعة','إجراء'],db.recovery.map(r=>tr([esc(r.happened),esc(r.type),esc(r.bed),esc(r.description),pill(r.status),r.status==='pending'?btn('اعتماد المطابقة','approveRecovery(\''+attr(r.id)+'\')'):'—'])))+note('اعتماد المطابقة هنا تسجيل توضيحي فقط؛ لا تُعدل حالة السرير تلقائياً بناءً على نموذج ورقي دون تنفيذ العملية التشغيلية الصحيحة.'))}
if(page==='integrations'){html=panel('الربط الخارجي — عرض توضيحي فقط',note('لا يوجد أي اتصال فعلي أو تبادل بيانات مع الجهات أدناه. لا تُستخدم معلومات مرضى حقيقية.')+'<div class="cards">'+[['beds','المستشفيات الأخرى','طلبات تحويل ومشاركة السعة وفق الموافقات المتبادلة'],['dashboard','التجمع الصحي','مؤشرات وتقارير واطلاع تشغيلي محدود بالصلاحيات'],['transfers','الهلال الأحمر','احتياجات الحالة الطبية والوقت المتوقع للوصول'],['integrations','واجهات API','تكاملات آمنة مستقبلية وخوادم مستقلة'],['settings','صلاحيات المستخدمين','أدوار معتمدة وMFA وسجلات تدقيق في التشغيل الفعلي'],['recovery','النسخ الاحتياطي','نسخ مشفرة واستعادة واختبارات على بنية خوادم لاحقة']].map(x=>'<div class="card"><h3><span class="integration-icon">'+sidebarIcon(x[0])+'</span> '+x[1]+'</h3><p>'+x[2]+'</p>'+pill('غير متصل')+'</div>').join('')+'</div>')}
if(page==='settings'){html=panel('إعدادات المستشفى التوضيحي',note('تُحفظ إعدادات المستشفى على الخادم. تُدار صلاحيات الحسابات من صفحة المستخدمين.')+'<div class="formgrid">'+field('اسم المستشفى','hospital')+field('الدور المعروض (توضيحي)','actor')+field('الحد الأدنى المقترح للأسرة الجاهزة','reserveMin','number')+field('عتبة الضغط التشغيلي (%)','threshold','number')+'</div><div class="toolbar" style="margin-top:12px">'+btn('حفظ الإعدادات','saveSettings()','primary')+'</div>')+panel('إدارة البيانات التوضيحية','<div class="toolbar">'+btn('تصدير نسخة JSON','exportJson()')+btn('استيراد نسخة JSON','importJson()')+btn('تجهيز سيناريو المناقشة','prepareAcademicDemo()','primary')+btn('إعادة ضبط التجربة','resetDemo()','danger')+'</div>'+note('تُحفظ البيانات في SQLite. صدّر نسخة JSON قبل استبدال بيانات العرض.'))+panel('سجل التدقيق التوضيحي','<label for="auditSearch">بحث في سجل العمليات</label><input id="auditSearch" type="search" placeholder="ابحث بالمستخدم أو العملية أو السرير" data-input="filterAuditRows(this.value)" style="width:100%;margin:10px 0 14px">'+'<div id="academicAuditTable">'+table(['الوقت','الدور التوضيحي','العملية','التفاصيل'],db.logs.slice(0,500).map(l=>tr([stamp(l.time),esc(l.actor),esc(ui(l.action)),esc(l.detail)])))+'</div>')}
if(page==='dashboard')html+=requestFlow()+(demoCan('resetDemo')?validationPanel():'');if(page==='reports')html+=reportCharts();if(page==='requests')html=requestFlow()+html;document.getElementById('content').innerHTML=html+rolePanel();translateInterface(document.getElementById('content'));if(page==='users')bindUsers();if(page==='beds')drawBeds();if(page==='requests'){const q=document.getElementById('requestSearch'),s=document.getElementById('requestStatus');if(q)q.value=requestSearchValue;if(s)s.value=requestStatusValue;filterRequestCards()}bindInlineActions();bindDashboardFilters();bindPortalActions();if(page==='reports')document.querySelectorAll('[data-report-target]').forEach(b=>b.addEventListener('click',()=>openReportKpi(b.dataset.reportTarget,b.dataset.reportFilter)));if(page==='settings'){for(const k of ['hospital','actor','reserveMin','threshold'])document.querySelector('[name="'+k+'"]').value=db.settings[k]}}
function bindDashboardFilters() {
  const focusKpi = filter => document.querySelector('[data-dashboard-filter="'+filter+'"]')?.focus();
  document.querySelectorAll('[data-dashboard-filter]').forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.dashboardFilter;
    dashboardBedFilter = dashboardBedFilter === filter ? '' : filter;
    render();
    focusKpi(filter);
  }));
  document.getElementById('clearDashboardFilter')?.addEventListener('click', () => {
    const filter = dashboardBedFilter;
    dashboardBedFilter = '';
    render();
    focusKpi(filter);
  });
  document.querySelectorAll('.dashboard-bed-open').forEach(button => button.addEventListener('click', () => {
    page = 'beds';
    render();
    const input = document.getElementById('bedSearch');
    input.value = button.dataset.bedId;
    drawBeds();
    input.focus();
  }));
}
function isRedCrescent(r){return r?.source==='الهلال الأحمر السعودي'}
function showRequestTimeline(key){const r=db.requests.find(x=>x.id===key);if(!r)return;const events=[{time:r.receivedAt||'',action:'إنشاء الطلب',actor:r.source},...(r.timeline||[])];document.getElementById('actionTitle').textContent=ui('سجل الطلب')+' '+r.id;document.getElementById('actionOptions').innerHTML=events.map(e=>'<div class="timeline-event"><b>'+esc(ui(e.action))+'</b><small>'+esc(e.time?stamp(e.time):'غير محدد')+' · '+esc(e.actor||'')+'</small></div>').join('');const d=document.getElementById('actionDialog');document.getElementById('actionCancel').onclick=()=>d.close();d.oncancel=null;d.showModal()}
function bindInlineActions(){document.querySelectorAll('.inline-ack').forEach(b=>b.addEventListener('click',()=>ackAlert(b.dataset.alertId)));document.getElementById('ackAllInline')?.addEventListener('click',ackAll);document.querySelectorAll('.inline-accept').forEach(b=>b.addEventListener('click',()=>acceptRequestInline(b.dataset.requestId)));document.querySelectorAll('.inline-reject').forEach(b=>b.addEventListener('click',()=>rejectRequest(b.dataset.requestId)));document.querySelectorAll('.request-timeline-button').forEach(b=>b.addEventListener('click',()=>showRequestTimeline(b.dataset.requestId)))}
function filterRequestCards(){const q=(document.getElementById('requestSearch')?.value||'').trim().toLowerCase(),s=document.getElementById('requestStatus')?.value||'';requestSearchValue=q;requestStatusValue=s;document.querySelectorAll('.request-card').forEach(e=>{const id=e.querySelector('.request-top b')?.textContent;const r=db.requests.find(x=>x.id===id);e.hidden=!!((q&&!([r?.patient,r?.id,r?.source,r?.fromHospital,r?.destinationClinic].join(' ').toLowerCase().includes(q)))||(s&&r?.status!==s))});
document.getElementById('requestEmpty')?.classList.toggle('hidden', !!document.querySelector('.request-card:not([hidden])'));
}
let pageBeforeAlerts='dashboard';
function toggleAlertPage(){
 if(page==='alerts'){
  go(pageBeforeAlerts==='alerts'?'dashboard':pageBeforeAlerts);
 }else{
  pageBeforeAlerts=page;
  go('alerts');
 }
}
function go(k){
  if(!account?.views.includes(k)) return;
  if(k!=='requests'){requestSearchValue='';requestStatusValue=''}
  page=k;
  mobileSidebarOpen=false;
  applySidebar();
  render();
  window.scrollTo(0,0);
  document.getElementById('content').focus({preventScroll:true});
}
function drawBeds() {
  const el = document.getElementById('bedTable');
  if (!el) return;
  const department = document.getElementById('filterDept').value;
  const term = document.getElementById('bedSearch').value.trim().toLowerCase();
  const state = document.getElementById('filterState').value;
  const beds = db.beds.filter(b => (!department || b.dept === department) &&
    (!state || b.status === state) && (!term || b.id.toLowerCase().includes(term)));
  const states = ['ready','occupied','reserved','cleaning','maintenance'];
  const summary = states.map(status => '<span>'+esc(ui(labels[status]))+': <b>'+
    beds.filter(b => b.status === status).length+'</b></span>').join('');
  const canManage = demoCan('manageBed');
  const cards = beds.map(b => {
    const key = attr(b.id);
    const checks = [
      ui(b.clean ? 'النظافة مكتملة' : 'النظافة غير مكتملة'),
      ui(b.equipment ? 'المعدات متوفرة' : 'المعدات ناقصة')
    ];
    return '<article class="bed-card"'+bedState(b.status)+'>'+
      '<div class="bed-card-head"><strong><bdi>'+esc(b.id)+'</bdi></strong>'+pill(b.status)+'</div>'+
      '<div class="bed-meta"><bdi>'+esc(ui(b.dept))+'</bdi>'+ (ui(b.dept)===ui(b.type)?'':' · <bdi>'+esc(ui(b.type))+'</bdi>')+'</div>'+
      '<div class="bed-checks">'+checks.map(check=>'<span>'+esc(check)+'</span>').join('')+'</div>'+
      '<div class="bed-actions"><button type="button" class="secondary bed-detail-button" data-bed-id="'+key+
      '" aria-label="'+attr(ui('تفاصيل السرير')+' '+b.id)+'">'+ui('التفاصيل')+'</button>'+
      (canManage?'<button type="button" class="primary bed-manage-button" data-bed-id="'+key+
      '" aria-label="'+attr(ui('إدارة السرير')+' '+b.id)+'">'+ui('إدارة السرير')+'</button>':'')+'</div></article>';
  }).join('');
  document.getElementById('bedResultCount').textContent = ui('الأسرة المعروضة')+': '+beds.length;
  el.innerHTML = '<div class="bed-summary">'+summary+'</div>'+
    (cards ? '<div class="bed-grid">'+cards+'</div>' :
      '<div class="notice">'+ui('لا توجد أسرة تطابق الفلاتر الحالية')+
      ' <button type="button" class="secondary" id="clearBedFilters">'+ui('إعادة ضبط الفلاتر')+'</button></div>');
  document.getElementById('clearBedFilters')?.addEventListener('click', () => {
    for (const id of ['bedSearch','filterDept','filterState']) document.getElementById(id).value = '';
    drawBeds();
    document.getElementById('bedSearch').focus();
  });
  el.querySelectorAll('.bed-detail-button').forEach(button =>
    button.addEventListener('click', () => showBedDetails(button)));
  el.querySelectorAll('.bed-manage-button').forEach(button =>
    button.addEventListener('click', () => manageBed(button.dataset.bedId)));
}
function showBedDetails(button) {
  const bed = db.beds.find(b => b.id === button.dataset.bedId);
  if (!bed) return;
  const dialog = document.getElementById('bedDetails');
  const card = button.closest('.bed-card');
  document.getElementById('bedDetailsTitle').textContent = ui('تفاصيل السرير')+' '+bed.id;
  document.getElementById('bedDetailsFields').innerHTML = [
    ['القسم',bed.dept], ['نوع الرعاية',bed.type], ['الحالة',labels[bed.status]],
    ['النظافة',bed.clean?'مكتمل':'غير مكتمل'], ['المعدات',bed.equipment?'متوفرة':'ناقصة']
  ].map(([label,value])=>'<dt>'+esc(ui(label))+'</dt><dd><bdi>'+esc(ui(value))+'</bdi></dd>').join('');
  card.classList.add('is-selected');
  dialog.addEventListener('close', () => {
    card.classList.remove('is-selected');
    button.focus();
  }, {once:true});
  dialog.showModal();
}

function addBed(){if(!demoCan('addBed'))return alert(ui('لا تملك صلاحية تنفيذ الإجراء'));showForm('إضافة سرير',field('رقم السرير','id')+field('القسم','dept')+field('نوع الرعاية','type','select',[['تنويم','تنويم'],['عناية مركزة','عناية مركزة'],['ملاحظة','ملاحظة'],['أطفال','أطفال'],['عزل','عزل']]),v=>command('addBed',v))}
function addRequest(){if(!demoCan('addRequest'))return alert('الإجراء غير متاح لهذا الدور');showForm('طلب استقبال مريض',field('اسم المريض','patient')+field('رقم الهوية (10 أرقام)','identity')+field('مصدر الطلب','source','select',[['الطوارئ','الطوارئ'],['قسم داخلي','قسم داخلي'],['مستشفى آخر','مستشفى آخر'],['الهلال الأحمر السعودي','الهلال الأحمر السعودي']])+field('اسم المستشفى المُحوِّل','fromHospital','text',[],false)+field('العيادة أو القسم المحوّل إليه','destinationClinic','text',[],false)+field('سبب الحالة أو البلاغ','caseReason','text',[],false)+field('وقت الوصول المتوقع','eta','datetime-local',[],false)+field('نوع الرعاية','care','select',[['تنويم','تنويم'],['عناية مركزة','عناية مركزة'],['ملاحظة','ملاحظة'],['أطفال','أطفال'],['عزل','عزل']])+field('الأولوية','priority','select',[['عادي','عادي'],['عاجل','عاجل'],['حرج','حرج']]),v=>command('addRequest',v))}
function addEquipment(){if(!demoCan('addEquipment'))return alert(ui('لا تملك صلاحية تنفيذ الإجراء'));showForm('إضافة جهاز طبي توضيحي',field('معرف الجهاز','id')+field('اسم الجهاز','name')+field('القسم','dept')+field('السرير المرتبط (اختياري)','bed','text',[],false),v=>command('addEquipment',v))}
function addTransfer(){if(!demoCan('addTransfer'))return alert(ui('لا تملك صلاحية تنفيذ الإجراء'));showForm('طلب تحويل خارجي توضيحي',field('جهة الاستقبال (اسم افتراضي)','target')+field('نوع الرعاية','care','select',[['تنويم','تنويم'],['عناية مركزة','عناية مركزة'],['ملاحظة','ملاحظة'],['أطفال','أطفال']])+field('الأولوية','priority','select',[['عادي','عادي'],['عاجل','عاجل'],['حرج','حرج']])+field('رقم طلب الاستقبال المرتبط (اختياري)','requestId','text',[],false)+field('مرجع حالة توضيحي (دون بيانات شخصية)','reference','text',[],false),v=>command('addTransfer',v))}
function addRecovery(){if(!demoCan('addRecovery'))return alert(ui('لا تملك صلاحية تنفيذ الإجراء'));showForm('توثيق عملية ورقية بعد الانقطاع',field('الوقت الفعلي','happened','datetime-local')+field('نوع العملية','type','select',[['دخول','دخول'],['خروج','خروج'],['نقل','نقل'],['تنظيف','تنظيف'],['حجز','حجز'],['صيانة','صيانة']])+field('رقم السرير','bed')+field('وصف دون بيانات شخصية','description','textarea'),v=>command('addRecovery',v))}
function csvDownload(name,rows){let csv='\ufeff'+rows.map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"').join(',')).join('\r\n');download(name,csv,'text/csv;charset=utf-8')}
function download(name,body,mime){let u=URL.createObjectURL(new Blob([body],{type:mime})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportBeds(){csvDownload('hospital-beds.csv',[['القسم','السرير','النوع','الحالة','النظافة','التجهيزات'],...db.beds.map(b=>[b.dept,b.id,b.type,labels[b.status],b.clean,b.equipment])])}
function exportAudit(){csvDownload('hospital-audit.csv',[['الوقت','الدور','العملية','التفاصيل'],...db.logs.map(l=>[l.time,l.actor,l.action,l.detail])])}
function exportJson(){download('hospital-demo-data.json',JSON.stringify(db,null,2),'application/json')}
function filterAuditRows(value){
 const q=String(value||'').trim().toLocaleLowerCase();
 document.querySelectorAll('#academicAuditTable tbody tr').forEach(row=>{row.hidden=!!q&&!row.textContent.toLocaleLowerCase().includes(q)});
}
