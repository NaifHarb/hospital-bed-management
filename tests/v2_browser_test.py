"""Browser workflows against a disposable demo server. Set HOSPITAL_TEST_URL to override."""
import os
import re
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

BASE = os.getenv('HOSPITAL_TEST_URL','http://127.0.0.1:8766')
OUTPUT = Path(os.getenv('HOSPITAL_EVIDENCE','engineering/evidence'))
PROFILES = (
    ('desktop',1440,960,False),
    ('ipad-layout',820,1180,True),
    ('mobile-layout',390,844,True),
)


def run(browser, profile):
    name,width,height,touch = profile
    contexts = []
    errors = []

    def session(username=None,password=None):
        context = browser.new_context(viewport={'width':width,'height':height},has_touch=touch,
                                      accept_downloads=True)
        contexts.append(context)
        page = context.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.on('console',lambda message: errors.append(message.text)
                if message.type=='error' and 'Content Security Policy' in message.text else None)
        page.goto(BASE)
        if username:
            sign_in(page,username,password)
        return page

    def sign_in(page, user, password='123456'):
        form = page.locator('#loginForm')
        form.locator('[name=username]').fill(user)
        form.locator('[name=password]').fill(password)
        form.locator('[type=submit]').click()
        expect(page.locator('#appShell')).to_be_visible()

    def view(page,key):
        mobile = page.locator('.mobile-nav-toggle')
        if mobile.is_visible() and mobile.get_attribute('aria-expanded')=='false':
            mobile.click()
        page.locator(f'[data-view={key}]').click()
        expect(page.locator(f'[data-view={key}]')).to_have_attribute('aria-current','page')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), (name,key,'overflow')

    def screenshot(page, screen):
        page.screenshot(path=OUTPUT/f'{name}-{screen}.png',full_page=True,animations='disabled',timeout=15000)

    def button(container, text):
        return container.get_by_role('button',name=text,exact=True)

    def report_counts(page):
        def counter(label):
            return int(page.locator('.stat').filter(has=page.get_by_text(label,exact=True)).locator('b').inner_text())
        return counter('عمليات حجز مسجلة'), counter('عمليات خروج مسجلة')

    def fill(page, **fields):
        form = page.locator('#entryForm')
        for key,value in fields.items():
            target = form.locator(f'[name="{key}"]')
            if target.evaluate('(el)=>el.tagName')=='SELECT':
                target.select_option(value)
            else:
                target.fill(value)
        form.locator('[type=submit]').click()
        expect(page.locator('#dialog')).not_to_be_visible()

    def click_command(page, locator):
        with page.expect_response(lambda response: '/api/command' in response.url) as result:
            locator.click()
        response = result.value
        assert response.ok, (response.status,response.json())
        expect(page.locator('#appStatus')).to_contain_text(re.compile('تم حفظ|Change saved'))

    def open_choice(page, text):
        return button(page.locator('#actionOptions'),text)

    def reload(page, key):
        page.reload()
        expect(page.locator('#appShell')).to_be_visible()
        view(page,key)

    def request_card(page, key):
        return page.locator('.request-card').filter(has=page.get_by_text(key,exact=True))

    def download(page, locator):
        with page.expect_download() as info:
            locator.click()
        assert info.value.path().stat().st_size > 0
        return info.value.path().read_bytes()

    OUTPUT.mkdir(parents=True,exist_ok=True)
    manager = session()
    try:
        screenshot(manager,'login')
        sign_in(manager,'admin')
        manager.on('dialog',lambda dialog: dialog.accept('' if dialog.type=='prompt' else None))
        view(manager,'settings')
        click_command(manager,button(manager,'إعادة ضبط التجربة'))
        manager.locator("#appStatus").evaluate("(element)=>element.textContent=''")
        print(name,'authentication and reset',flush=True)
        for key in ['dashboard','beds','requests','operations','nursing','housekeeping','maintenancePortal','cleaning',
                    'equipment','transfers','alerts','reports','recovery','integrations','settings','users','demoGuide']:
            view(manager,key)
            screenshot(manager,key)
        view(manager,'dashboard')
        sidebar = manager.locator('.mobile-nav-toggle' if touch else '.sidebar-toggle')
        prior = sidebar.get_attribute('aria-expanded')
        sidebar.click()
        expect(sidebar).not_to_have_attribute('aria-expanded',prior)
        manager.locator(".sidebar-toggle").click()
        expect(sidebar).to_have_attribute('aria-expanded',prior)
        manager.locator('[data-click="toggleAlertPage()"]').click()
        expect(manager.locator('[data-view=alerts]')).to_have_attribute('aria-current','page')
        manager.locator('[data-click="toggleAlertPage()"]').click()
        expect(manager.locator('[data-view=dashboard]')).to_have_attribute('aria-current','page')
        manager.locator('[data-dashboard-filter=ready]').click()
        expect(manager.locator('.dashboard-filter-bed').first).to_be_visible()
        manager.locator('#clearDashboardFilter').click()
        manager.locator('#themeToggle').click()
        manager.locator('.hero-tools .language-toggle').click()
        expect(manager.locator('html')).to_have_attribute('dir','ltr')
        expect(manager.locator('html')).to_have_attribute('data-theme','dark')
        expect(manager.get_by_role('heading',name='Capacity dashboard',exact=True)).to_be_visible()
        screenshot(manager,'dashboard-en-dark')
        manager.locator('.hero-tools .language-toggle').click()
        manager.locator('#themeToggle').click()
        print(name,'17 views, layout, language, theme and KPI',flush=True)

        view(manager,'beds')
        manager.locator('#bedSearch').fill('MED-101')
        expect(manager.locator('.bed-card')).to_have_count(1)
        manager.locator('.bed-detail-button').click()
        expect(manager.locator('#bedDetails')).to_be_visible()
        manager.locator('#bedDetails button').click()
        button(manager,'+ إضافة سرير').click()
        fill(manager,id='QA-'+name,dept='الجراحة',type='تنويم')
        expect(manager.locator('.bed-card').filter(has_text='QA-'+name)).to_be_visible()

        view(manager,'users')
        manager.locator('#userSearch').fill('nurse_surgery')
        expect(manager.locator('#content tbody tr:visible')).to_have_count(1)
        manager.locator('#addUser').click()
        screenshot(manager,'user-form')
        fill(manager,username='qa-'+name,label='QA '+name,role='coord',password='TemporaryPass123')
        manager.locator(f'[data-user=qa-{name}]').click()
        fill(manager,active='0')

        view(manager,'equipment')
        button(manager,'+ إضافة جهاز').click()
        fill(manager,id='EQ-QA-'+name,name='Test monitor',dept='الجراحة',bed='')
        row=manager.locator('tr').filter(has_text='EQ-QA-'+name)
        button(row,'تحديث / نقل').click()
        click_command(manager,open_choice(manager,'صيانة'))

        view(manager,'transfers')
        button(manager,'+ طلب تحويل توضيحي').click()
        fill(manager,target='QA destination',care='تنويم',priority='عادي',requestId='REQ-1001')
        button(manager,'تحديث محاكاة').click()
        click_command(manager,open_choice(manager,'مرسل'))

        view(manager,'recovery')
        button(manager,'+ إدخال حدث ورقي للمطابقة').click()
        fill(manager,happened='2026-11-30T10:00',type='صيانة',bed='MED-101',description='Synthetic review')
        click_command(manager,button(manager,'اعتماد المطابقة'))

        view(manager,'alerts')
        click_command(manager,manager.locator('.inline-ack').first)
        click_command(manager,manager.locator('#ackAllInline'))

        view(manager,'reports')
        assert download(manager,button(manager,'تصدير بيانات الأسرة CSV')).startswith(b'\xef\xbb\xbf')
        assert download(manager,button(manager,'تصدير سجل التدقيق CSV')).startswith(b'\xef\xbb\xbf')
        manager.locator('[data-report-target=beds]').first.click()
        expect(manager.locator('#filterState')).to_have_value('occupied')
        print(name,'beds, users, equipment, transfer, recovery, alerts and exports',flush=True)

        view(manager,'settings')
        manager.locator('#content [name=threshold]').fill('79')
        click_command(manager,button(manager,'حفظ الإعدادات'))
        expect(manager.locator('#content [name=threshold]')).to_have_value('79')
        backup = download(manager,button(manager,'تصدير نسخة JSON'))
        with manager.expect_file_chooser() as upload:
            button(manager,'استيراد نسخة JSON').click()
        with manager.expect_response(lambda response: '/api/command' in response.url) as imported:
            upload.value.set_files({'name':'demo-backup.json','mimeType':'application/json','buffer':backup})
        assert imported.value.ok, imported.value.json()
        expect(manager.locator('#content [name=threshold]')).to_have_value('79')
        click_command(manager,button(manager,'تجهيز سيناريو المناقشة'))
        card=request_card(manager,'DEMO-AMB-001')
        click_command(manager,card.locator('.inline-accept'))
        expect(card.locator('.pill')).to_contain_text('وصل')
        card.locator('.request-timeline-button').click()
        expect(manager.locator('#actionDialog')).to_be_visible()
        manager.locator('#actionCancel').click()
        button(manager,'+ طلب استقبال').click()
        fill(manager,patient='QA intake',identity='1999000123',source='الطوارئ',care='تنويم',priority='عادي')
        manager.locator('#requestSearch').fill('QA intake')
        expect(manager.locator('.request-card:visible')).to_have_count(1)

        view(manager,'reports')
        before_reservations,before_discharges = report_counts(manager)
        legacy = manager.evaluate("""() => reportCounts([
            {action: 'حجز سرير'},
            {action: 'تأكيد الوصول'},
            {action: 'إغلاق الطلب'},
            {action: 'حجز سرير', eventType: 'reservation'},
            {action: 'إغلاق الطلب', eventType: 'discharge'},
            {action: 'Different display label', eventType: 'discharge'}
        ])""")
        assert legacy == {'reservations':2,'discharges':2}, legacy
        view(manager,'demoGuide')
        click_command(manager,button(manager,'تهيئة سيناريو العرض مع نسخة احتياطية'))
        nurse=session('nurse_surgery','Nurse2026')
        expect(nurse.locator('[data-view]')).to_have_count(1)
        click_command(nurse,nurse.locator('[data-portal-action=discharge][data-bed=SUR-203]'))
        cleaner=session('clean','Clean2026')
        clean = cleaner.locator('[data-portal-action=clean][data-bed=SUR-203]')
        click_command(cleaner,clean)
        click_command(cleaner,clean)
        reload(manager,'cleaning')
        row = manager.locator('tr').filter(has_text='SUR-203')
        click_command(manager,button(row,'فحص الجاهزية'))
        view(manager,'requests')
        card=request_card(manager,'DEMO-002')
        click_command(manager,card.locator('.inline-accept'))
        button(card,'إدارة الطلب').click()
        open_choice(manager,'تخصيص سرير').click()
        click_command(manager,manager.locator('#actionOptions button').filter(has_text='SUR-203'))
        reload(nurse,'nursing')
        click_command(nurse,nurse.locator('[data-portal-action=arrival][data-bed=SUR-203]'))
        reload(manager,'reports')
        expected_counts = (before_reservations+1,before_discharges+1)
        assert report_counts(manager) == expected_counts, (name,report_counts(manager),expected_counts)
        reload(manager,'reports')
        assert report_counts(manager) == expected_counts
        print(name,'report KPI reservation and discharge each increased once; arrival excluded',flush=True)

        maint=session('maint','Maint2026')
        maintenance = maint.locator('[data-portal-action=maint]').first
        bed=maintenance.get_attribute('data-bed')
        click_command(maint,maintenance)
        click_command(maint,maint.locator(f'[data-portal-action=maint][data-bed="{bed}"]'))
        nurse.locator('#userMenuButton').click()
        nurse.locator('[data-click^=logout]').click()
        expect(nurse.locator('#loginForm')).to_be_visible()
        assert not errors, (name,errors)
        print(name,'Red Crescent, surgery chain, maintenance and logout',flush=True)
    finally:
        for context in contexts:
            context.close()


if __name__=='__main__':
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,
                                           args=['--no-sandbox'])
        for profile in PROFILES:
            run(browser,profile)
