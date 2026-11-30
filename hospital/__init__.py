import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from datetime import timedelta
from pathlib import Path
from flask import Flask, g, jsonify, render_template, request, session
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from .domain import ROLE_ACTIONS, ROLE_VIEWS, Problem, check_state, execute, field, log, require, seed
from .store import ROOT, load, save, transaction


def public_user(user):
    return {key: user[key] for key in ('username','label','role','department','active')}


def get_user(conn, username):
    return conn.execute('SELECT * FROM users WHERE username=?', (username,)).fetchone()


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def authenticated(conn):
    token = session.get('token')
    user = None
    if token:
        user = conn.execute('''SELECT users.* FROM authenticated_sessions
            JOIN users USING(username) WHERE token_hash=? AND expires>?''',
            (token_hash(token), int(time.time()))).fetchone()
    if not user or not user['active'] or user['version'] != session.get('version'):
        raise Problem('سجّل الدخول للمتابعة', 401)
    return user


def projection(state, user):
    role = user['role']
    if role in ('manager', 'tech'):
        return state
    if role == 'nurse':
        beds = [b for b in state['beds'] if b['dept'] == user['department']]
        ids = {b['id'] for b in beds}
        requests = [{k: r[k] for k in ('id','patient','status','bed','care') if k in r}
                    for r in state['requests'] if r.get('bed') in ids and r['status'] in ('arrived','reserved')]
        tasks = [t for t in state['departmentTasks'] if t['bed'] in ids]
        return dict(state, beds=beds, requests=requests, logs=[], alerts=[], equipment=[], transfers=[],
                    recovery=[], departmentTasks=tasks)
    allowed = {
        'coord': ('beds','requests','transfers','alerts'),
        'cleaner': ('beds','departmentTasks'),
        'maintenance': ('beds','departmentTasks','equipment','alerts'),
    }[role]
    data = {key: value if key in allowed or key in ('settings','revision') else [] for key, value in state.items()}
    if 'departmentTasks' in allowed:
        kind = 'cleaning' if role == 'cleaner' else 'maintenance'
        data['departmentTasks'] = [t for t in data['departmentTasks'] if t['kind'] == kind]
    return data


def envelope(conn, user, state=None):
    state = state if state is not None else load(conn)
    identity = dict(public_user(user), dept=user['department'], actions=ROLE_ACTIONS[user['role']].split(),
                    views=ROLE_VIEWS[user['role']])
    result = dict(account=identity, state=projection(state,user), csrf=session['csrf'])
    if user['role'] == 'manager':
        result['users'] = [public_user(row) for row in conn.execute('SELECT * FROM users ORDER BY username')]
    return result


def change_user(conn, actor, state, data):
    require(actor['role'] == 'manager', 'إدارة المستخدمين لمدير الأسرة', 403)
    username = field(data,'username').lower()
    require(re.fullmatch(r'[a-z0-9_.-]{3,48}', username), 'استخدم 3 إلى 48 حرفاً لاتينياً أو رقماً لاسم المستخدم')
    label = field(data,'label')
    role = field(data,'role',choices=ROLE_ACTIONS)
    dept = field(data,'department',True) if role == 'nurse' else ''
    require(role != 'nurse' or dept in {b['dept'] for b in state['beds']}, 'اختر قسماً موجوداً للتمريض')
    active = data.get('active')
    require(type(active) is bool, 'حالة الحساب غير صالحة')
    old = get_user(conn, username)
    password = data.get('password','')
    require(isinstance(password,str) and (old or password) and (not password or 12 <= len(password) <= 128),
            'كلمة المرور من 12 إلى 128 حرفاً')
    require(actor['username'] != username or (active and role == 'manager'), 'احتفظ بصلاحيات حسابك الحالي')
    password_hash = generate_password_hash(password) if password else old['password_hash']
    conn.execute('''INSERT INTO users(username,password_hash,label,role,department,active) VALUES (?,?,?,?,?,?)
        ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash,label=excluded.label,
        role=excluded.role,department=excluded.department,active=excluded.active,version=users.version+1''',
        (username,password_hash,label,role,dept,int(active)))
    if actor['username'] == username:
        conn.execute('DELETE FROM authenticated_sessions WHERE username=? AND token_hash<>?',
                     (username,token_hash(session['token'])))
    else:
        conn.execute('DELETE FROM authenticated_sessions WHERE username=?',(username,))
    log(state,actor,'تحديث حساب مستخدم' if old else 'إنشاء حساب مستخدم',username)


def setup_users(conn, state, password, demo):
    accounts = [('admin','مدير الأسرة','manager','',password)]
    if demo:
        accounts.extend([
            ('tech','المسؤول التقني','tech','','Tech2026'),
            ('coord','تنسيق المرضى','coord','','Coord2026'),
            ('clean','قسم النظافة','cleaner','','Clean2026'),
            ('maint','قسم الصيانة','maintenance','','Maint2026'),
        ])
        known = {'العناية المركزة':'nurse_icu','الجراحة':'nurse_surgery','الأطفال':'nurse_peds'}
        for index, dept in enumerate(dict.fromkeys(b['dept'] for b in state['beds'])):
            accounts.append((known.get(dept,f'nurse_station_{index}'),'تمريض '+dept,'nurse',dept,'Nurse2026'))
    conn.executemany('INSERT INTO users(username,label,role,department,password_hash) VALUES (?,?,?,?,?)',
                     [(u,l,r,d,generate_password_hash(p)) for u,l,r,d,p in accounts])


def create_app(config=None):
    app = Flask(__name__, instance_relative_config=True)
    instance = Path(app.instance_path)
    instance.mkdir(exist_ok=True)
    secret = os.environ.get('HOSPITAL_SECRET')
    if not secret and not (config and config.get('SECRET_KEY')):
        file = instance / 'session.key'
        try:
            with file.open('x', encoding='utf-8') as out:
                out.write(secrets.token_hex(32))
            file.chmod(0o600)
        except FileExistsError:
            pass
        secret = file.read_text().strip()
    app.config.update(SECRET_KEY=secret, DATABASE=instance/'hospital.sqlite3',
                      DEMO=False, ADMIN_PASSWORD=None, MAX_CONTENT_LENGTH=5*1024*1024,
                      SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Strict',
                      SESSION_COOKIE_SECURE=os.getenv('HOSPITAL_SECURE_COOKIE')=='1',
                      PERMANENT_SESSION_LIFETIME=timedelta(hours=8))
    if config:
        app.config.update(config)
    with sqlite3.connect(app.config['DATABASE'], timeout=10) as conn:
        conn.executescript((ROOT/'schema.sql').read_text())
        conn.execute('PRAGMA journal_mode=WAL')
    with app.app_context(), transaction(write=True) as conn:
        if not conn.execute('SELECT 1 FROM settings').fetchone():
            password = app.config['ADMIN_PASSWORD']
            if not password:
                raise RuntimeError('Set an administrator password or run with --demo')
            state = seed()
            check_state(state)
            save(conn,state)
            setup_users(conn,state,password,app.config['DEMO'])

    @app.after_request
    def headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Content-Security-Policy'] = (
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            "frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        if not request.path.startswith('/static/'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    @app.before_request
    def protect():
        if not request.path.startswith('/api/') or request.method != 'POST':
            return
        csrf = request.headers.get('X-CSRF-Token','')
        require(bool(session.get('csrf')) and hmac.compare_digest(csrf,session['csrf']), 'الطلب يحتاج رمز حماية صالح', 403)
        require(request.is_json, 'يلزم طلب JSON', 415)
        g.data = request.get_json()
        require(isinstance(g.data,dict), 'صيغة الطلب غير صالحة')

    @app.errorhandler(Problem)
    def denied(error):
        return jsonify(error=str(error)), error.status

    @app.errorhandler(sqlite3.IntegrityError)
    def conflict(_error):
        return jsonify(error='تعارض أو معرّف مكرر في البيانات'), 409

    @app.errorhandler(HTTPException)
    def http_error(error):
        if request.path.startswith('/api/'):
            return jsonify(error=error.name), error.code
        return error

    @app.get('/')
    def index():
        return render_template('index.html')

    @app.get('/api/session')
    def current_session():
        session.setdefault('csrf',secrets.token_urlsafe(32))
        with transaction() as conn:
            try:
                return jsonify(envelope(conn,authenticated(conn)))
            except Problem:
                return jsonify(account=None,csrf=session['csrf'])

    @app.post('/api/login')
    def login():
        username = field(g.data,'username').lower()
        password = g.data.get('password','')
        require(isinstance(password,str) and 0 < len(password) <= 128, 'كلمة المرور غير صالحة')
        client = request.remote_addr or 'local'
        current = int(time.time())
        with transaction(write=True) as conn:
            conn.execute('DELETE FROM login_attempts WHERE expires <= ?', (current,))
            attempt = conn.execute('SELECT attempts,expires FROM login_attempts WHERE client=?',(client,)).fetchone()
            require(not attempt or attempt['attempts'] < 8, 'تجاوزت حد المحاولات. أعد المحاولة لاحقاً', 429)
            user = get_user(conn,username)
            valid = check_password_hash(user['password_hash'] if user else dummy_hash,password)
            if not user or not valid or not user['active']:
                conn.execute('INSERT INTO login_attempts VALUES (?,1,?) ON CONFLICT(client) DO UPDATE SET attempts=attempts+1',
                             (client,current+300))
                return jsonify(error='اسم المستخدم أو كلمة المرور غير صحيحة'), 401
            conn.execute('DELETE FROM login_attempts WHERE client=?',(client,))
            token = secrets.token_urlsafe(32)
            if session.get('token'):
                conn.execute('DELETE FROM authenticated_sessions WHERE token_hash=?',(token_hash(session['token']),))
            conn.execute('DELETE FROM authenticated_sessions WHERE expires<=?',(current,))
            conn.execute('INSERT INTO authenticated_sessions VALUES (?,?,?)',
                         (token_hash(token),username,current+int(app.permanent_session_lifetime.total_seconds())))
            session.clear()
            session.update(token=token,version=user['version'],csrf=secrets.token_urlsafe(32))
            session.permanent = True
            return jsonify(envelope(conn,user))

    @app.post('/api/logout')
    def logout():
        token = session.get('token')
        if token:
            with transaction(write=True) as conn:
                conn.execute('DELETE FROM authenticated_sessions WHERE token_hash=?',(token_hash(token),))
        session.clear()
        session['csrf'] = secrets.token_urlsafe(32)
        return jsonify(account=None,csrf=session['csrf'])

    @app.post('/api/command')
    def command():
        action = field(g.data,'action')
        data = g.data.get('data')
        require(isinstance(data,dict), 'صيغة الإجراء غير صالحة')
        with transaction(write=True) as conn:
            user = authenticated(conn)
            require(action == 'simulateRedCrescent' or action in ROLE_ACTIONS[user['role']].split(),
                    'لا تملك صلاحية تنفيذ الإجراء', 403)
            state = load(conn)
            require(type(g.data.get('revision')) is int and g.data['revision'] == state['revision'],
                    'تغيرت البيانات في جلسة أخرى. راجع الحالة ثم أعد المحاولة', 409)
            if action == 'users':
                change_user(conn,user,state,data)
                user = get_user(conn,user['username'])
                session['version'] = user['version']
            else:
                state = execute(state,user,action,data)
            save(conn,state)
            state['revision'] += 1
            return jsonify(envelope(conn,user,state))

    dummy_hash = generate_password_hash(secrets.token_urlsafe(32))
    return app
