# Higgsfield commands

Prices quoted on 2026-12-24. Run `generate cost` with your settings, get a yes, then `generate create` with the same settings. Each command is one line so it works in PowerShell too. `higgsfield model list --image` and `--video` show what exists today.

## Pictures

```
higgsfield generate create z_image --prompt "..." --aspect_ratio 9:16 --wait
higgsfield generate create gpt_image_2_6 --prompt "..." --aspect_ratio 9:16 --quality high --resolution 2k --wait
higgsfield generate create nano_banana_flash --prompt "..." --aspect_ratio 9:16 --resolution 1k --wait
higgsfield generate create recraft_v4_1 --prompt "..." --model_type vector --aspect_ratio 9:16 --wait
```

## Move an approved still

```
higgsfield generate create seedance_2_0_mini --prompt "slow push in" --start-image ./still.png --duration 5 --resolution 480p --aspect_ratio 9:16 --generate_audio false --wait --wait-timeout 20m
higgsfield generate create kling3_0_turbo --prompt "slow push in" --start-image ./still.png --duration 5 --resolution 720p --aspect_ratio 9:16 --wait --wait-timeout 20m
higgsfield generate create seedance_2_5 --prompt "slow push in" --mode omni_reference --start-image ./still.png --duration 5 --resolution 720p --aspect_ratio 9:16 --wait --wait-timeout 30m
```

`seedance_2_5` takes a start picture only with `--mode omni_reference`. That mode cannot be priced without media, so price it without the `--mode` and `--start-image` parts; the price was the same on 2026-12-24.

## Presenter ad

1. `higgsfield marketing-studio avatars list --size 20 --json`. Each has a name, gender and `preview_url`. Show three or four and let them choose.
2. Write `avatars.json` in the project: `[{"id":"<avatar id>","type":"preset"}]`
3. Price, then create:

```
higgsfield generate cost marketing_studio_video --prompt "ad" --duration 8 --resolution 720p --generate_audio true
higgsfield generate create marketing_studio_video --prompt "..." --avatars "@avatars.json" --mode ugc --duration 8 --resolution 720p --aspect_ratio 9:16 --generate_audio true --wait --wait-timeout 30m
```

Write `--generate_audio true`, or the ad is silent. Put the exact line the presenter says in quotes in the prompt, short enough for 8 seconds (about 18 words). Show the product with `--start-image ./product.png` or `--image-references`, after they agree to the upload. For their own product page, unboxing and other ad modes see `higgsfield marketing-studio --help` and the official skills.

## Reframe to vertical

Offer the free crop first (in [SKILL.md](../SKILL.md)). `--duration` in the price is the length of their clip in seconds.

```
higgsfield generate cost workflow reframe --duration 5 --resolution 720p
higgsfield generate workflow reframe --video ./source.mp4 --aspect-ratio 9:16 --resolution 720p --wait --wait-timeout 20m
```

One video at a time. Cut it to the part you need first, since the price follows length: `RUN ffmpeg -ss 3 -i long.mp4 -t 5 -c:v libx264 -c:a aac source.mp4`.

## Results

```
higgsfield generate list --size 10
higgsfield generate get <job_id> --json
```

`result_url` in the answer is the file. Download it straight into the project.
