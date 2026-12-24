---
name: codex-images
description: AI pictures with Codex's image tool, on the person's ChatGPT plan, with prompts for presenters, products, backgrounds, thumbnails, see-through cut-outs, a repeating character and small photo edits. Use for «اعمل صورة», «ولّد خلفية», «خلفية للثمبنيل», «صورة للمنتج», «عنصر مفرّغ», «عدّل الحاجة دي في الصورة», «نفس الشخصية في مشهد تاني», «قصّني من الصورة» or Codex image generation.
---

# Codex images

Needs ChatGPT **Plus or higher** signed in to Codex. The free plan cannot make pictures here. Each picture uses a few times the plan allowance of an ordinary message, so make one per request and no extra variations unasked.

## Which one are you?

**You are Codex.** Do not run `codex-image make` and do not start `codex exec`. Call your own `image_gen` tool:
- A local reference or a photo to edit: `view_image` it first, then pass its path in `referenced_image_paths` (5 at most).
- A cut-out: set `transparent_background: true`. Asking in the prompt alone paints a fake checkerboard.
- State the shape in the prompt (`Output aspect ratio: 9:16 (portrait).`).
- Copy the result from `~/.codex/generated_images/` into `<project>/assets/`, and check every cut-out: `RUN codex-image check <file>`.

**You are any other agent.** Use the tool. Give the command 10 minutes; a picture usually takes under 2.

```
RUN codex-image check
RUN codex-image make --prompt-file prompt.txt --aspect 9:16 -o <project>/assets/bg.png
RUN codex-image make "..." --ref face.png --aspect 16:9 -o <project>/assets/scene2.png
RUN codex-image make "A paper airplane, ..." --transparent -o <project>/assets/plane.png
```

- `check` alone says whether Codex is installed and signed in; it makes nothing. If it is missing, ask before installing with the command it prints. The person runs `codex login` themselves.
- Upright 9:16 unless `--aspect` is given. With `--ref` the photo's shape is kept.
- `--prompt-file` for anything long or with Arabic or quotes in it.
- It never overwrites. If a run was cut off, run the same command again: a finished picture is collected without making a new one.

A real person's photo used as `--ref` is sent to OpenAI: say so and ask first.

## Prompting

Translate their request into English, and tell them in Arabic what you will ask for. Order: what it is for, subject, place, light, framing, what stays empty, what must not appear. End with `No text, no letters, no logos, no watermark.` Arabic lettering often comes out broken: words are added afterwards as real text.

| Need | Write |
| --- | --- |
| Invented presenter | `Photorealistic portrait of a man in his thirties, short dark hair, olive shirt, friendly, talking to the camera, chest up, soft window light, blurred home office. Natural skin.` |
| Their product | `--ref product.jpg` + `The product in the reference, same shape, colours and label, on a light stone table, soft side light, space above it.` Compare the label letter by letter. |
| Background behind a speaker | `A calm blurred room, warm lamp on one side, no people. Middle and lower third plain, because a person and captions go there.` |
| Thumbnail background | `--aspect 16:9` + `Bold, high contrast, objects only on the left edge, right half plain for a person and a title.` |
| Cut-out element (Vox look) | `--transparent` + `One old brass key, the whole object visible, photographic, crisp edges, no shadow, no outline, no glow.` |
| Same character again | `--ref master.png` + `The same person as the reference: same face, hair and clothes. Now <new scene>.` |
| One change in a photo | `--ref photo.jpg` + `Change only the mug from red to blue. Keep everything else exactly: faces, framing, light, colours, background.` |

**Same character:** make one clear front picture first, keep it as `master.png`, and always reference that file, never the latest result, or the face drifts.

**Editing is repainting.** The tool redraws the whole picture, and it may move, relight or invent things and come out smaller. Show before and after side by side and let them judge the face.

**Cutting a real person out of their own photo is not a job for this tool.** In testing it relit the face and invented the part of the body hidden behind a table. This is free, local and keeps their real pixels. It works on people only, and the first run downloads about 170 MB, which can pass 10 minutes on slow internet, so run that one in the background:

```
RUN hyperframes remove-background photo.jpg -o cutout.png
```

## Result

Open every picture and look before using it: hands, faces, lettering, the empty space you asked for. Sizes are about 941x1672 (9:16), 1672x941 (16:9) and 1254x1254 (1:1); a full vertical frame scales it up slightly. If something is wrong, say what, and ask for one change at a time.

| Exit | Meaning | Do |
| --- | --- | --- |
| 2 | No Codex, or you are Codex | Follow the message |
| 4 | Not signed in | They run `codex login` |
| 5 | Refused, or Codex uses an API key | Refused: change what is asked. API key: it is billed per picture, so ask, then `--api-approved` |
| 6 | Plan limit | Stop and tell them; `/status` inside codex shows the reset. `gemini image` is a paid alternative |
| 7 | Too slow or still running | Run the same command again |
| 8 | Not really transparent | The file is kept. Cut it locally (people), or ask before trying again |
