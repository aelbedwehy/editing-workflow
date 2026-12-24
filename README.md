# Creator Editing Workflow

نسخة الموقع بتفحص التحديثات مع كل تشغيل. لو فيه إصدار جديد هيتطبّق تلقائيًا قبل الشغل، من غير تغيير المشاريع أو الخامات. لو النت فاصل أو عدّلت ملف تشغيل مطلوب تغييره، هتفضل على نسختك. ما تشاركش ملف التحميل أو ملف التفعيل الخاص. للنسخ القديمة استخدم النقل اليدوي مرة واحدة.

فك الضغط، وافتح فولدر الوركفلو في مساعد الـ AI بتاعك على جهاز المونتاج (Claude Code أو Codex أو Gemini CLI أو OpenCode)، واكتب **setup**.
التجهيز بيثبّت تطبيق HyperFrames على جهازك لو ناقص. بعد كل تعديل أو تصدير، المشروع بيتفتح فيه عشان تقدر تكمّل بإيدك.
هتشوف إيه اللي جاهز، وإيه اللي بيتسطّب، وفاضل كام خطوة. استنى `READY`، وبعدها قول اسم الفيديو والمطلوب.

| قول للمساعد | اللي هيحصل |
| --- | --- |
| `setup` | [تجهيز الأدوات](START.md) على Mac أو Windows |
| «لوّن الفيديو زي الصورة دي» | [مقارنة قبل وبعد](docs/color.md) لكل مشهد قبل التطبيق |
| «احفظ التلوين ده كبريست» | حفظ اللوك في مكتبتك الخاصة برّه الوركفلو |
| «حدّث الوركفلو» | [تحديث آمن](docs/update.md) من غير استبدال مشاريعك |

The core works with no presets. No creator, LUT or color look ships with it.

## First run

Open the extracted folder itself, even if you renamed it. Say `setup` in a local agent on the
editing computer. No second download of the workflow or Git account is needed. If you already
use the Claude Code plugin, `/creator-editing-workflow:setup-workflow` starts the same process.
See [START.md](START.md) for terminal commands and [updates](docs/update.md) for later releases.

## Edit and save styles

- **«عدّل الكابشن في الثواني …»** updates the editable HyperFrames project and opens the desktop editor.
- **«صدّر MP4»** requests an export.
- **«ضيف content creator اسمه …»** creates a creator module.
- **«ضيف theme لـ … فيها …»** adds a reusable theme.
- **«احفظ التعليمات دي في module بتاع …»** saves preferences for future edits.

Original footage lives in `~/Downloads/`. Browse
[icons and motion references](references/README.md), or follow the guide to
[add a creator or theme](CONTRIBUTING.md).
