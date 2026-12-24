# 23. Hologram

Base id: `video-styles/hologram`

## Choose it when

The speaker breaks down a concrete object, tool, habit, or product: specs, pros and cons, settings, or key facts about a phone, laptop, package, book, coffee, or car. Works best cut between the speaker on camera and full-screen hologram scans. Not for pure stories or emotional talks with no concrete thing to scan.

## Look

Near-black cyan-tinted stage, subtle dot grid, rotating round projector pad, glowing 3D perspective wireframe, rising laser scan plane, and floating dust. One cold hue (`accent`) carries the stage and wireframes; one warm accent (`accent2`) lights up locked values and the active target box. The speaker's footage stays natural as shot: never filter or draw over their face.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)) on the camera parts only; turn captions off while `holo-scan` is up so the data cards own the lower frame. Copy `words.json` to `words-camera.json`, delete words said during `holo-scan` scenes, and build from it:

```
RUN captions build <project>/words-camera.json --style word-highlight --project <project>
```

Paste the printed `mount` line into `index.html` once.

## Pace

- Open on the speaker for 2 to 3 seconds, then hard cut into `holo-scan` on the noun they name.
- Each `holo-scan` lasts 4 to 6 seconds with 2 to 4 locked points spaced 0.8 to 1.8 seconds apart.
- Alternate back to the speaker's face between scans; keep their face on screen 35 to 45% of the video.

## Scenes and tools

| Need | Command |
| --- | --- |
| Scan a 3D object with locked parts and data cards | `RUN scene add holo-scan --project <dir> --at "first words" --duration 5 --set object=phone --set "title=الموبايل" --set "mode=مسح هولوجرام" --set "points=الإشعارات = مقفولة @الإشعارات \| البطارية = 18 ساعة @البطارية \| التركيز = كامل @التركيز"` |

Type a plain `|` between items (escaped above only for the table).

- `object`: pick the closest of the 6 built-in 3D SVG wireframes: `phone`, `box`, `book`, `coffee`, `car`, `laptop`.
- `title`: 1 to 3 words naming the subject. `mode`: short status tag, or empty (`--set mode=`).
- `points`: 2 to 4 items shaped `الاسم = القيمة @كلمة من words.json`. Each value must be a real fact or state the speaker actually says.

## Sound

Their voice leads. `RUN sound place <project>/shot-cues.json --project <project>` places the power-on whoosh and target-lock clicks inside the HUD scenes. No music bed unless they ask and own the rights.

## Never

- Invented specs, scores, percentages, or numbers the speaker did not say.
- Any colour grade, scanline filter, or HUD overlay on the speaker's face.
- More than 4 points in one scan, or long sentences inside a value box (keep values to 1 to 3 words).
- Captions running on top of `holo-scan` cards.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Show the scan list in Arabic: time, 3D object (`phone` / `box` / `book` / `coffee` / `car` / `laptop`), title, and the 2 to 4 label-value pairs. Get a yes.
3. `RUN scene add holo-scan ...` for each scan, anchoring points with `@said words`.
4. Build `word-highlight` captions from `words-camera.json`, then run sound.
5. `RUN hyperframes check --json`, snapshot each scan, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
