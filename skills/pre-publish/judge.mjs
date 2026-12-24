// Turns measurements of a finished video into the Arabic report: what to fix, what to watch, what passed.

// Length limits as the apps state them: Reels past 3 minutes are not recommended to non-followers,
// Shorts end at 3 minutes, TikTok takes uploads up to 60 minutes.
export const TARGETS = {
  reels: { name: 'Instagram Reels', wide: false, limit: 180, over: 'Instagram مش بيرشّح ريلز أطول من 3 دقايق لناس مش متابعينك' },
  shorts: { name: 'YouTube Shorts', wide: false, limit: 180, over: 'أطول من 3 دقايق مش بيتحسب Short' },
  tiktok: { name: 'TikTok', wide: false, limit: 3600, over: 'TikTok مش بيقبل رفع أطول من 60 دقيقة' },
  youtube: { name: 'YouTube (فيديو طويل)', wide: true, limit: Infinity },
}

/**
 * Stretches of at least a second where nothing on screen changes. Each frame is compared with the first of
 * the stretch, so a slow zoom counts as movement and a keyframe's re-encoding does not.
 */
export function stillStretches(frames, size, rate) {
  const count = Math.floor(frames.length / size)
  const allowed = size * 0.00025
  const moved = (a, b) => {
    let changed = 0
    for (let i = 0; i < size; i++) if (Math.abs(frames[a + i] - frames[b + i]) > 18 && ++changed > allowed) return true
    return false
  }
  const still = []
  for (let first = 0, i = 1; i <= count; i++) {
    if (i < count && !moved(first * size, i * size)) continue
    if ((i - first) / rate >= 1) still.push([first / rate, i / rate])
    first = i
  }
  return still
}

export const at = seconds => {
  const whole = Math.round(seconds * 10) / 10
  const rest = whole % 60
  return `${Math.floor(whole / 60)}:${rest < 10 ? '0' : ''}${Number.isInteger(rest) ? rest : rest.toFixed(1)}`
}
const span = ([from, to]) => `من ${at(from)} لـ${at(to)}`
const one = value => Math.round(value * 10) / 10
const overlaps = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.5 * (a[1] - a[0])

/**
 * m: { width, height, duration, fps, variableFps, videoCodec, pixelFormat, hdr, container,
 *      audio: null | { codec, duration, lufs, truePeak, silences: [[from, to]] },
 *      black: [[from, to]], frozen: [[from, to]], firstFrame: { mean, spread }, damaged }
 */
export function judge(m, targetId) {
  const target = TARGETS[targetId]
  const fix = []
  const watch = []
  const ok = []
  const size = `${m.width}×${m.height}`

  if (m.damaged) fix.push('فيه أجزاء في الملف مش بتتقري. صدّره تاني.')

  const ratio = m.width / m.height
  const wanted = target.wide ? 16 / 9 : 9 / 16
  const shortSide = Math.min(m.width, m.height)
  if (Math.abs(ratio - wanted) / wanted > 0.01) {
    const shape = m.width > m.height ? 'عرضي' : m.width < m.height ? 'طولي' : 'مربع'
    fix.push(`المقاس ${size} (${shape})، و${target.name} محتاج ${target.wide ? 'عرضي 16:9' : 'طولي 9:16'}. كده هيبان حواليه فراغ أو يتقص.`)
  } else if (shortSide < 720) {
    fix.push(`المقاس ${size} صغير وهيبان مبكسل. صدّره ${target.wide ? '1920×1080' : '1080×1920'}.`)
  } else if (shortSide < 1080) {
    watch.push(`المقاس ${size}. الشكل صح، بس ${target.wide ? '1920×1080' : '1080×1920'} أنضف.`)
  } else ok.push(`المقاس ${size} مظبوط لـ${target.name}.`)

  if (m.duration < 3) watch.push(`طول الفيديو ${one(m.duration)} ثانية بس. اتأكد إن التصدير كمل.`)
  else if (m.duration > target.limit) fix.push(`الطول ${at(m.duration)}. ${target.over}.`)
  else ok.push(`الطول ${at(m.duration)}.`)

  const rate = Math.round(m.fps * 100) / 100
  // A variable-rate recording has a low average while nothing moves, so it is reported as variable, not slow.
  if (m.variableFps) watch.push(`الفريمات مش ثابتة (بيحصل في تسجيل الموبايل والشاشة). الصوت ممكن يسبق الصورة، فصدّره من المونتاج بـ30.`)
  else if (m.fps < 23) fix.push(`${rate} فريم في الثانية بس، والحركة هتبان متقطعة. صدّره 30.`)
  else if (m.fps > 61) watch.push(`${rate} فريم في الثانية أكتر من اللازم. التطبيق هيقلله، فصدّره 30 أو 60.`)
  else ok.push(`${rate} فريم في الثانية.`)

  if (m.pixelFormat && !/^yuvj?420p$/.test(m.pixelFormat)) fix.push(`صيغة الألوان ${m.pixelFormat} ممكن ما تشتغلش على موبايلات كتير. صدّره MP4 عادي (H.264).`)
  else if (m.videoCodec !== 'h264') watch.push(`الفيديو متشفّر بـ${m.videoCodec.toUpperCase()}. H.264 أضمن في الرفع.`)
  else if (m.audio && m.audio.codec !== 'aac') watch.push(`الصوت متشفّر بـ${m.audio.codec.toUpperCase()}. AAC أضمن في الرفع.`)
  else if (!m.container.includes('mp4')) watch.push('الملف مش MP4. صدّره MP4 عشان يترفع من غير مشاكل.')
  else ok.push('نوع الملف مناسب (MP4 وH.264).')
  if (m.hdr) watch.push('الفيديو HDR، وألوانه ممكن تبان باهتة أو فاقعة بعد الرفع. صدّره SDR.')

  judgeSound(m, { fix, watch, ok })
  judgePicture(m, { fix, watch, ok })
  return { fix, watch, ok }
}

function judgeSound({ audio, duration }, { fix, watch, ok }) {
  if (!audio) return fix.push('مفيش صوت في الملف خالص.')
  if (audio.lufs <= -60) return fix.push('فيه تراك صوت بس ساكت تمامًا. غالبًا الصوت اتقفل أو ما اتصدّرش.')
  const { lufs, truePeak, silences } = audio
  let fine = true
  const report = (list, text) => { fine = false; list.push(text) }
  if (lufs < -20) report(fix, `الصوت واطي قوي (${one(lufs)} LUFS، والمناسب حوالي -14).`)
  else if (lufs < -17) report(watch, `الصوت واطي شوية (${one(lufs)} LUFS، والمناسب حوالي -14).`)
  else if (lufs > -8) report(fix, `الصوت عالي ومضغوط قوي (${one(lufs)} LUFS، والمناسب حوالي -14).`)
  else if (lufs > -11) report(watch, `الصوت عالي شوية (${one(lufs)} LUFS، والمناسب حوالي -14).`)
  if (truePeak >= 0) report(fix, `الصوت بيعدّي أعلى حد (${one(truePeak)} dBTP)، وممكن تسمع خشخشة أو قصّ.`)
  else if (truePeak > -1) report(watch, `أعلى نقطة في الصوت قريبة قوي من الحد (${one(truePeak)} dBTP).`)
  for (const stretch of silences) {
    const [from, to] = stretch
    if (from < 0.1 && to >= 0.7) report(watch, `أول ${one(to)} ثانية ساكتة. اللي بيتفرج هيفتكر الصوت مقفول.`)
    else if (to - from >= 2) report(to - from >= 6 ? fix : watch, `سكوت تام ${span(stretch)}.`)
  }
  if (duration - audio.duration > 1) report(watch, `الصوت بيخلص عند ${at(audio.duration)} والصورة مكمّلة لحد ${at(duration)}.`)
  if (fine) ok.push(`الصوت موجود ومستواه مناسب (${one(lufs)} LUFS، أعلى نقطة ${one(truePeak)} dBTP).`)
}

function judgePicture({ black, frozen, firstFrame, duration }, { fix, watch, ok }) {
  const before = fix.length + watch.length
  const opensBlack = firstFrame.mean < 24 && firstFrame.spread < 12
  if (opensBlack) fix.push('أول فريم أسود. ده اللي الناس بتشوفه قبل ما الفيديو يتحرك.')
  else if (firstFrame.spread < 6) fix.push('أول فريم لون سادة من غير أي حاجة. ابدأ بوش أو نتيجة أو جملة كبيرة.')
  for (const stretch of black) {
    const [from, to] = stretch
    const long = to - from
    if (from < 0.1) {
      if (long >= 0.5) fix.push(`الفيديو بيبدأ بشاشة سودا لمدة ${one(long)} ثانية.`)
    } else if (long >= 0.5) watch.push(`شاشة سودا ${span(stretch)}${to >= duration - 0.2 ? ' في الآخر' : ''}.`)
  }
  // A black stretch is also a still one; say it once.
  const still = frozen.filter(stretch => !black.some(dark => overlaps(stretch, dark)))
  const pauses = []
  for (const stretch of still) {
    const [from, to] = stretch
    const long = to - from
    if (long >= 10) fix.push(`الصورة واقفة تمامًا ${Math.round(long)} ثانية، ${span(stretch)}.`)
    else if (long >= 3) pauses.push(stretch)
    else if (from < 0.1 && long >= 1) watch.push(`أول ${one(long)} ثانية الصورة مش بتتحرك.`)
  }
  if (pauses.length > 3) watch.push(`الصورة بتقف تمامًا ${pauses.length} مرات: ${pauses.map(span).join('، ')}.`)
  else for (const stretch of pauses) watch.push(`الصورة واقفة تمامًا ${span(stretch)}. لو مش قصدك، حط حركة أو قصّها.`)
  if (fix.length + watch.length === before) ok.push('أول فريم فيه صورة، ومفيش شاشة سودا أو صورة واقفة.')
}

export function reportText(name, targetId, result, guessed) {
  const block = (title, lines) => lines.length ? `\n${title}\n${lines.map(line => `• ${line}`).join('\n')}\n` : ''
  const verdict = result.fix.length ? `فيه ${result.fix.length === 1 ? 'حاجة' : result.fix.length === 2 ? 'حاجتين' : `${result.fix.length} حاجات`} لازم ${result.fix.length === 2 ? 'يتصلحوا' : 'تتصلح'} قبل ما تنزّله.`
    : result.watch.length ? 'مفيش حاجة تمنع النشر، بس بص على الملاحظات.' : 'الفحص التقني كله تمام.'
  return `فحص ${name} على مقاييس ${TARGETS[targetId].name}${guessed ? ' (اخترته من شكل الفيديو)' : ''}\n${verdict}\n`
    + block('لازم يتصلح:', result.fix) + block('خد بالك:', result.watch) + block('تمام:', result.ok)
}
