# 15. Polaroid

Base id: `video-styles/polaroid`

## Choose it when

A person on camera tells something with things in it: where they started, a customer, a product's journey, "what people told me". Warm and personal. Not for data, screens or a formal business update.

## Look

The speaker as shot, never filtered or framed. Around them, paper: a taped polaroid, a torn quote card, a sticky note, moving in a few visible steps like stop motion. One paper thing at a time, beside, above or below the face, never on it. Use their photos; the built-in ones are placeholders, so replace them or leave the scene out.

## Captions

`paper-strip`. Captions stay off while a paper thing is at the bottom or a stack fills the frame: its handwriting is the text. They stay on beside a top corner card. Make a copy of `words.json` named `words-camera.json`, delete from the copy the words said during bottom and full scenes, and build from it:

```
RUN captions build <project>/words-camera.json --style paper-strip --project <project>
```

Paste the printed `mount` line into `index.html` once ([captions](../../captions/SKILL.md)).

## Pace

- One paper thing every 6 to 10 seconds, 3 to 4 seconds each. Between them, only the face.
- It lands on the word it shows.
- A stack is 4 to 8 seconds, one print per item, at least 1.3 seconds apart; at most one in a short.

## Scenes and tools

| Need | Command |
| --- | --- |
| A photo of what they mention | `RUN scene add polaroid-side --project <dir> --at "said words" --set picture=<photo.jpg> --set note="أول محل لينا" --set stamp="صيف 2019"` |
| A sentence someone said, or the key line | `RUN scene add paper-note --project <dir> --at "said words" --set kicker="قالولي" --set text="محدش هيشتري منك أونلاين" --set mark="محدش هيشتري @said word"` |
| A short reminder | the same with `--set shape=sticky` |
| Several moments in order | `RUN scene add paper-stack --project <dir> --at "first words" --until "last words" --set title="إزاي بدأنا" --set "notes=أول محل \| أول 20 طلب @said words \| ولسه بنرسم @said words" --set "pictures=a.jpg \| b.jpg \| c.jpg"` |

Type a plain `|` between items (it is escaped above only for the table).

- **Place** (`polaroid-side`, `paper-note`): `spot` is `bottom` (note) or `bottom-right`, `bottom-left` (polaroid), or `top-left`, `top-right`. `drop=60` moves it down, `drop=-60` up.
- **Look at a snapshot of each one.** If it touches the chin, add `drop`. A top corner is only free on the side away from the head.
- `note` up to about 5 words, `text` up to about 12, `mark` copied exactly from `text` (after `@`: when the marker passes), `notes` 2 to 5.
- `stamp` only when they gave the date; otherwise `--set stamp=`. `kicker` may be empty too.

## Sound

Their voice, plus paper: `RUN sound place <project>/shot-cues.json --project <project>`. A warm quiet bed only if they ask and have the right to the track.

## Never

- Paper on the eyes or mouth, or two paper things together.
- A real person's photo, message or quote without the right to use it.
- A quote, date or number they did not say.
- A colour or film filter on their face.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Show the list in Arabic: time, thing, what is written, which photo. Ask for photos. Get a yes.
3. `RUN scene add ...` for each. The same `--id shot-01` replaces one.
4. Snapshot each (`RUN hyperframes snapshot <project> --at 2,6`) and fix places.
5. `words-camera.json`, captions, sound.
6. `RUN hyperframes check --json`, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
