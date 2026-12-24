# 11. News

Base id: `video-styles/news`

## Choose it when

The video covers a real update, industry shift, policy change or short news roundup that must read cleanly with the sound off. Works with a presenter on camera plus cutaways to sources and checklists. Not for personal opinions dressed up as breaking news, or casual stories with no source.

## Look

An independent show desk, never a real TV channel: deep charcoal (`bg`), warm archival paper (`panel`), editorial amber (`accent`) for category tabs, keyword blocks, highlights and ticks, and restrained crimson (`accent2`) for thin accent rules. The presenter's footage stays as shot: no colour filter, no scrolling ticker crawl, no real channel logo or fake «عاجل» badge.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)) on shorts (`line-plate` on wide), so every spoken sentence reads with the sound off. All three scenes detect `captions` in `index.html` and shift up above the caption band automatically (`news-document` hides `takeaway` and `news-rundown` compacts its rows).

## Pace

- Open on camera with `news-headline` on the first clear sentence (3 to 5 seconds).
- Cut hard to `news-document` (4 to 6 seconds) whenever a source or report is quoted, and back to the face between cards.
- Close (or open a multi-point story) with `news-rundown` (4 to 7 seconds), ticking each point off as it is spoken.

## Scenes and tools

| Need | Command |
| --- | --- |
| Strap over the footage | `RUN scene add news-headline --project <dir> --at "first words" --until "last words" --set tab="01 · تكنولوجيا" --set headline="أداة مجانية وفّرت نص وقت المونتاج" --set "mark=نص وقت المونتاج @نص" --set sub="ملخص مستقل · بدون إعلانات"` |
| Quoted source with highlight | `RUN scene add news-document --project <dir> --at "first words" --until "last words" --set source="تقرير المحتوى · 2026" --set heading="النتائج" --set quote="..." --set "mark=السطر المهم @الكلمة"` |
| Points ticked off | `RUN scene add news-rundown --project <dir> --at "first words" --until "last words" --set kicker="الخلاصة" --set title="إيه اللي اتغيّر؟" --set "items=النقطة الأولى @كلمة \| التانية @كلمة \| التالتة @كلمة"` |

Type a plain `|` between items (escaped above only for the table).

- **news-headline:** `mark` must be copied verbatim from `headline` (optional `@spoken words` times the colour block). `--set tag=` hides the top show badge; `--set sub=` hides the bottom line. Use `--set drop=40` (or `-40`) if the strap touches the chin.
- **news-document:** always pass the real `source` and date; leaving `source` empty prints a red warning on screen. `mark` is copied verbatim from `quote`. `takeaway` shows only when captions are off.
- **news-rundown:** default `mode=tick` shows all 2 to 5 points and ticks each off on its spoken word; `--set mode=list` reveals points one by one.

## Sound

Their voice, plus `RUN sound place <project>/shot-cues.json --project <project>`: strap whoosh, keyword pop, highlight sweep and rundown ticks. No news-theme music or orchestral stingers.

## Never

- Presenting personal opinion, rumours or commentary as verified news. Label analysis clearly as opinion.
- Copying a real TV channel's name, logo, colours, ticker crawl or fake «عاجل / مباشر» alarms.
- Inventing a quote, statistic or document, or shipping `news-document` without a real source and date.
- Putting the strap over the presenter's face or mouth.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Verify every source, quote and point with the person. Show the scene list (times, headlines, quotes, sources) and get a yes.
3. `RUN captions build <project>/words.json --style word-highlight --project <project>` (paste its `mount` line into `index.html` once), then `RUN scene add ...` for each scene.
4. Sound, `RUN hyperframes check --json`, a snapshot of every strap, document and rundown, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
