# تقوية وإثراء

منصة مجانية للمعلمين والمعلمات: صفحة للتقوية وصفحة للإثراء، ورابط خاص لكل طالب يسجّل فيه إنجازه بنفسه، والمعلم يتابع الجميع لحظة بلحظة.

فكرة وإعداد: علي الحارثي · [@AliAboFahd99](https://x.com/AliAboFahd99)

## الصفحات

| الصفحة | لمن | الوظيفة |
|---|---|---|
| `index.html` | الجميع | الصفحة الرئيسية: دخول المعلم، وخانة رمز الطالب |
| `teacher.html` | المعلم | الدخول بحساب Google، الفصول، اختيار الطلاب، المصادر، جدول المتابعة، نسخ الروابط |
| `student.html?k=الرمز` | الطالب | مهامه فقط مع زرّي «بدأت» و«أنجزت»، دون ذكر «تقوية» أو «إثراء» |

قبل ربط Firebase تعمل المنصة في **وضع تجريبي**: البيانات على الجهاز فقط.

## خطوات التشغيل (مرة واحدة)

### ١. تفعيل GitHub Pages
- من المستودع: **Settings ← Pages**
- في **Source** اختر **Deploy from a branch**، ثم الفرع `main` والمجلد `/ (root)`، واضغط **Save**
- بعد دقيقة يعمل الموقع على: `https://aliharthy2030.github.io/R-E-Page/`

### ٢. إنشاء مشروع Firebase
- ادخل [console.firebase.google.com](https://console.firebase.google.com) بحساب Google واضغط **Create a project**
- سمِّه مثلًا `taqwiya-ithraa`، ويمكنك إيقاف Google Analytics

### ٣. تفعيل الدخول بحساب Google
- **Build ← Authentication ← Get started ← Sign-in method ← Google ← Enable**، ثم **Save**
- **Authentication ← Settings ← Authorized domains ← Add domain** وأضف: `aliharthy2030.github.io`

### ٤. إنشاء قاعدة البيانات
- **Build ← Firestore Database ← Create database**
- اختر أقرب موقع متاح (مثل `me-central2` الدمام إن ظهر)، ثم **Start in production mode**
- من تبويب **Rules** احذف الموجود والصق محتوى ملف `firestore.rules` كاملًا، ثم **Publish**

### ٥. ربط الموقع بالمشروع
- **Project settings** (الترس) ← **Your apps** ← أيقونة الويب `</>` ← سجّل التطبيق باسم المنصة
- انسخ القيم من كتلة `firebaseConfig`
- في GitHub افتح `assets/config.js` ← أيقونة القلم ← الصق القيم مكان الفراغات ← **Commit changes**

انتهى. افتح `teacher.html` من رابط الموقع وادخل بحساب Google.

## الخصوصية والحماية
- كل معلم يرى فصوله وطلابه فقط (قواعد `firestore.rules`).
- رابط الطالب فيه رمز عشوائي من ١٠ أحرف يصعب تخمينه، ولا يمكن لأحد سرد روابط الطلاب.
- الطالب لا يستطيع إلا تغيير حالة مهامه.
- قيم `config.js` ليست سرية بطبيعتها في Firebase؛ الحماية من القواعد.

## الحدود المجانية (خطة Spark)
حوالي ٥٠ ألف قراءة و٢٠ ألف كتابة يوميًا للمشروع كله، وتكفي مئات المعلمين في الاستخدام المعتاد. يمكن متابعة الاستهلاك من **Firestore ← Usage**.

## الملفات
```
index.html          الصفحة الرئيسية
teacher.html        لوحة المعلم
student.html        صفحة الطالب
assets/style.css    التصميم
assets/config.js    إعدادات Firebase
assets/store.js     طبقة البيانات (Firebase أو الوضع التجريبي)
assets/teacher.js   منطق لوحة المعلم
assets/student.js   منطق صفحة الطالب
firestore.rules     قواعد حماية قاعدة البيانات
```
