# نظام إدارة الأسرة والطاقة الاستيعابية V2

تطبيق مستقل بـ Flask وSQLite على فرع `feature/fullstack-hospital-v2`. تبقى نسخة GitHub Pages في `docs/index.html` على مسار تشغيلها الأصلي.

## التشغيل

**Windows** مع Python 3.11 أو أحدث. شغّل `run-v2-windows.bat` من جذر المستودع. ينشئ الملف بيئة افتراضية ويثبت المتطلبات عند توفر اتصال بالإنترنت. عند إنشاء القاعدة لأول مرة، أدخل كلمة مرور لحساب `admin` من 12 إلى 128 حرفاً. يفتح المتصفح على `http://127.0.0.1:8766`. يمكن إيقاف الخادم بـ Ctrl+C.

**عرض مستقل على Windows** من Command Prompt.

```bat
run-v2-windows.bat --demo
```

**macOS أو Linux** من جذر المستودع.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-v2.txt
python -m hospital --demo
```

يحفظ الوضع العادي بياناته في `instance/hospital.sqlite3`، ويحفظ العرض بياناته في `instance/demo.sqlite3`. يمكن اختيار منفذ آخر عبر `--port` وقاعدة مختلفة عبر `--database`. الخادم يستمع على عنوان الحلقة المحلية. حسابات العرض وكلمات مروره التالية مخصصة للبيانات الاصطناعية.

| الحساب | كلمة مرور العرض | الدور |
| --- | --- | --- |
| `admin` | `123456` | مدير الأسرة وإدارة المستخدمين |
| `coord` | `Coord2026` | تنسيق المرضى |
| `nurse_icu` / `nurse_surgery` / `nurse_peds` / `nurse_station_1` / `nurse_station_2` / `nurse_station_5` | `Nurse2026` | محطة تمريض ضمن قسم واحد |
| `clean` | `Clean2026` | النظافة |
| `maint` | `Maint2026` | الصيانة |
| `tech` | `Tech2026` | الدعم الفني |

تطبيق للتشغيل المحلي والمراجعة على بيانات اصطناعية. تخضع أي خطوة نحو الاستخدام السريري الفعلي لمراجعة أمنية وتشغيلية منفصلة وسياسات المؤسسة.

## التوثيق

- [المقارنة مع HealthPulse](../engineering/HEALTHPULSE.md)
- [البنية الهندسية ومخطط قاعدة البيانات](../engineering/ARCHITECTURE.md)
- [سيناريوهات الاختبار وإعادة التشغيل](../engineering/QA.md)
