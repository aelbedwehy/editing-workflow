# HyperFrames preview and source media

## Sources and performance

1. Start with the named source in `~/Downloads/` or an explicit path. An existing project may
   point to older media in `inbox/`. Keep its references valid and leave originals in place.
2. Create new editable projects in `projects/YYYY-MM-DD-<slug>/`. Use existing projects in place.
   Keep the composition's media paths project-relative. Reuse an existing compatible project
   asset when possible. For long sources, stage only the chosen excerpts under `assets/`.
3. Probe with `ffprobe` before converting. If a clip already plays and seeks smoothly, use it
   directly. For browser-incompatible or heavy footage, prefer a cached HyperFrames authoring
   proxy or create a lightweight copy of the specific excerpt ([clean-cut](../../clean-cut/SKILL.md)
   already makes one for talking videos). Record the original path and the
   original in/out points in the project's local `EDITING.md` when using a derived asset. Reuse
   that file when the source and range match.
4. Reuse supplied subtitles or earlier timestamped transcripts. When a transcript is needed,
   transcribe the audio for the selected range. Keep preview timings and captions aligned with
   the source. When exporting from a proxy-based edit, verify the in/out points and audio sync
   after relinking to the matching full-quality media.

For a heavy excerpt that scrubs poorly, this creates a browser-friendly H.264/AAC asset with
its long edge capped at 960 pixels. It is an input for the timeline, not an export.

```
RUN ffmpeg -nostdin -n -ss <in> -i "<source>" -t <seconds> -map 0:v:0 -map "0:a:0?" -vf "scale=w='min(iw,960)':h='min(ih,960)':force_original_aspect_ratio=decrease:force_divisible_by=2" -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -c:a aac -movflags +faststart "<project>/assets/<name>.mp4"
```

## Edit and hand off

Run every tool through the launcher (`RUN`, defined in [AGENTS.md](../../../AGENTS.md)) from the
editable project, FFmpeg and FFprobe included.

- Modify the requested scenes, cuts, captions or layers in the existing editable composition.
  For several variants, open and check the requested variants only. A request for script text
  alone ends with editable text.
- Run `RUN hyperframes check --json` from the project directory. For a small revision, use
  `--at <timestamps>` to check the edited interval and its boundaries, and use targeted
  snapshots if needed.
- For every finished cut, revision and variant, run `RUN hyperframes review "<project-dir>"`.
  This opens the editable timeline in the local HyperFrames desktop app.
  This handoff overrides generic skill suggestions to send a browser link or offer to open later.
  Give the folder and timestamps. Before further edits run `RUN hyperframes catch-up`
  from that project and preserve the user's manual changes.
- Only export on explicit request. From the project run
  `RUN hyperframes render . --quality delivery -o "<absolute-export-path>.mp4"`,
  under `exports/YYYY-MM-DD-<slug>/`. A successful render reopens that same project automatically.
  Verify the export separately. Never substitute an MP4 or a preview URL for the editable handoff.
- If opening fails, report the folder and exact error. Repair missing components with setup,
  resolve any reported preview lock, then retry review alone. Never repeat a successful export
  just to reopen the app. If the app prompts for access, let the user complete it locally.
