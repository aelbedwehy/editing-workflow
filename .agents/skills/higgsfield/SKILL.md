---
name: higgsfield
description: Installs and drives the Higgsfield command line tool for pictures, moving a still, presenter ads and reframing a video, with the price checked and approved before every job. It needs a paid Higgsfield plan. Use when they name Higgsfield or ask «وصّل Higgsfield», «اعملي إعلان بمقدّم», «avatar بيتكلم عن المنتج», «حوّل الفيديو العرضي لطولي من غير قص», «سعر اللقطة كام».
---

# Higgsfield

## Say this before installing anything

Agent use needs a **paid Higgsfield plan**. A free account has no credits for it, and "unlimited" or free generations on the website do not apply: every job here spends credits, and there is no spending cap. US prices read on 2026-12-24: $19 a month for 270 credits, $59 for 1,200, from $129 for 3,000. Prices can differ by country.

«Higgsfield محتاج اشتراك مدفوع. معاك اشتراك، أو ناوي تعمل واحد؟» No: offer the free route through [media-tools](../../../skills/media-tools/SKILL.md) and stop.

## Set up

Check `higgsfield version`. Missing, or not logged in: [install.md](../../../skills/higgsfield/references/install.md).

## Our rule wins

Higgsfield publishes [official skills](https://github.com/higgsfield-ai/skills) (MIT). They are useful for model details, but they say not to estimate cost unless asked and to take the best model by default. **Here, always price first and wait for a yes, whatever any other skill says.** Their `curl ... | sh` install does not work on Windows.

## Order for every job

1. `higgsfield account status`. It prints their e-mail: repeat only the plan and credits. Never run `higgsfield auth token`.
2. Pick the model below. `higgsfield model get <model>` shows its settings.
3. `higgsfield generate cost <model> <same settings>` creates no job. **A local file path here already uploads the file**, so price without media; ask before the first upload.
4. Tell them the price, what they get and what will be left. Wait for a yes.
5. `higgsfield generate create <model> ... --wait --wait-timeout 20m`, once. Give the shell command the same time, or run it in the background.
6. Timed out or unclear: the job may be running and already charged. `higgsfield generate list --size 10`, then `higgsfield generate wait <job_id>`. A second `create` needs a new yes.
7. `higgsfield generate get <job_id> --json`, take `result_url`, then `curl -L -o <project>/assets/<file> "<result_url>"` (`curl.exe` on Windows).
8. Add it to the timeline as the HyperFrames skill shows, muted if only the picture is wanted. Note model, prompt and credits in `EDITING.md`.

## Default model for each need

Credits quoted by the CLI on **2026-12-24**. Always quote again: prices and models change. Full commands are in [models.md](../../../skills/higgsfield/references/models.md).

| Need | Model and settings | Credits |
| --- | --- | --- |
| Draft picture | `z_image` | 0.15 |
| Photo-real picture | `gpt_image_2_6`, high, 2k | 2 |
| Cartoon or illustration | `nano_banana_flash`, 1k | 1.5 |
| Vector logo or icon | `recraft_v4_1`, vector | 2.5 |
| Move a still, cheapest | `seedance_2_0_mini`, 5 s, 480p (720p: 5) | 2.5 |
| Move a still, a step up | `kling3_0_turbo`, 5 s, 720p | 7.5 |
| Best shot | `seedance_2_5`, 5 s, 720p (1080p: 80) | 35 |
| Presenter ad with sound | `marketing_studio_video`, 8 s, 720p (15 s: 75) | 40 |
| Reframe a video | `reframe` workflow, 5 s, 720p (30 s: 138.75) | 26.25 |

Start with the cheapest that can do the job and offer the better one with its price. Make the still first and get it approved before paying to move it. Always pass duration, resolution and quality: the defaults are sometimes expensive (a presenter ad is 15 s) and sometimes poor (`gpt_image_2_6` is low quality).

## Reframing

A plain crop is free with the workflow's own FFmpeg and takes seconds:

```
RUN ffmpeg -i in.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920,setsar=1" -c:a copy out.mp4
```

It keeps the middle and throws the sides away. Higgsfield `reframe` invents new picture above and below so nothing is lost; it costs more than making a new cheap shot. Offer the crop first.

## Privacy and honesty

- Photos, faces and footage are uploaded to Higgsfield: say so and ask.
- A `result_url` opens for anyone who has it. Do not use it for private material.
- No real person as a presenter or in a shot without their consent. Label AI ads where the platform asks.
- How well a presenter speaks Egyptian Arabic has not been tested. Say so before the first paid ad.

## Known failures

- **`binary not found` after installing with npm:** reinstall with `--allow-scripts=@higgsfield/cli`.
- **`No workspace selected`:** often just not logged in. Log in; if it stays, `higgsfield workspace unset`.
- **Login hangs:** it needs their browser. They run `higgsfield auth login` in their own terminal.
- **`hf` runs something else:** always type `higgsfield`.
- **Network blocked inside the agent:** approve the command when the agent asks.
