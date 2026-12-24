// The opening pages of the guide: what a new person needs, which agent, which subscriptions.
// Prices are US list prices, read on the makers' own pages on PRICES_READ. Check them again before a new release.
const PRICES_READ = '24 ديسمبر 2026'

const AGENTS = [
  { logo: 'antigravity.svg', name: 'Antigravity', tag: 'نصيحتنا', top: true, price: 'ببلاش بحد أسبوعي، أو مع Google AI Pro بحوالي $20', link: 'antigravity.google/download',
    points: ['اشتراك واحد فيه الـ agent وكمان Google Flow للفيديو', 'بيعمل صور من جواه', 'فيه موديلات Gemini، وكمان Claude مع الاشتراك'] },
  { logo: 'chatgpt.svg', name: 'ChatGPT', tag: 'أحسن بديل', top: true, price: 'Plus بحوالي $20 في الشهر', link: 'chatgpt.com/download',
    points: ['بيشتغل على ملفاتك من Codex', 'بيعمل صور قوية بنفس الاشتراك', 'الحد بتاعه كويس للشغل اليومي'] },
  { logo: 'claude.svg', name: 'Claude', price: 'Pro بحوالي $20 في الشهر', link: 'claude.com/download',
    points: ['ذكي جدًا وبيفهم الطلب', 'الحد بتاعه بيخلص أسرع', 'مش بيولّد صور'] },
  { logo: 'opencode.svg', name: 'OpenCode', price: 'ببلاش، أو Go بـ$10 في الشهر', link: 'opencode.ai/download',
    points: ['فيه موديلات مجانية بحد يومي', 'اشتراك Go بيفتح موديلات أقوى', 'المجاني ما تكتبش فيه حاجة سرية'] },
]

const PLANS = [
  { logo: 'google.svg', name: 'Google AI Pro', price: 'حوالي $20', top: true, does: 'Antigravity عشان يشغّل الـ workflow، وGoogle Flow للصور والفيديو (1000 credit في الشهر)، وتطبيق Gemini، ومساحة 5 تيرا.' },
  { logo: 'chatgpt.svg', name: 'ChatGPT Plus', price: 'حوالي $20', does: 'الـ agent والصور. مش بيولّد فيديو.' },
  { logo: 'elevenlabs.svg', name: 'ElevenLabs', price: 'من $6', does: 'صوت مصري يقرا السكريبت، ودبلجة، ومؤثرات، وتنضيف الصوت. المجاني مش للشغل التجاري.' },
  { logo: 'higgsfield.png', name: 'Higgsfield', price: 'من $19', does: 'لقطات وإعلانات بموديلات فيديو كتير في مكان واحد. الحساب المجاني مش بيشتغل مع الـ agent.' },
  { logo: 'claude.svg', name: 'Claude Pro', price: 'حوالي $20', does: 'الـ agent بس. من غير توليد صور أو فيديو.' },
  { logo: 'opencode.svg', name: 'OpenCode Go', price: '$10', does: 'الـ agent بس، بموديلات أقوى من المجاني.' },
]

const CHOICES = [
  ['بجرّب ومش عايز أدفع', 'Antigravity أو OpenCode المجاني', '$0'],
  ['قص وكابشن وستايلات وسبورة', 'أي agent من الأربعة يكفّي', 'من $0'],
  ['agent وصور وفيديو باشتراك واحد', 'Google AI Pro', 'حوالي $20'],
  ['أهم حاجة عندي الصور', 'ChatGPT Plus', 'حوالي $20'],
  ['محتاج صوت يقرا السكريبت', 'ضيف ElevenLabs', 'من $6'],
  ['بعمل إعلانات ولقطات كتير', 'ضيف Higgsfield', 'من $19'],
]

const NEEDS = [
  ['نزّل AI agent', 'ده اللي بتكتبله وهو بينفّذ على جهازك. اختار واحد من الصفحة الجاية، ونزّل برنامج الكمبيوتر وسجّل دخولك.'],
  ['نزّل الـ workflow', 'ده فولدر Editing Flow اللي فيه كل الستايلات والأدوات. ادخل على editingflow.kariemhanafy.com بكود التفعيل، ونزّل الملف وفك الضغط.'],
]
const FIRST_RUN = [
  'افتح البرنامج، واختار Open Folder، وافتح فولدر الـ workflow.',
  'اكتب «setup» ووافق على الخطوات. محتاج نت وحوالي 3 جيجا فاضية.',
  'استنى لحد ما تشوف كلمة READY. ده بيحصل مرة واحدة بس.',
  'حط الفيديو في فولدر Downloads، واكتب «إيه اللي أقدر أعمله هنا؟»',
]

export function startPages({ page, text, image }) {
  const logo = file => `<i class="mark"><img src="${image(`maintain/logos/${file}`)}" alt=""></i>`
  const chapter = 'ابدأ من هنا'

  page(chapter, `
    <h1>تبدأ إزاي؟</h1>
    <p class="sub">${text('محتاج حاجتين بس على الكمبيوتر، ماك أو ويندوز.')}</p>
    <div class="needs-two">${NEEDS.map(([name, why], i) => `<div><b>${i + 1}</b><h2>${text(name)}</h2><p>${text(why)}</p></div>`).join('')}</div>
    <h3 class="mid">وبعدين أول مرة تشغّله</h3>
    <ol>${FIRST_RUN.map(step => `<li>${text(step)}</li>`).join('')}</ol>
    <div class="note"><h3>المونتاج نفسه ببلاش</h3><p>${text('القص والكابشن والستايلات والسبورة شغالين على جهازك. الاشتراك بيبقى للـ agent، أو لو عايز تولّد صور وصوت وفيديو.')}</p></div>`, { cls: 'style start' })

  page(chapter, `
    <h1>${text('اختار الـ agent')}</h1>
    <p class="sub">${text('واحد بس يكفّي، والـ workflow بيشتغل مع الأربعة.')}</p>
    <div class="agents">${AGENTS.map(agent => `<article class="${agent.top ? 'top-pick' : ''}">
      <header>${logo(agent.logo)}<h2>${text(agent.name)}</h2>${agent.tag ? `<em>${agent.tag}</em>` : ''}</header>
      <p class="price">${text(agent.price)}</p>
      <ul class="rules">${agent.points.map(point => `<li>${text(point)}</li>`).join('')}</ul>
      <a href="https://${agent.link}">${text(agent.link)}</a></article>`).join('')}</div>`, { cls: 'tight' })

  page(chapter, `
    <h1>كل اشتراك بيعمل إيه؟</h1>
    <p class="sub">${text('الأسعار في الشهر وبالتقريب، وممكن تفرق في بلدك.')}</p>
    <div class="plans">${PLANS.map(plan => `<article class="${plan.top ? 'top-pick' : ''}">${logo(plan.logo)}<div><h2>${text(plan.name)}${plan.top ? '<em>نصيحتنا</em>' : ''}</h2><p>${text(plan.does)}</p></div><b>${text(plan.price)}</b></article>`).join('')}</div>
    <p class="read">${text(`الأسعار اتراجعت يوم ${PRICES_READ}. بص على موقع كل أداة قبل ما تشترك.`)}</p>`, { cls: 'tight' })

  page(chapter, `
    <h1>تشترك في إيه؟</h1>
    <p class="sub">${text('مش مضطر تشتري كله. خد اللي محتاجه بس.')}</p>
    <table class="choose"><thead><tr><th>إنت عايز إيه</th><th>يكفّيك</th><th>في الشهر</th></tr></thead><tbody>
      ${CHOICES.map(([want, take, price]) => `<tr${take === 'Google AI Pro' ? ' class="top-pick"' : ''}><th>${text(want)}</th><td>${text(take)}</td><td>${text(price)}</td></tr>`).join('')}</tbody></table>
    <div class="note"><h3>${text('نصيحتنا: Google AI Pro')}</h3><p>${text('باشتراك واحد معاك الـ agent (Antigravity) والصور والفيديو (Google Flow). ابدأ بيه، ولو احتجت صوت أو لقطات أكتر ضيف الباقي بعدين.')}</p></div>`)
}
