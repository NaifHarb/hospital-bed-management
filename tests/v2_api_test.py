import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

from hospital import create_app


class HospitalAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.path = Path(cls.temp.name)/'test.sqlite3'
        cls.app = create_app({'TESTING': True,'DATABASE':cls.path,'SECRET_KEY':'test-key',
                              'ADMIN_PASSWORD':'123456','DEMO':True})

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def login(self, user='admin', password='123456'):
        client = self.app.test_client()
        token = client.get('/api/session').json['csrf']
        result = client.post('/api/login',json={'username':user,'password':password},headers={'X-CSRF-Token':token})
        self.assertEqual(result.status_code,200,result.json)
        return client

    def command(self, client, action, data=None, initial=None, status=200):
        current = initial or client.get('/api/session').json
        response = client.post('/api/command',json={'action':action,'data':data or {},'revision':current['state']['revision']},
                               headers={'X-CSRF-Token':current['csrf']})
        self.assertEqual(response.status_code,status,response.json)
        return response.json.get('state')

    def setUp(self):
        self.admin = self.login()
        self.command(self.admin,'resetDemo',{'mode':'base','confirmed':True})

    def test_authentication_and_scopes(self):
        guest = self.app.test_client()
        state = guest.get('/api/session').json
        self.assertIsNone(state['account'])
        self.assertNotIn('state',state)
        req = {'action':'ackAll','data':{},'revision':0}
        self.assertEqual(guest.post('/api/command',json=req).status_code,403)
        self.assertEqual(guest.post('/api/command',json=req,headers={'X-CSRF-Token':state['csrf']}).status_code,401)
        nurse = self.login('nurse_icu','Nurse2026')
        view = nurse.get('/api/session').json
        self.assertTrue(all(b['dept']=='العناية المركزة' for b in view['state']['beds']))
        self.assertTrue(all('identity' not in r for r in view['state']['requests']))
        self.command(nurse,'addBed',status=403)
        self.command(nurse,'nurseDischarge',{'id':'MED-102'},status=403)
        self.assertNotIn('users',view)
        with sqlite3.connect(self.path) as conn:
            hashed, = conn.execute("SELECT password_hash FROM users WHERE username='admin'").fetchone()
        self.assertTrue(hashed.startswith('scrypt:'))
        self.assertNotIn('123456',hashed)
        cookie = nurse.get_cookie(self.app.config['SESSION_COOKIE_NAME']).value
        self.assertEqual(nurse.post('/api/logout',json={},headers={'X-CSRF-Token':view['csrf']}).status_code,200)
        nurse.set_cookie(self.app.config['SESSION_COOKIE_NAME'],cookie)
        self.assertIsNone(nurse.get('/api/session').json['account'])

    def test_two_sessions_cannot_book_one_bed(self):
        manager = self.admin
        coord = self.login('coord','Coord2026')
        self.command(manager,'manageRequest',{'id':'REQ-1001','step':'accepted'})
        self.command(manager,'manageRequest',{'id':'DEMO-002','step':'accepted'})
        clients = [(manager,'REQ-1001'),(coord,'DEMO-002')]
        gate = Barrier(2)
        def reserve(pair):
            client, key = pair
            current = client.get('/api/session').json
            gate.wait(timeout=3)
            return client.post('/api/command',json={'action':'allocate','data':{'id':key,'bed':'MED-101'},'revision':current['state']['revision']},
                               headers={'X-CSRF-Token':current['csrf']}).status_code
        with ThreadPoolExecutor(max_workers=2) as executor:
            self.assertEqual(sorted(executor.map(reserve,clients)),[200,409])
        state = manager.get('/api/session').json['state']
        self.assertEqual(sum(r.get('bed')=='MED-101' and r['status']=='reserved' for r in state['requests']),1)

    def test_surgery_chain_and_role_permissions(self):
        manager = self.admin
        self.command(manager,'resetDemo',{'mode':'surgery','confirmed':True})
        nurse = self.login('nurse_surgery','Nurse2026')
        cleaner = self.login('clean','Clean2026')
        state = self.command(nurse,'nurseDischarge',{'id':'SUR-203'})
        self.assertEqual(next(b for b in state['beds'] if b['id']=='SUR-203')['status'],'cleaning')
        self.command(manager,'approveBed',{'id':'SUR-203'},status=409)
        task = next(t for t in cleaner.get('/api/session').json['state']['departmentTasks'] if t['bed']=='SUR-203')
        for state_name in ('working','done'):
            state = self.command(cleaner,'cleaningAction',{'task':task['id'],'id':'SUR-203'})
            self.assertEqual(next(t for t in state['departmentTasks'] if t['id']==task['id'])['status'],state_name)
        self.command(manager,'approveBed',{'id':'SUR-203'})
        self.command(manager,'manageRequest',{'id':'DEMO-002','step':'accepted'})
        self.command(manager,'allocate',{'id':'DEMO-002','bed':'SUR-203'})
        state = self.command(nurse,'nurseArrival',{'id':'SUR-203'})
        self.assertEqual(next(b for b in state['beds'] if b['id']=='SUR-203')['status'],'occupied')

    def test_report_audit_distinguishes_reservation_arrival_and_discharge(self):
        initial = self.command(self.admin,'resetDemo',{'mode':'surgery','confirmed':True})
        existing = {entry['id'] for entry in initial['logs']}
        nurse = self.login('nurse_surgery','Nurse2026')
        self.command(nurse,'nurseDischarge',{'id':'SUR-203'})
        self.command(nurse,'nurseDischarge',{'id':'SUR-203'},status=409)
        self.command(self.admin,'manageRequest',{'id':'DEMO-002','step':'accepted'})
        self.command(self.admin,'allocate',{'id':'DEMO-002','bed':'MED-101'})
        self.command(self.admin,'allocate',{'id':'DEMO-002','bed':'MED-101'},status=409)

        self.command(self.admin,'finishCleaning',{'id':'SUR-203'})
        self.command(self.admin,'approveBed',{'id':'SUR-203'})
        self.command(self.admin,'allocate',{'id':'DEMO-002','bed':'SUR-203'})
        self.command(nurse,'nurseArrival',{'id':'SUR-203'})
        self.command(nurse,'nurseArrival',{'id':'SUR-203'},status=409)
        self.command(nurse,'nurseDischarge',{'id':'SUR-203'})

        result = self.command(self.admin,'addRequest',dict(
            patient='Synthetic closure',identity='9000000111',source='الطوارئ',
            care='تنويم',priority='عادي'))
        key = result['requests'][0]['id']
        self.command(self.admin,'manageRequest',{'id':key,'step':'accepted'})
        result = self.command(self.admin,'manageRequest',{'id':key,'step':'closed'})
        self.assertNotIn('eventType',result['logs'][0])
        report_events = [entry['eventType'] for entry in result['logs']
                         if entry['id'] not in existing and 'eventType' in entry]
        self.assertEqual(report_events,['discharge','arrival','reservation','reservation','discharge'])

    def test_equipment_maintenance_alerts_transfers_and_recovery(self):
        manager = self.admin
        maint = self.login('maint','Maint2026')
        result = self.command(manager,'addBed',{'id':'NEW-123','dept':'الجراحة','type':'تنويم'})
        self.assertTrue(any(b['id']=='NEW-123' for b in result['beds']))
        self.command(manager,'finishCleaning',{'id':'NEW-123'})
        self.command(manager,'approveBed',{'id':'NEW-123'})
        self.command(maint,'addEquipment',{'id':'EQ-TEST','name':'Monitor','dept':'الجراحة','bed':'NEW-123'})
        state = self.command(maint,'editEquipment',{'id':'EQ-TEST','bed':'NEW-123','status':'صيانة'})
        task = next(t for t in state['departmentTasks'] if t['bed']=='NEW-123')
        for _ in range(2):
            state = self.command(maint,'maintenanceAction',{'id':'NEW-123','task':task['id']})
        self.assertEqual(next(b for b in state['beds'] if b['id']=='NEW-123')['status'],'cleaning')
        result = self.command(manager,'addTransfer',{'target':'Demo hospital','care':'تنويم','priority':'عادي','requestId':'REQ-1001'})
        key = result['transfers'][-1]['id']
        for step in ('sent','conditional','accepted','reserved','arrived'):
            self.command(manager,'manageTransfer',{'id':key,'step':step})
        result = self.command(manager,'addRecovery',{'happened':'2026-11-30T10:00','type':'صيانة','bed':'NEW-123','description':'Synthetic'})
        self.command(manager,'approveRecovery',{'id':result['recovery'][-1]['id']})
        self.assertTrue(all(a['ack'] for a in self.command(manager,'ackAll')['alerts']))

    def test_regular_and_red_crescent_requests_and_restore(self):
        data = dict(patient='Synthetic',identity='9000000123',source='الطوارئ',care='تنويم',priority='عادي')
        result = self.command(self.admin,'addRequest',data)
        key = result['requests'][0]['id']
        self.command(self.admin,'addRequest',data,status=409)
        self.command(self.admin,'manageRequest',{'id':key,'step':'conditional'})
        self.command(self.admin,'manageRequest',{'id':key,'step':'accepted'})
        self.command(self.admin,'allocate',{'id':key,'bed':'MED-101'})
        self.command(self.admin,'manageRequest',{'id':key,'step':'cancel'})
        self.command(self.admin,'manageRequest',{'id':key,'step':'closed'})
        self.command(self.admin,'resetDemo',{'mode':'academic','confirmed':True})
        backup = self.command(self.admin,'manageRequest',{'id':'DEMO-AMB-001','step':'accepted'})
        self.assertEqual(backup['requests'][0]['status'],'arrived')
        self.assertEqual(backup['logs'][0]['eventType'],'arrival')
        self.command(self.admin,'resetDemo',{'mode':'base','confirmed':True})
        restored = self.command(self.admin,'importJson',{'backup':backup,'confirmed':True})
        self.assertEqual(restored['requests'][0]['status'],'arrived')
        self.assertGreater(len(restored['logs']),len(backup['logs']))

    def test_user_creation_password_rotation_and_disable(self):
        user = {'username':'reviewer','label':'Reviewer','role':'coord','active':True,'password':'SyntheticPassword1'}
        self.command(self.admin,'users',user)
        client = self.login('reviewer','SyntheticPassword1')
        self.command(client,'users',user,status=403)
        user.update(password='SyntheticPassword2')
        self.command(self.admin,'users',user)
        self.assertIsNone(client.get('/api/session').json['account'])
        client = self.login('reviewer','SyntheticPassword2')
        user.update(active=False,password='')
        self.command(self.admin,'users',user)
        self.assertIsNone(client.get('/api/session').json['account'])
