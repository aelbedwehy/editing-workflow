// Pages on T3 Code, signing in, MCP and every link. The steps come from the makers' docs and from the
// connect files in skills/elevenlabs, google-flow, higgsfield and gemini-media: change them together.
const PROVIDERS = [['antigravity.png', 'Antigravity'], ['chatgpt.svg', 'ChatGPT'], ['claude.svg', 'Claude'], ['opencode.svg', 'OpenCode']]
const T3_STEPS = [
  'نزّله من t3.codes/download على ماك أو ويندوز، وافتحه.',
  'في صفحة Welcome دوس Set up جنب الـ agent اللي معاك. بيسطّبه لو مش عندك، ويفتح صفحة الدخول.',
  'اسحب فولدر الـ workflow على القايمة اللي على الجنب عشان يبقى مشروع.',
  'اختار الموديل من تحت، واكتب «setup».',
]

const LOGINS = [
  { logo: 'antigravity.png', name: 'Antigravity', account: 'حساب Google شخصي، وسنّك 18 أو أكتر', steps: ['دوس Set up وسجّل بحساب Google اللي عليه الاشتراك.', 'من غير T3: نزّل البرنامج وسجّل من جواه.'], link: 'antigravity.google/download' },
  { logo: 'chatgpt.svg', name: 'ChatGPT', account: 'حساب ChatGPT. الصور محتاجة Plus أو أعلى', steps: ['دوس Set up جنب Codex، واختار الدخول بحساب ChatGPT.', 'من Terminal:'], cmd: 'codex login', link: 'chatgpt.com/download' },
  { logo: 'claude.svg', name: 'Claude', account: 'اشتراك Pro أو أعلى', steps: ['دوس Set up جنب Claude Code، واختار Claude subscription.', 'من Terminal:'], cmd: 'claude auth login', link: 'claude.com/download' },
  { logo: 'opencode.svg', name: 'OpenCode', account: 'المجاني فيه موديلات مكتوب جنبها Free', steps: ['ده لازم تسطّبه بنفسك الأول، وبعدها T3 يشوفه.', 'معاك اشتراك Go؟ افتح OpenCode واكتب الأمر ده، واختار OpenCode، وسجّل دخولك:'], cmd: '/connect', link: 'opencode.ai/download' },
]

const ELEVEN = 'https://api.elevenlabs.io/v1/mcp'
const HOME = '"$HOME/flow-mcp/dist/index.js"'
const TROUBLE = [
  ['الأداة مش ظاهرة بعد ما وصّلتها', 'اقفل البرنامج خالص وافتحه تاني، وابدأ محادثة جديدة.'],
  ['صفحة الدخول ما فتحتش', 'انسخ اللينك اللي ظهرلك وافتحه في المتصفح بنفسك.'],
  ['بيقول command not found', 'اقفل Terminal وافتحه تاني. لسه؟ قوله «الأمر مش متشاف، صلّحه».'],
  ['ويندوز: running scripts is disabled', 'اكتب npm.cmd بدل npm، وhiggsfield.cmd بدل higgsfield.'],
  ['Flow رافض يعمل فيديو', 'الحساب المجاني ممكن يترفض وقت الزحمة، حوالي 4 لـ7 مساءً. جرّب بعدها.'],
  ['خلّصت الحد بتاع الـ agent', 'استنى لحد ما يتجدد، أو غيّر لـ agent تاني من T3 Code.'],
]

const LINKS = [
  ['ابدأ', [['Editing Flow', 'editingflow.kariemhanafy.com'], ['T3 Code', 't3.codes/download'], ['Wispr Flow', 'wisprflow.ai'], ['HyperFrames', 'hyperframes.heygen.com']]],
  ['تحميل الـ agents', [['Antigravity', 'antigravity.google/download'], ['ChatGPT', 'chatgpt.com/download'], ['Claude', 'claude.com/download'], ['OpenCode', 'opencode.ai/download']]],
  ['الاشتراكات والأسعار', [['Google AI Pro', 'one.google.com/about/google-ai-plans'], ['ChatGPT Plus', 'chatgpt.com/pricing'], ['Claude Pro', 'claude.com/pricing'], ['OpenCode Go', 'opencode.ai/go'], ['ElevenLabs', 'elevenlabs.io/pricing'], ['Higgsfield', 'higgsfield.ai/pricing']]],
  ['أدوات التوليد', [['Google Flow', 'flow.google'], ['flow-mcp', 'github.com/GTAI-1/flow-mcp'], ['مفتاح Gemini', 'aistudio.google.com/apikey'], ['ElevenLabs MCP', 'elevenlabs.io/docs/eleven-api/resources/mcp-server'], ['Higgsfield CLI', 'github.com/higgsfield-ai/skills']]],
]

const escape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const command = value => `<code class="cmd">${escape(value)}</code>`

export function agentPages({ page, text, logo }) {
  const steps = list => `<ol>${list.map(step => `<li>${text(step)}</li>`).join('')}</ol>`
  const link = address => `<a class="url" href="https://${address}">${address}</a>`

  page('ابدأ من هنا', `
    <h1>${text('كلهم في برنامج واحد')}</h1>
    <p class="sub">${text('T3 Code برنامج مجاني بيجمع الـ agents اللي عندك، وتقدر تشغّل أكتر من واحد في نفس الوقت.')}</p>
    <div class="hub">
      <div class="app"><img src="${logo('t3code.png')}" alt=""><h2><bdi>T3 Code</bdi></h2>${link('t3.codes/download')}</div>
      <svg viewBox="0 0 468 54" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#0A9A92" stroke-width="2"><path d="M234 0V22M54 46V22H414V46M174 22V46M294 22V46"/></g><g fill="#0A9A92">${[54, 174, 294, 414].map(x => `<path d="M${x - 6} 43h12l-6 10z"/>`).join('')}</g></svg>
      <div class="spokes">${PROVIDERS.map(([file, name]) => `<div><img src="${logo(file)}" alt=""><bdi>${name}</bdi></div>`).join('')}</div>
      <svg viewBox="0 0 468 54" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#E4632B" stroke-width="2"><path d="M54 0V24H414V0M174 0V24M294 0V24M234 24V46"/></g><path fill="#E4632B" d="M228 43h12l-6 10z"/></svg>
      <div class="folder">${text('فولدر Editing Flow على جهازك')}</div>
    </div>
    ${steps(T3_STEPS)}
    <p class="read">${text('بيستعمل اشتراكاتك إنت ومش بيبيع اشتراك. اختياري: تقدر تفتح أي agent لوحده. T3 Code برنامج مستقل مش تبعنا.')}</p>`, { cls: 'style hubpage' })

  page('ابدأ من هنا', `
    <h1>سجّل دخولك</h1>
    <p class="sub">${text('مرة واحدة لكل agent. الدخول بيتم في المتصفح، ومحدش يطلب منك الباسورد في الشات.')}</p>
    <div class="logins">${LOGINS.map(item => `<article><i class="mark"><img src="${logo(item.logo)}" alt=""></i><div><h2>${text(item.name)}</h2><p class="price">${text(item.account)}</p>
      ${item.steps.map(step => `<p>${text(step)}</p>`).join('')}${item.cmd ? command(item.cmd) : ''}${link(item.link)}</div></article>`).join('')}</div>`, { cls: 'tight' })
}

export function voicePage({ page, text, logo }) {
  const list = items => `<ol>${items.map(item => `<li>${text(item)}</li>`).join('')}</ol>`
  page('ابدأ من هنا', `
    <h1 class="tool"><i class="mark"><img src="${logo('wispr.png')}" alt=""></i><span>اتكلم بدل ما تكتب</span></h1>
    <p class="sub">${text('Wispr Flow بيحوّل كلامك لكتابة في أي برنامج. تحكي الفكرة بصوتك، والـ agent يبدأ عليها على طول.')}</p>
    <div class="flow"><div>${text('إنت بتتكلم')}<small>زي فويس لصاحبك</small></div><i></i><div class="on"><bdi>Wispr Flow</bdi><small>بيكتب كلامك</small></div><i></i><div>${text('الـ agent')}<small>بينفّذ</small></div><i></i><div>الفيديو<small>جاهز تراجعه</small></div></div>
    <h3 class="mid">ليه مهم؟</h3>
    <ul class="rules"><li>${text('الكلام أسرع من الكتابة، فبتدّي أوامر أكتر في وقت أقل.')}</li><li>${text('بتحكي تفاصيل أكتر، والـ agent بيفهم الفكرة أحسن.')}</li><li>${text('الملاحظات بتبقى سهلة: اتفرّج على الفيديو وقول اللي مش عاجبك.')}</li></ul>
    <h3 class="mid">تشغّله إزاي</h3>
    ${list(['نزّله من wisprflow.ai، وسجّل دخولك، ووافق على الـ microphone. على ماك وافق كمان على Accessibility.', 'من Settings ثم General ثم Languages اختار Arabic.', 'دوس في خانة الشات بتاعة الـ agent.', 'فضل دايس على Fn في ماك، أو Ctrl مع Win في ويندوز، واتكلم. سيب الزرار، والكلام يتكتب.', 'بص على الأسامي والأرقام، ودوس Enter.'])}
    <h3 class="mid">جرّب تقول</h3>
    <ul class="say"><li>${text('«خد فيديو البحر، شيل السكتات، وابدأ بالجملة بتاعة السعر، وحط كابشن رقم اتنين»')}</li><li>${text('«الكارت اللي في نص الفيديو كبير، صغّره، والمزيكا عالية شوية»')}</li></ul>
    <p class="read">${text('ببلاش بحد كلام أسبوعي، وPro بحوالي $15 في الشهر. محتاج نت. لو الزرار مختلف عندك، بص في Shortcuts. قول الجملة بالعربي، واكتب اسم الملف الإنجليزي بإيدك، لأن خلط اللغتين ممكن يلخبطه.')}</p>
    <a class="url" href="https://wisprflow.ai">wisprflow.ai</a>`, { cls: 'style', id: 'voice' })
}

export function toolPages({ page, text, logo }) {
  const steps = list => `<ol>${list.map(step => `<li>${text(step)}</li>`).join('')}</ol>`
  const chapter = 'وصّل أدواتك'
  const head = (file, title, sub) => `<h1 class="tool"><i class="mark"><img src="${logo(file)}" alt=""></i><span>${text(title)}</span></h1><p class="sub">${text(sub)}</p>`
  const byAgent = rows => `<div class="cmds">${rows.map(([name, ...list]) => `<div><b><bdi>${name}</bdi></b>${list.map(command).join('')}</div>`).join('')}</div>`

  page(chapter, `
    <h1>${text('يعني إيه MCP؟')}</h1>
    <p class="sub">${text('وصلة بين الـ agent وأداة تانية. بعد ما توصّلها، تطلب من الشات والـ agent يشغّل الأداة بنفسه.')}</p>
    <div class="flow"><div>${text('إنت بتكتب')}<small>${text('«اعمل صوت للسكريبت»')}</small></div><i></i><div>${text('الـ agent')}<small>بيختار الأداة</small></div><i></i><div class="on"><bdi>MCP</bdi><small>الوصلة</small></div><i></i><div><bdi>ElevenLabs</bdi><small>بيعمل الصوت</small></div></div>
    <h3 class="mid">أسهل طريقة: خلّيه يوصّلها</h3>
    ${steps(['اكتب «وصّل ElevenLabs» أو أي أداة من الصفحات الجاية.', 'وافق لما يسألك قبل ما يسطّب أو يغيّر إعدادات.', 'المتصفح هيفتح، وسجّل دخولك بنفسك.', 'اقفل البرنامج وافتحه، وابدأ محادثة جديدة.', 'اكتب «أنهي أدوات متوصلة عندي؟» عشان تتأكد.'])}
    <table class="choose kinds"><thead><tr><th>الأداة</th><th>بتتوصّل إزاي</th></tr></thead><tbody>
      ${[['ElevenLabs', 'MCP ودخول من المتصفح'], ['Google Flow', 'MCP بيشتغل على جهازك مع Chrome'], ['Higgsfield', 'برنامج صغير ودخول من المتصفح'], ['Gemini', 'مفتاح في ملف خاص على جهازك'], ['صور ChatGPT', 'دخول Codex بس، من غير MCP']].map(([name, how]) => `<tr><th>${text(name)}</th><td>${text(how)}</td></tr>`).join('')}</tbody></table>
    <div class="note"><h3>${text('الباسورد والمفاتيح ما تتكتبش في الشات')}</h3><p>${text('ووصّل اللي محتاجه بس. كل أداة زيادة بتاخد من الحد بتاع الـ agent.')}</p></div>`, { cls: 'style' })

  page(chapter, `
    ${head('elevenlabs.svg', 'ElevenLabs', 'صوت مصري ودبلجة ومؤثرات. محتاج حساب، وسنّك 18 أو أكتر.')}
    <h3>الطريقة السهلة</h3>
    ${steps(['اعمل حساب على elevenlabs.io.', 'اكتب للـ agent «وصّل ElevenLabs» ووافق.', 'سجّل دخولك في الصفحة اللي هتفتح، واختار الـ workspace اللي عليه رصيدك.', 'افتح محادثة جديدة، واكتب «فاضلي كام credit في ElevenLabs؟»'])}
    <h3 class="mid">أو بإيدك: أمر للتوصيل وأمر للدخول</h3>
    ${byAgent([
    ['Codex', `codex mcp add elevenlabs --url ${ELEVEN}`, 'codex mcp login elevenlabs'],
    ['Claude Code', `claude mcp add --transport http --scope user elevenlabs ${ELEVEN}`, 'claude mcp login elevenlabs'],
    ['OpenCode', `opencode mcp add --global --url ${ELEVEN} elevenlabs`, 'opencode mcp auth elevenlabs'],
    ['Antigravity CLI', `agy mcp add --type http elevenlabs ${ELEVEN}`, 'agy'],
  ])}
    <p class="read">${text('وبعد agy اكتب /mcp، واختار elevenlabs، وبعدها Authenticate.')}</p>
    <p class="read">${text('برنامج Antigravity: افتح Plugins ثم Installed ثم MCP Servers، دوس + واختار Custom، والصق العنوان ده، وبعدها Authenticate:')}</p>${command(ELEVEN)}`, { cls: 'style' })

  page(chapter, `
    ${head('google.svg', 'Google Flow', 'صور ولقطات فيديو من حساب Google بتاعك.')}
    <div class="warn"><h3>اعرف ده الأول</h3><p>${text('الوصلة اسمها flow-mcp ومش من Google. بتشغّل موقع Flow بدالك، وده ممكن يخالف شروط Google، فالمسؤولية على حسابك. لو مش مرتاح، استعمل flow.google بنفسك ونزّل اللقطة.')}</p></div>
    <h3 class="mid">الطريقة السهلة</h3>
    ${steps(['اكتب «وصّل Flow» ووافق على خطوات التسطيب.', 'هيفتح شباك Chrome لوحده. سجّل دخولك بحساب Google، وافتح project، وسيب الشباك مفتوح.', 'اقفل الـ agent وافتحه، واكتب «Flow متوصّل؟»'])}
    <h3 class="mid">أو بإيدك على ماك</h3>
    <p class="read">${text('محتاج Chrome وGit وNode 22 أو أحدث.')}</p>
    ${command('cd ~ && git clone https://github.com/GTAI-1/flow-mcp.git && cd flow-mcp')}${command('npm install && npm run build && npm run login')}
    <p class="read">وبعدها سطر واحد، على حسب الـ <bdi>agent</bdi>:</p>
    ${byAgent([
    ['Codex', `codex mcp add flow -- node ${HOME}`], ['Claude Code', `claude mcp add --scope user flow -- node ${HOME}`],
    ['OpenCode', `opencode mcp add --global flow -- node ${HOME}`], ['Antigravity CLI', `agy mcp add flow node ${HOME}`]])}
    <p class="read">${text('على ويندوز خلّي الـ agent يعملها، لأن الأوامر بتختلف شوية.')}</p>`, { cls: 'style' })

  page(chapter, `
    ${head('higgsfield.png', 'Higgsfield', 'لقطات وإعلانات. لازم اشتراك مدفوع عشان يشتغل مع الـ agent.')}
    ${steps(['اشترك من higgsfield.ai/pricing.', 'اكتب للـ agent «وصّل Higgsfield» ووافق.', 'افتح Terminal واكتب أمر الدخول بنفسك، وكمّل من المتصفح.'])}
    <div class="cmds"><div><b>تسطيب على ماك بـ <bdi>Homebrew</bdi></b>${command('brew install higgsfield-ai/tap/higgsfield')}</div><div><b>الدخول</b>${command('higgsfield auth login')}</div></div>
    <hr>
    <h1 class="tool"><i class="mark"><img src="${logo('google.svg')}" alt=""></i><span>${text('مفتاح Gemini')}</span></h1>
    <p class="sub">${text('لفويس أوفر مجاني بحد يومي. المفتاح ده منفصل عن اشتراك Google AI Pro.')}</p>
    ${steps(['اكتب للـ agent «ضيف مفتاح Gemini». هيفتحلك ملف خاص على جهازك.', 'هات المفتاح من aistudio.google.com/apikey.', 'الصقه في الملف واحفظه واقفله. ما تلصقوش في الشات.'])}
    <hr>
    <h1 class="tool"><i class="mark"><img src="${logo('chatgpt.svg')}" alt=""></i><span>${text('صور ChatGPT')}</span></h1>
    <p class="sub">${text('محتاجة Plus أو أعلى. سجّل دخول Codex مرة واحدة، وبعدها اطلب الصورة من أي agent.')}</p>
    ${command('codex login')}`, { cls: 'style threes' })

  page(chapter, `
    <h1>لو حاجة ما اشتغلتش</h1>
    <p class="sub">${text('انسخ الرسالة الحمرا زي ما هي وابعتها للـ agent، وقوله «صلّحها». دي أشهر الحاجات:')}</p>
    <table class="choose trouble"><thead><tr><th>المشكلة</th><th>الحل</th></tr></thead><tbody>${TROUBLE.map(([what, fix]) => `<tr><th>${text(what)}</th><td>${text(fix)}</td></tr>`).join('')}</tbody></table>
    <div class="note"><h3>قبل أي صرف</h3><p>${text('الـ agent لازم يقولك السعر وفاضلك كام، ويستنى موافقتك. وراقب رصيدك من موقع الأداة نفسه.')}</p></div>`)

  page(chapter, `
    <h1>كل اللينكات</h1>
    <p class="sub">${text('دوس على أي لينك يفتح في المتصفح. ادخل من هنا عشان ما تقعش في موقع مقلّد.')}</p>
    <div class="links">${LINKS.map(([title, list]) => `<section><h3>${text(title)}</h3>${list.map(([name, address]) => `<a href="https://${address}"><b>${text(name)}</b><span>${address}</span></a>`).join('')}</section>`).join('')}</div>`, { cls: 'tight', id: 'links' })
}
