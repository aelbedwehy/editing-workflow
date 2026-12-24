---
name: script-writer
description: Turns a topic or a messy voice note into a video script a real person can say out loud in Egyptian Arabic, with three hooks to choose from, honestly closed loops, a shooting table and clean reading text. Also reviews and fixes a script, writes hooks only, plans a series, and writes voiceover for faceless videos. Use for «اكتبلي سكريبت», «عايز أعمل فيديو عن», «ظبّط السكريبت ده», «اديني هوكات», «اعملي سلسلة», «سكريبت voice over», «حوّل الفويس ده لسكريبت», write a script, hook.
---

# Script writer

The person will read this out loud to a camera. If a line would feel strange said to a friend, it is wrong.

Read [references/voice.md](../../../skills/script-writer/references/voice.md) before writing Arabic. Read [references/hooks.md](../../../skills/script-writer/references/hooks.md) before hooks and [references/structure.md](../../../skills/script-writer/references/structure.md) before the script. Everything except writing a new script is in [references/modes.md](../../../skills/script-writer/references/modes.md).

| They want | Mode |
| --- | --- |
| A script from a topic or a voice note | Write (below) |
| Their script checked or fixed | Review |
| Hooks only | Hooks |
| Several videos from one topic | Series |
| Voice over pictures, no face | Faceless |

## 1. Collect the material

- **Voice note or recording:** `RUN transcript <file>` writes it as text. Exit code 3 means the speech model is missing: ask first, then add `--download`.
- From a ramble, pull out: the one point, every real fact as they said it (numbers, names, prices, what happened), and phrases that sound like them. Keep those phrases in the script.
- Show what you understood in three or four short lines, so a wrong reading is caught before the script.

## 2. At most one question

Ask only if the answer changes the script, and only one. In order of value: the fact the promise depends on, then who the video is for, then what the viewer should do after. Do not ask about length, tone or platform. Take the defaults and say them in one line: vertical, 30 to 45 seconds, talking to camera, one call to action.

If the material is enough, ask nothing and go straight to hooks. They may answer «مش عارف»; then assume and continue.

## 3. Three hooks, then stop

Offer three hooks from three different families, numbered. For each: the spoken line, the words on screen in the first second, and one short reason. Mark the one you would pick. Then wait for the number. «اختار إنت» means yours.

## 4. Write

One idea, one promise made by the hook and paid by the end. Follow the beats for the length, and keep a loop list while writing: what question each loop puts in the viewer's head, the line that opens it, the line that answers it. A loop with no answering line is deleted, not left for "part 2".

## 5. Never invent

No invented numbers, results, prices, dates, names, quotes, testimonials or experiences, and no statistics from memory. Where a fact is needed and missing, write `[ناقص: السعر]` in the line and list every gap at the end. If the hook only works with a fact you do not have, change the hook. Health, money and legal claims need their source.

## 6. Check, then hand over

Before showing anything, verify and fix:

- The hook names something from this video and takes under 3 seconds.
- Something useful arrives in the first third.
- Every loop is answered, in words that answer the question.
- Spoken word count fits the length (about 2.5 words a second).
- No line from the banned list in voice.md, and no two neighbouring sentences with the same shape.

Show the shooting table, then the clean text:

| الوقت | هتقول | على الشاشة | مكتوب على الشاشة |
| --- | --- | --- | --- |

Then list the gaps to fill, and offer the next step in one line (shoot it, then captions).

## Files

Save in `projects/<short-english-name>/`:

- `script.md`: the table, the chosen hook, the loop list and the gaps.
- `script.txt`: only the spoken words, one sentence per line, for reading off a phone or teleprompter. After shooting, `RUN captions listen <video> -o projects/<name>/words.json --script projects/<name>/script.txt` puts these exact words on screen.

A change to one line is edited in both files. Do not record, generate voice or start editing until they accept the script.
