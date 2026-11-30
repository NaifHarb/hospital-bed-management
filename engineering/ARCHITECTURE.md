# البنية الهندسية

- `hospital/templates/index.html` قالب الواجهة.
- `hospital/static/hospital.css` هوية Medical Navy، الوضع الليلي، وتخطيط الشاشات المختلفة.
- `hospital/static/hospital.js` العرض والترجمة والمرشحات والرسوم.
- `hospital/static/workflows.js` التفاعل والنماذج وطلبات API.
- `hospital/__init__.py` مسارات Flask والجلسات والصلاحيات وإدارة الحسابات.
- `hospital/domain.py` قواعد الأسرة والطلبات والمهام والتنبيهات.
- `hospital/store.py` دورة الاتصال والمعاملة والتخزين.
- `hospital/schema.sql` تعريف قاعدة البيانات المعتمد، و`hospital/data/demo.json` بذرة العرض.

```mermaid
flowchart LR
    UI["متصفح · HTML / CSS / JS"] --> API["Flask · الجلسات وCSRF والصلاحيات"]
    API --> Domain["قواعد التشغيل"]
    Domain --> Store["معاملة SQLite"]
    Store --> DB[("SQLite · WAL")]
```

## نموذج البيانات

```mermaid
erDiagram
    USERS ||--o{ AUTHENTICATED_SESSIONS : authenticates
    BEDS o|--o{ REQUESTS : assigned
    USERS {
        text username PK
        text label
        text password_hash
        text role
        text department
        integer active
        integer version
    }
    AUTHENTICATED_SESSIONS {
        text token_hash PK
        text username FK
        integer expires
    }
    BEDS {
        text id PK
        text data
        text status
    }
    REQUESTS {
        text id PK
        text data
        text identity
        text state
        text bed_id FK
    }
    RECORDS {
        text kind PK
        text id PK
        text data
    }
    SETTINGS {
        integer id PK
        text data
        integer revision
    }
    LOGIN_ATTEMPTS {
        text client PK
        integer attempts
        integer expires
    }
```

تحتفظ الأسرة والطلبات بحمولة JSON لحقول العرض القديمة. تستخرج SQLite الحالة والهوية ومرجع السرير في أعمدة مولّدة تتيح القيود والفهارس. تحتوي `records` على المعدات والتحويلات والتنبيهات والتدقيق والتعافي ومهام الأقسام. تتحقق طبقة المجال من المراجع التشغيلية لهذه السجلات أثناء الاستيراد وعند تغييرها. تحفظ المعاملة ترتيب العرض وتستبدل مجموعات التشغيل كوحدة واحدة. هذا مناسب لحجم العرض الحالي، وتزداد كلفة الكتابة مع عدد السجلات.

## الحجز ودورة السرير

```mermaid
stateDiagram-v2
    [*] --> Cleaning: إضافة سرير
    Cleaning --> Ready: اكتمال التنظيف والتجهيز والاعتماد
    Ready --> Reserved: تخصيص مناسب
    Reserved --> Occupied: تأكيد الوصول
    Reserved --> Ready: إلغاء مع اكتمال الجاهزية
    Reserved --> Cleaning: إلغاء مع نقص الجاهزية
    Occupied --> Cleaning: خروج المريض
    Ready --> Maintenance: بلاغ صيانة
    Cleaning --> Maintenance: بلاغ صيانة
    Maintenance --> Cleaning: إنهاء الصيانة
    Ready --> Occupied: قبول إسعافي فوري في العرض
```

ينفذ الخادم كل أمر كتابة داخل `BEGIN IMMEDIATE`، ويقارن مراجعة الشاشة بالمراجعة الحالية ثم يقرأ حالة السرير والطلب ويتحقق من التوافق ونوع الرعاية والاحتياطي. يفرض فهرس جزئي فريد حجزاً نشطاً واحداً لكل سرير، ويفرض فهرس آخر طلباً نشطاً واحداً لكل هوية. يُرجع التعارض HTTP 409 ويعيد المتصفح تحميل الحالة. لإعادة المحاولة راجع الحالة الجديدة واختر العملية مرة أخرى. أي خطأ يؤدي إلى التراجع عن المعاملة كاملة.

## حماية الحسابات والطلبات

- تستخدم كلمات المرور `scrypt` من Werkzeug. المفتاح في `instance/session.key` أو عبر `HOSPITAL_SECRET`.
- الجلسة موقّعة مع سجل قابل للإبطال على الخادم، وملف تعريف ارتباط `HttpOnly` و`SameSite=Strict`. يدعم `HOSPITAL_SECURE_COOKIE=1` النشر خلف HTTPS.
- كل عملية كتابة تحتاج JSON ورمز CSRF. التحقق من الدور والقسم يتم داخل نفس معاملة الكتابة، وتقتصر بيانات التمريض على القسم.
- تغيير الحساب أو تعطيله يبطل الجلسات الأخرى. قيد المحاولات ثماني محاولات لكل عنوان خلال خمس دقائق. يدعم الخادم CSP ويمنع تأطير التطبيق.
- يحتفظ الاستيراد وإعادة ضبط العرض بسجل التدقيق الموجود. تصدير JSON يحفظ سجلات التشغيل ويستثني حسابات الدخول والأسرار. استخدم أداة النسخ الاحتياطي المدمجة في SQLite لنسخة قاعدة بيانات كاملة أثناء التشغيل.

## ترحيل بيانات العرض السابقة

من إعدادات النسخة الأصلية صدّر JSON، ثم افتح إعدادات V2 واختر الاستيراد وأكّد الاستبدال. يحافظ التطبيق على الحقول المتوافقة ويعيد بناء المهام الناقصة. يرجع الخطأ قبل اعتماد أي تغيير عند وجود حجز مزدوج أو عدم اتساق. لا تُنقل الحسابات من تخزين المتصفح. قاعدة التأسيس المبدئية على الفرع كانت تعريفاً أولياً فقط، ويُنشئ V2 مخططه الحالي في قاعدة مختلفة.
