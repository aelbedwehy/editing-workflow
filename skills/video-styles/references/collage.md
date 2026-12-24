# The collage builder (`RUN vox`)

```
RUN vox pieces
RUN vox build <project>/scenes.json --project <project>
```

`build` writes one editable scene per beat (`compositions/vox-NN.html`), copies the art into `assets/vox/`, adds the scene lines to `index.html` itself (and lengthens the video if the scenes run past it), and writes `vox-cues.json` for `RUN sound place`. It costs nothing.

Show the beat list in Arabic (time, headline, pictures) and get a yes before building. Spoken anchors need a corrected `words.json` ([captions](../../captions/SKILL.md)).

```json
{ "words": "words.json",
  "scenes": [
    { "type": "collage", "at": 0, "ground": "red", "headline": "مليون جنيه", "hero": "money",
      "side": ["clock", { "tag": "99 جنيه", "at": "بتسعة وتسعين" }] },
    { "type": "collage", "at": "السؤال هنا", "ground": "cream", "headline": "المنتج ولا السوق؟",
      "pair": [{ "piece": "box", "label": "المنتج" }, { "piece": "crowd", "label": "السوق" }] },
    { "type": "document", "at": "مكتوب في العقد", "source": "عقد الإيجار", "headline": "البند 7",
      "text": "الإيجار بيزيد عشرة في المية كل سنة", "mark": "عشرة في المية" },
    { "type": "number", "at": "يعني في سنة", "value": "840", "unit": "جنيه", "side": ["calendar"] },
    { "type": "photo", "at": "ده أول محل", "image": "assets/shop.jpg", "label": "2019", "until": "وقفلناه" }
  ] }
```

| Type | Needs | Extras |
| --- | --- | --- |
| `collage` | `hero`, or `pair` (two, first sits right), or only `side` | `headline`, up to 4 `side` |
| `document` | `text` (under 260 characters) | `headline`, `source`, `mark` |
| `photo` | `image` (any JPG or PNG) | `headline`, `label`, 2 `side` |
| `number` | `value` (digits count up, a word just lands) | `unit`, `headline`, 2 `side`, `"count": false` |

- **Timing.** `at` is seconds or words copied from `words.json`; without it the scene follows the last one. It ends at the next `at`, or after `duration` seconds or `until` those words. With neither and no next `at` it lasts 4 s. A cutaway inside a talking head always gets `duration` or `until`.
- **A piece** is a cut-out name, a transparent PNG in the project, `{"tag": "..."}` or `{"stamp": "..."}`. Any piece takes `"at"`, `"cross": true` (red X) or `"flip": true`; `hero` and `pair` pieces take `"label"`.
- **Grounds:** `red`, `mustard`, `cream`, `teal`, `charcoal`, `blue`. Change it from scene to scene.
- **Headlines** are two to four words in Arabic, taken from the script. Over about 22 characters they take two lines.
- **`"captions": false`** lets the art use the caption band. Otherwise leave it: captions sit there.

## Their own pictures as pieces

The 14 shipped cut-outs are drawings with no real people or brands. For anything else:

- **Their photo:** `RUN hyperframes remove-background me.jpg -o <project>/assets/me.png` (local and free; the first run downloads a model, so say so). `vox` trims it, prints it in halftone and cuts a paper edge. `{"piece": "assets/me.png", "print": false}` keeps its colours.
- **A new object:** `RUN codex-image make "..." --transparent` ([codex-images](../../codex-images/SKILL.md), uses their ChatGPT plan) or [media-tools](../../media-tools/SKILL.md). Say the cost first. Ask for "a single object, vintage halftone print".

Other people's faces, logos and news pictures need the right to use them. A `document` scene shows only what the source really says; never write a quote, a headline or a source name for them.

## Check

`RUN hyperframes check --json`, then snapshot each scene about 1.5 s after it starts and look. `outside_safe_zone` on an edge is acceptable; an error is not. Then `RUN hyperframes review "<project>"`.

- A rebuild replaces the vox scenes and their lines. A change made inside a scene, or a vox clip they moved in the app, is lost: put changes in `scenes.json`, or edit the project by hand from then on and stop rebuilding.
- `ground`, `accent`, the headline and the number are editable in the desktop app's variables.
- Text that reads small has too many words. Cut words.
- The same JSON works on a wide video. Snapshot `pair` and `document` scenes again after changing the shape.
