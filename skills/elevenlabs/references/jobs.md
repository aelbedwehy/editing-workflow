# ElevenLabs jobs

Every job follows the order in [SKILL.md](../SKILL.md): balance, estimate, yes, one run, poll, download.

Rough rates from the pricing page, read on 2026-12-24. They are for planning; the `estimate_only` answer is the price. `creative_generate_in_flow` requires a `prompt` even when the input is a file: write one short line saying what to do.

| Job | Call | Model | Rough rate in credits |
| --- | --- | --- | --- |
| Voiceover | `creative_generate_speech` | `eleven_v4` | About 1 per character |
| Sound effect | `creative_generate_in_flow`, `node_type: "sfx"` | `eleven_text_to_sound_v3` | 200 each, or 40 a second |
| Music | `node_type: "music"` | `eleven_music_v2_5` | About 900 a minute |
| Voice isolator | `node_type: "voice-isolator"` | `audio_isolation` | 1,000 a minute |
| Voice changer | `node_type: "voice-changer"` | `eleven_voice_changer_v2` | 1,000 a minute |
| Dubbing | `node_type: "dubbing-video"` or `"dubbing-audio"` | `dubbing_v2_5_video`, `dubbing_v2_5_audio` | 13,500 a minute for each language |
| Lip sync | `node_type: "video-generation"` | `eleven_lipsync_v1` | Not published. Estimate, or ask |

## Sound effect

Check the bundled library first. `model_parameters`: `duration_seconds` 0.5 to 30. Describe the sound in English, up to 450 characters: "heavy wooden door slams shut, small room, no voices".

## Music

`model_parameters`: `duration_seconds` 3 to 600, `instrumental: true` under speech. On the free plan the track cannot be downloaded or used commercially: say so before estimating. Place the file with [sound-effects](../../sound-effects/SKILL.md), which keeps it under the voice.

## Upload a local file

Needed for the isolator, voice changer, dubbing and lip sync. Say the file goes to ElevenLabs and get a yes first.

1. Size in bytes: `RUN ffprobe -v error -show_entries format=size -of csv=p=0 <file>`.
2. `creative_create_asset_upload` with the name, the MIME type (`audio/mpeg`, `audio/wav`, `audio/mp4`, `video/mp4`, `video/quicktime`) and that size.
3. `curl -X PUT -H "Content-Type: <the same type>" --data-binary "@<file>" "<upload_url>"` (`curl.exe` on Windows).
4. `creative_finalize_asset_upload` with the `asset_id` and your `flow_id`. Call it again while it says `processing`.
5. Pass the returned `node_id` in `connect_from`.

## Noisy recording

**Free first.** This removes steady noise such as a fan, an air conditioner or hiss, and leaves the original alone:

```
RUN ffmpeg -i in.mp4 -c:v copy -af "highpass=f=80,afftdn=nr=20:nf=-25" -c:a aac -b:a 192k clean.mp4
```

For a sound file drop `-c:v copy` and write `clean.wav` without the two `-c:a` options. Have them listen to both. A voice that sounds watery or muffled: use `nr=12`. It will not remove music, traffic horns, other people talking or a room echo. For those, the voice isolator.

## Voice changer

Their recording in, the same words and timing out in another voice. Put the `voice_id` they picked by ear in `model_parameters`, and connect their recording. Never use it to sound like a real person who has not agreed.

## Dubbing

`model_parameters`: `target_language_code` (`en`, `fr`, `ar-EG` for Egyptian). Connect the video or audio. Free dubs carry a watermark, and 10,000 free credits is under one minute. Check names and numbers in the result: the person should watch it before publishing. Cheaper route: translate the captions and keep their real voice.

## Lip sync

It moves the lips in an existing video to match a sound track. It does not animate a still photo. Expect it to need a paid plan: ElevenLabs does not say, and video generation is paid only.

1. Upload the video, and the new audio if there is one, both on one flow.
2. `creative_generate_in_flow` with both `node_id`s in `connect_from`, `estimate_only: true`.
3. The cost follows the video's length, so cut the video to the part that needs it first.

Only for the person's own face or one whose owner agreed. Say in the post that it was edited with AI where the platform asks.
