# Color review: stop before full processing

## Reference matching loop

When the user supplies a still reference, treat it as a visual target rather than a LUT. Compare
the source and proposal at the beginning, middle and end of every lighting setup. Match the
relationship between skin, dark clothing, neutral walls and practical lights; do not force a
global histogram match that crushes eyes or turns gym backgrounds orange. Iterate in fresh review
directories, changing only a small set of controls per pass: exposure/contrast first, then white
balance, then saturation. Keep a short record of each pass and stop once the visual relationship
is stable across the full source. Show the final before/after review and get explicit approval
before applying or exporting.

Gym and fitness footage: a low-key match must not leave skin gray or desaturated. Keep skin and
muscle tones visibly warm and saturated (boost reds/yellows more than global saturation, add mild
local contrast) while walls, black clothing and LEDs stay controlled. Check arms and faces
specifically before approval.

Use the platform launcher (`bash setup.sh` or `setup.cmd`) from the workflow root.
Keep the recipe and review folders inside the editable project. Never overwrite footage.

1. Ask «تحب الألوان تبقى عاملة إزاي؟ ممكن توصفها، تبعت ريفرنس، أو تسمّي بريست عندك»
   unless already specified. A request for natural correction is a valid direction.
   Inspect representative frames, source color metadata and any supplied reference visually.
   Confirm unknown Log/HDR profiles. Use a matching user-supplied technical `.cube` only when
   needed, never apply it twice. This pipeline targets SDR H.264, not HDR mastering.
2. Write a local JSON recipe. **The agent interprets the description**, not the CLI. Translate
   intent into `look`: `brightness`, `warmth`, `tint` are signed offsets −0.2…0.2;
   `contrast`, `saturation` are multipliers 0.5…1.5. Use `{}` for correction alone. Record the
   wording in `description`. For a reference, specify `reference` (image or video path) and
   optionally `referenceTime` in seconds. Matching uses summary statistics, not an exact LUT.
   For a saved look use `preset` (slug); explicit look values override it. Paths resolve from cwd.

```json
{
  "description": "<user direction>",
  "look": {},
  "sources": [{"input": "<absolute file path>"}, {"input": "<another file path>"}]
}
```

3. Run `bash setup.sh --run color preview <recipe.json> <new-review-dir>`. Each source is
   analyzed independently. Optional source keys: `lut`, `cuts` (replace detection with sorted
   internal seconds, no endpoints), `overrides` (one-based scene number → look adjustments).
   Check detected boundaries against the footage, especially fades, flashes and short shots.
   Correct missed or false splits and rerun into a fresh directory. Review skin, whites, shadows,
   clipping and consistency across cameras. `review.json` records timings, statistics and filters.
4. **Show every PNG inline** with source, scene number and time range. Left is original, right
   proposed. Explain the issue and proposed change per scene. Batch large sets without skipping
   any. Ask for explicit approval of the entire reviewed version and STOP. Never treat a request
   to grade, a generated ID, or partial approval as consent. Revise any disputed shots, regenerate
   and show the new review before asking again.
5. Only after approval run `bash setup.sh --run color apply <review-dir> --approved <review-id>`.
   The ID binds the review, comparisons, LUTs and source bytes, not the user's identity. Keep
   original timing; check audio sync and cuts, record paths and approval in `EDITING.md` and use
   the derived `clip-N-graded.mp4` assets in the edit. This does not authorize an export.

## Save a look

On explicit request run `bash setup.sh --run color save <recipe.json> <lowercase-slug>`.
For save-only requests omit `sources`. Save the creative direction, not scene corrections,
technical LUTs, media or paths. Use a new slug for revisions. List existing JSON names under
`--paths` → `presets` → `colors/`; an empty library is expected. Reuse always requires a fresh review.
