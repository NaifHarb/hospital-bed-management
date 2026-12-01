import json
import re
from datetime import datetime, timezone
from uuid import uuid4
from .store import ROOT

CARE = ('تنويم', 'عناية مركزة', 'ملاحظة', 'أطفال', 'عزل')
PRIORITY = ('عادي', 'عاجل', 'حرج')
RED = 'الهلال الأحمر السعودي'
SOURCES = ('الطوارئ', 'قسم داخلي', 'مستشفى آخر', RED)
ACTIVE = ('reserved', 'arrived')
GLOBAL_VIEWS = ('dashboard beds requests operations nursing housekeeping maintenancePortal cleaning equipment transfers alerts reports recovery integrations settings demoGuide').split()
ROLE_ACTIONS = {
    'manager': 'addBed manageBed finishCleaning approveBed addRequest manageRequest allocate addEquipment editEquipment addTransfer manageTransfer ackAlert ackAll addRecovery approveRecovery saveSettings resetDemo importJson users',
    'tech': 'addEquipment editEquipment addTransfer manageTransfer ackAlert ackAll addRecovery approveRecovery importJson',
    'coord': 'addRequest manageRequest allocate addTransfer manageTransfer ackAlert ackAll',
    'nurse': 'nurseArrival nurseDischarge',
    'cleaner': 'cleaningAction',
    'maintenance': 'finishCleaning approveBed addEquipment editEquipment ackAlert ackAll maintenanceAction',
}
ROLE_VIEWS = {
    'manager': GLOBAL_VIEWS + ['users'],
    'tech': GLOBAL_VIEWS,
    'coord': 'dashboard beds requests transfers alerts reports'.split(),
    'nurse': ['nursing'],
    'cleaner': ['housekeeping'],
    'maintenance': 'maintenancePortal cleaning equipment alerts'.split(),
}
TRANSFER_NEXT = {'pending': ('sent', 'closed'), 'sent': ('conditional', 'accepted', 'rejected', 'closed'),
                 'conditional': ('accepted', 'rejected'), 'accepted': ('reserved', 'closed'),
                 'reserved': ('arrived', 'closed')}


class Problem(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def require(condition, message='راجع البيانات المدخلة', status=400):
    if not condition:
        raise Problem(message, status)


def now():
    return datetime.now(timezone.utc).isoformat()


def identifier(prefix=''):
    return prefix + uuid4().hex[:16]


def find(rows, key):
    row = next((item for item in rows if item['id'] == key), None)
    require(row is not None, 'السجل غير موجود', 404)
    return row


def field(data, key, optional=False, choices=None):
    value = data.get(key, '')
    require(isinstance(value, str), f'حقل غير صالح: {key}')
    value = value.strip()
    require((optional or value) and len(value) <= 500 and (choices is None or value in choices),
            f'حقل غير صالح: {key}')
    return value


def record_id(data, key='id'):
    value = field(data, key)
    require(re.fullmatch(r'[\w-]{1,64}', value), 'المعرّف يقبل الحروف والأرقام والشرطة فقط')
    return value


def log(state, user, action, detail='', *, event_type=None):
    entry = dict(id=identifier(), time=now(), actor=user['label'], action=action, detail=detail)
    if event_type is not None:
        entry['eventType'] = event_type
    state['logs'].insert(0, entry)


def notify(state, text, severity='warning', code=None):
    state['alerts'].insert(0, dict(id=identifier(), time=now(), text=text, severity=severity, ack=False, code=code))
    del state['alerts'][150:]


def event(request, user, action):
    request.setdefault('timeline', []).append(dict(time=now(), actor=user['label'], action=action))
    request['timeline'] = request['timeline'][-40:]


def task(state, bed, kind, reason):
    if not any(t['bed'] == bed['id'] and t['kind'] == kind and t['status'] != 'done'
               for t in state['departmentTasks']):
        state['departmentTasks'].insert(0, dict(id=identifier('TASK-'), kind=kind, bed=bed['id'],
            reason=reason, status='pending', createdAt=now(), updatedAt=now(), owner=''))


def finish_tasks(state, bed, kind):
    for item in state['departmentTasks']:
        if item['bed'] == bed['id'] and item['kind'] == kind and item['status'] != 'done':
            item.update(status='done', updatedAt=now())


def enter_cleaning(state, bed, reason):
    bed.update(status='cleaning', clean=False)
    task(state, bed, 'cleaning', reason)


def alert_rules(state):
    beds = state['beds']
    operating = sum(b['status'] != 'maintenance' for b in beds)
    pressure = round(100 * sum(b['status'] == 'occupied' for b in beds) / operating) if operating else 0
    urgent = sum(r['priority'] == 'حرج' and r['status'] in ('pending', 'conditional', 'accepted')
                 for r in state['requests'])
    cleaning = sum(b['status'] == 'cleaning' for b in beds)
    for code, condition, message, severity in (
        ('capacity', pressure >= state['settings']['threshold'], f'ارتفاع الإشغال إلى {pressure}٪', 'critical'),
        ('urgent', urgent, f'توجد {urgent} طلبات حرجة دون سرير مؤكد', 'critical'),
        ('cleaning', cleaning > 2, f'يوجد {cleaning} أسرة قيد التنظيف', 'warning'),
    ):
        previous = next((a for a in state['alerts'] if a.get('code') == code), None)
        if condition and (not previous or (previous['ack'] and
                (datetime.now(timezone.utc) - datetime.fromisoformat(previous['time'])).total_seconds() >= 1800)):
            notify(state, message, severity, code)


def seed(mode='base'):
    state = json.loads((ROOT / 'data/demo.json').read_text())
    state['settings']['hospital'] = 'مستشفى حايل العام'
    state['departmentTasks'] = []
    for request in state['requests']:
        request['receivedAt'] = now()
    if mode == 'surgery':
        bed = find(state['beds'], 'SUR-203')
        state['requests'] = [r for r in state['requests'] if r.get('bed') != bed['id']]
        find(state['requests'], 'REQ-1001').update(status='arrived', bed=bed['id'], care='تنويم')
        find(state['requests'], 'DEMO-002').update(status='pending', bed='', care='تنويم')
        bed.update(status='occupied', clean=False, equipment=True)
    if mode == 'academic':
        bed = next(b for b in state['beds'] if b['status'] == 'ready')
        state['requests'].insert(0, dict(id='DEMO-AMB-001', patient='مريض إسعافي توضيحي', identity='DEMO-AMB-001',
              source=RED, care=bed['type'], priority='حرج', status='pending', bed='', receivedAt=now(), timeline=[]))
    for bed in state['beds']:
        if bed['status'] == 'maintenance' or (bed['status'] == 'cleaning' and not bed['clean']):
            task(state, bed, bed['status'], 'مهمة تشغيلية')
    alert_rules(state)
    return state


def check_state(state):
    beds = {b['id']: b for b in state['beds']}
    assigned = {}
    active_identities = set()
    for request in state['requests']:
        if request['status'] not in ('closed', 'rejected'):
            require(request['identity'] not in active_identities, 'يوجد طلب نشط لنفس الهوية', 409)
            active_identities.add(request['identity'])
        if request['status'] in ACTIVE:
            key = request.get('bed')
            require(key in beds and key not in assigned, 'تعارض حجز السرير', 409)
            assigned[key] = 'reserved' if request['status'] == 'reserved' else 'occupied'
    for bed in beds.values():
        require(bed['status'] == assigned[bed['id']] if bed['id'] in assigned else bed['status'] not in ACTIVE + ('occupied',),
                'تعارض حالة السرير والطلب', 409)
        if bed['status'] == 'ready':
            require(bed['clean'] and bed['equipment'], 'السرير غير جاهز', 409)
        if bed['status'] == 'occupied':
            require(not bed['clean'], 'لا يمكن اعتماد نظافة سرير مشغول', 409)


def free_bed(state, bed):
    if bed['clean'] and bed['equipment']:
        bed['status'] = 'ready'
    else:
        enter_cleaning(state, bed, 'مراجعة بعد إلغاء الحجز')


def request_step(state, user, request, step):
    previous = request['status']
    allowed = {'pending': ('accepted', 'conditional', 'rejected'), 'conditional': ('accepted', 'rejected'),
               'accepted': ('closed',), 'reserved': ('arrived', 'cancel'), 'arrived': ('closed',)}
    require(step in allowed.get(previous, ()), 'تغيرت حالة الطلب', 409)
    bed = find(state['beds'], request['bed']) if previous in ACTIVE else None
    event_type = None
    if step == 'accepted' and request['source'] == RED:
        bed = next((b for b in state['beds'] if b['status'] == 'ready' and b['type'] == request['care']), None)
        require(bed is not None, 'لا يوجد سرير جاهز ومناسب لهذا الطلب الإسعافي', 409)
        bed.update(status='occupied', clean=False)
        request.update(status='arrived', bed=bed['id'])
        event_type = 'arrival'
        notify(state, 'تم إشغال السرير '+bed['id']+' للطلب الإسعافي '+request['id'])
    elif step == 'arrived':
        event_type = 'arrival'
        bed.update(status='occupied', clean=False)
        request['status'] = step
    elif step == 'cancel':
        free_bed(state, bed)
        request.update(status='accepted', bed='')
    elif step == 'closed' and bed:
        event_type = 'discharge'
        enter_cleaning(state, bed, 'خروج مريض')
        request.update(status='closed', bed='')
        notify(state, 'مهمة تنظيف جديدة للسرير '+bed['id'])
    else:
        request['status'] = step
    action = {'accepted':'قبول الطلب','conditional':'قبول مشروط','rejected':'رفض الطلب','arrived':'تأكيد الوصول',
              'closed':'إغلاق الطلب','cancel':'إلغاء الحجز'}[step]
    event(request, user, action)
    log(state, user, action, request['id'], event_type=event_type)


def add_request(state, user, data, simulation=False):
    if simulation:
        reason = field(data, 'reason')
        care = 'عناية مركزة' if reason in ('حالة قلبية', 'فقدان وعي') else 'ملاحظة'
        data = dict(patient='حالة إسعافية', identity='9'+str(uuid4().int)[:9], source=RED,
                    caseReason=reason+' '+field(data, 'details', True)[:120], care=care,
                    priority='حرج' if care == 'عناية مركزة' else 'عاجل',
                    destinationClinic='العناية المركزة' if care == 'عناية مركزة' else 'قسم الطوارئ')
    request = {key: field(data, key, True) for key in ('fromHospital','destinationClinic','caseReason','eta')}
    request.update(id=identifier('SRC-' if simulation else 'REQ-'), patient=field(data,'patient'),
        identity=field(data,'identity'), source=field(data,'source',choices=SOURCES),
        care=field(data,'care',choices=CARE), priority=field(data,'priority',choices=PRIORITY),
        status='pending', bed='', receivedAt=now(), timeline=[])
    require(re.fullmatch(r'[0-9]{10}', request['identity']), 'أدخل 10 أرقام للهوية')
    require(request['source'] != RED or request['caseReason'], 'أدخل سبب الحالة')
    require(request['source'] != 'مستشفى آخر' or request['fromHospital'] and request['destinationClinic'],
            'أدخل المستشفى المُحوِّل والعيادة المستقبلة')
    state['requests'].insert(0, request)
    log(state, user, 'إنشاء طلب استقبال', request['id'])
    notify(state, 'طلب استقبال جديد '+request['id'], 'critical' if request['priority']=='حرج' else 'warning')


def bed_operation(state, user, action, data):
    if action == 'addBed':
        bed = dict(id=record_id(data), dept=field(data,'dept'), type=field(data,'type',choices=CARE),
                   status='cleaning', clean=False, equipment=True)
        state['beds'].append(bed)
        task(state, bed, 'cleaning', 'سرير جديد ينتظر التنظيف')
        log(state, user, 'إضافة سرير', bed['id'])
        return
    bed = find(state['beds'], data.get('id'))
    status = bed['status']
    step = data.get('step')
    if action in ('nurseArrival','nurseDischarge') or (action == 'manageBed' and step in ('discharge','cancel')):
        if user['role'] == 'nurse':
            require(user['department'] == bed['dept'], 'السرير خارج قسم الحساب', 403)
        expected = 'reserved' if action == 'nurseArrival' or step == 'cancel' else 'occupied'
        require(status == expected, 'تغيرت حالة السرير', 409)
        request = next(r for r in state['requests'] if r.get('bed') == bed['id'] and r['status'] in ACTIVE)
        request_step(state, user, request, 'arrived' if action == 'nurseArrival' else 'cancel' if step == 'cancel' else 'closed')
        return
    if action == 'approveBed':
        require(status == 'cleaning' and bed['clean'] and bed['equipment'], 'يجب اكتمال التنظيف والتجهيزات', 409)
        bed['status'] = 'ready'
        message = 'اعتماد جاهزية سرير'
    elif action == 'finishCleaning' or (action == 'manageBed' and step == 'finishCleaning'):
        require(status == 'cleaning' and not bed['clean'], 'السرير لا ينتظر التنظيف', 409)
        bed['clean'] = True
        finish_tasks(state, bed, 'cleaning')
        message = 'اكتمال تنظيف'
        notify(state, bed['id']+' ينتظر اعتماد الجاهزية')
    elif action == 'manageBed' and step == 'clean':
        require(status == 'ready', 'تغيرت حالة السرير', 409)
        enter_cleaning(state, bed, 'إلغاء الجاهزية للتنظيف')
        message = 'إلغاء الجاهزية للتنظيف'
    elif action in ('manageBed', 'maintenanceAction') and step == 'maintain':
        require(status in ('ready','cleaning','maintenance'), 'السرير مشغول أو محجوز', 409)
        finish_tasks(state, bed, 'cleaning')
        bed.update(status='maintenance', equipment=False)
        task(state, bed, 'maintenance', 'بلاغ فحص وتجهيز')
        message = 'فتح بلاغ صيانة'
        notify(state, 'خرج السرير '+bed['id']+' من الخدمة')
    elif action == 'manageBed' and step == 'finishMaintenance':
        require(status == 'maintenance', 'تغيرت حالة السرير', 409)
        finish_tasks(state, bed, 'maintenance')
        bed['equipment'] = True
        enter_cleaning(state, bed, 'تنظيف بعد الصيانة')
        message = 'إغلاق بلاغ الصيانة'
    else:
        raise Problem('إجراء غير صالح')
    log(state, user, message, bed['id'])


def process_task(state, user, kind, data):
    item = find(state['departmentTasks'], data.get('task'))
    bed = find(state['beds'], item['bed'])
    require(item['kind'] == kind and item['bed'] == data.get('id'), 'المهمة خارج نطاق الصلاحية', 403)
    require(bed['status'] == kind and item['status'] in ('pending','working'), 'تغيرت حالة المهمة', 409)
    if item['status'] == 'pending':
        item.update(status='working', owner=user['label'])
        message = 'بدء تنظيف سرير' if kind == 'cleaning' else 'بدء معالجة بلاغ صيانة'
    else:
        item['status'] = 'done'
        if kind == 'cleaning':
            bed['clean'] = True
            message = 'اكتمال تنظيف سرير'
            notify(state, bed['id']+' ينتظر اعتماد الجاهزية')
        else:
            bed['equipment'] = True
            enter_cleaning(state, bed, 'تنظيف بعد الصيانة')
            message = 'إغلاق بلاغ الصيانة'
    item['updatedAt'] = now()
    log(state, user, message, bed['id'])


def equipment_operation(state, user, action, data):
    dest = field(data,'bed',True)
    new_bed = find(state['beds'], dest) if dest else None
    if action == 'addEquipment':
        item = dict(id=record_id(data), name=field(data,'name'), dept=new_bed['dept'] if new_bed else field(data,'dept'),
                    bed=dest, status='ready')
        state['equipment'].append(item)
        log(state, user, 'إضافة جهاز', item['id'])
        return
    item = find(state['equipment'], data.get('id'))
    old = item.get('bed')
    status = field(data,'status',choices=('جاهز','مستخدم','صيانة'))
    item.update(status=status, bed=dest, dept=new_bed['dept'] if new_bed else item['dept'])
    for key in {old, dest} - {'', None}:
        bed = find(state['beds'], key)
        if (key == dest and status == 'صيانة') or (key == old and old != dest):
            bed['equipment'] = False
            if bed['status'] == 'ready':
                bed['status'] = 'maintenance'
                task(state, bed, 'maintenance', 'مراجعة تجهيزات السرير')
                notify(state, 'تعطلت تجهيزات السرير '+key, 'critical')
        elif key == dest and status == 'جاهز':
            bed['equipment'] = True
    log(state, user, 'تحديث جهاز طبي', item['id'])


def other_operation(state, user, action, data):
    if action == 'addTransfer':
        linked_id = field(data,'requestId',True)
        linked = find(state['requests'], linked_id) if linked_id else None
        require(not linked or not linked.get('transferId'), 'الطلب مرتبط بتحويل سابق', 409)
        item = dict(id=identifier('TR-'), target=field(data,'target'), care=field(data,'care',choices=CARE),
                    priority=field(data,'priority',choices=PRIORITY), requestId=linked_id,
                    reference=field(data,'reference',True), status='pending')
        state['transfers'].append(item)
        if linked:
            linked['transferId'] = item['id']
            event(linked, user, 'إنشاء تحويل '+item['id'])
        log(state, user, 'إنشاء تحويل توضيحي', item['id'])
    elif action == 'manageTransfer':
        item = find(state['transfers'], data.get('id'))
        require(data.get('step') in TRANSFER_NEXT.get(item['status'], ()), 'تغيرت حالة التحويل', 409)
        item['status'] = data['step']
        if item.get('requestId'):
            event(find(state['requests'], item['requestId']), user, 'تحديث التحويل '+item['id'])
        log(state, user, 'تحديث تحويل توضيحي', item['id'])
    elif action in ('ackAlert','ackAll'):
        items = [find(state['alerts'], data.get('id'))] if action == 'ackAlert' else state['alerts']
        for item in items:
            item['ack'] = True
        log(state, user, 'إقرار الإشعارات', data.get('id',''))
    elif action == 'addRecovery':
        item = {key: field(data,key) for key in ('happened','type','bed','description')}
        find(state['beds'], item['bed'])
        require(item['type'] in ('دخول','خروج','نقل','تنظيف','حجز','صيانة'), 'نوع العملية غير صالح')
        try:
            datetime.fromisoformat(item['happened'])
        except ValueError:
            raise Problem('الوقت غير صالح') from None
        item.update(id=identifier(), status='pending')
        state['recovery'].append(item)
        notify(state, 'توجد عملية ورقية تنتظر المطابقة للسرير '+item['bed'])
        log(state, user, 'توثيق عملية ورقية للمطابقة', item['bed'])
    elif action == 'approveRecovery':
        item = find(state['recovery'], data.get('id'))
        require(item['status'] == 'pending', 'تمت مراجعة المطابقة', 409)
        item['status'] = 'approved'
        log(state, user, 'اعتماد مطابقة ورقية', item['bed'])
    elif action == 'saveSettings':
        state['settings'] = parse_settings(data)
        log(state, user, 'تغيير الإعدادات', state['settings']['hospital'])
    else:
        raise Problem('إجراء غير صالح')


def parse_settings(data):
    settings = {key: field(data,key) for key in ('hospital','actor')}
    for name, low in (('threshold',1),('reserveMin',0)):
        value = str(data.get(name,''))
        require(value.isascii() and value.isdecimal() and low <= int(value) <= 100, 'راجع قيم الحدود')
        settings[name] = int(value)
    return settings


def import_state(data, previous):
    require(isinstance(data.get('settings'), dict), 'صيغة النسخة الاحتياطية غير صالحة')
    state = {'settings': parse_settings(data['settings']), 'revision': previous['revision'], 'logs': previous['logs']}
    required = {
        'beds': ('id','dept','type','status','clean','equipment'),
        'requests': ('id','patient','identity','source','care','priority','status'),
        'equipment': ('id','name','dept','status'),
        'transfers': ('id','target','status','care','priority'),
        'alerts': ('id','time','text','severity','ack'),
        'recovery': ('id','happened','type','bed','description','status'),
        'departmentTasks': ('id','kind','bed','status','createdAt','updatedAt'),
    }
    for key, fields in required.items():
        rows = data.get(key, []) if key != 'beds' else data.get(key)
        require(isinstance(rows, list) and len(rows) <= 5000, 'صيغة النسخة الاحتياطية غير صالحة')
        seen = set()
        for row in rows:
            require(isinstance(row, dict) and all(f in row for f in fields), 'حقل مفقود في النسخة الاحتياطية')
            value = record_id(row)
            require(value not in seen, 'معرّف مكرر في النسخة الاحتياطية')
            seen.add(value)
            for name, val in row.items():
                if name == 'timeline':
                    require(isinstance(val,list) and all(isinstance(e,dict) and all(isinstance(v,str) for v in e.values())
                            for e in val), 'سجل طلب غير صالح')
                elif name in ('clean','equipment','ack'):
                    require(type(val) is bool, 'قيمة منطقية غير صالحة')
                else:
                    require(isinstance(val,str) or (val is None and name in ('bed','code')),
                            'قيمة غير صالحة في النسخة الاحتياطية')
            if key == 'alerts' and row.get('code'):
                try:
                    stamp = datetime.fromisoformat(row['time'])
                    require(stamp.tzinfo is not None, 'وقت الإشعار غير صالح')
                except ValueError:
                    raise Problem('وقت الإشعار غير صالح') from None
        state[key] = rows
    for key, member in (('equipment','bed'),('recovery','bed'),('departmentTasks','bed')):
        for row in state[key]:
            if row.get(member):
                find(state['beds'], row[member])
    for row in state['transfers']:
        if row.get('requestId'):
            find(state['requests'], row['requestId'])
    for bed in state['beds']:
        if bed['status'] == 'maintenance' or (bed['status'] == 'cleaning' and not bed['clean']):
            task(state, bed, bed['status'], 'مهمة تشغيلية')
    return state


def execute(state, user, action, data):
    permission = 'addRequest' if action == 'simulateRedCrescent' else action
    require(permission in ROLE_ACTIONS[user['role']].split(), 'لا تملك صلاحية تنفيذ الإجراء', 403)
    if action == 'resetDemo':
        mode = field(data,'mode',choices=('base','academic','surgery'))
        require(data.get('confirmed') is True, 'التأكيد مطلوب')
        replacement = seed(mode)
        replacement.update(revision=state['revision'], logs=state['logs'])
        state = replacement
        log(state, user, 'تهيئة بيانات العرض', mode)
    elif action == 'importJson':
        require(data.get('confirmed') is True and isinstance(data.get('backup'),dict), 'التأكيد مطلوب')
        state = import_state(data['backup'], state)
        log(state, user, 'استيراد بيانات العرض')
    elif action in ('addBed','manageBed','finishCleaning','approveBed','nurseArrival','nurseDischarge') or (
            action == 'maintenanceAction' and data.get('step') == 'maintain'):
        bed_operation(state, user, action, data)
    elif action in ('cleaningAction','maintenanceAction'):
        process_task(state, user, 'cleaning' if action == 'cleaningAction' else 'maintenance', data)
    elif action in ('addRequest','simulateRedCrescent'):
        add_request(state, user, data, action == 'simulateRedCrescent')
    elif action == 'manageRequest':
        request_step(state, user, find(state['requests'], data.get('id')), field(data,'step'))
    elif action == 'allocate':
        request = find(state['requests'], data.get('id'))
        bed = find(state['beds'], data.get('bed'))
        require(request['status'] in ('accepted','reserved') and bed['status'] == 'ready' and
                bed['clean'] and bed['equipment'] and bed['type'] == request['care'],
                'السرير غير متاح أو غير مناسب', 409)
        ready = sum(b['status'] == 'ready' for b in state['beds'])
        require(ready > state['settings']['reserveMin'] or data.get('reserveOverride') is True,
                'يجب تأكيد استخدام الاحتياطي', 409)
        if request['status'] == 'reserved':
            free_bed(state, find(state['beds'], request['bed']))
        bed['status'] = 'reserved'
        request.update(status='reserved', bed=bed['id'])
        event(request, user, 'حجز السرير '+bed['id'])
        log(state, user, 'حجز سرير', request['id']+' ← '+bed['id'], event_type='reservation')
    elif action in ('addEquipment','editEquipment'):
        equipment_operation(state, user, action, data)
    else:
        other_operation(state, user, action, data)
    check_state(state)
    alert_rules(state)
    return state
