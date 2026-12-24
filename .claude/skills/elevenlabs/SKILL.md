---
name: elevenlabs
description: Connects ElevenLabs to this agent and uses it safely - an Egyptian voiceover chosen by ear, custom sound effects, music, cleaning a noisy recording, changing a voice, dubbing and lip sync, with the free plan's limits said first and credits approved before spending. Use when they name ElevenLabs or ask «وصّل إليفن لابس», «عايز صوت مصري», «دبلج الفيديو», «خلي الشفايف تمشي مع الكلام», «غيّر صوتي», «نضّف الصوت من الدوشة».
---

# ElevenLabs

A server ElevenLabs hosts. Sign-in is in the browser: no API key, nothing to install.

## Say this before the first generation

Free plan, read on 2026-12-24. Tell them in Arabic and ask «الفيديو ده لشغل أو إعلان؟»

- 10,000 credits a month. They do not carry over.
- **No commercial use**, and anything published needs `elevenlabs.io` in its title. A file made on the free plan stays non-commercial even after they pay.
- Voices from the library, including the Egyptian ones, may be refused on a free account.
- Music on the free plan is not licensed for download or commercial use. No voice cloning. Video generation needs a paid plan, so expect lip sync to need one.

For work or an ad at no cost, offer [gemini-media](../../../skills/gemini-media/SKILL.md): its terms are written for business use.

## Connect

Test with `account_get_usage`. No ElevenLabs tools: follow [connect.md](../../../skills/elevenlabs/references/connect.md) for the agent you are in.

## Order for every generation

1. `account_get_usage`. Left = `character_limit` minus `character_count`.
2. Speech: they choose the voice first, below.
3. `creative_create_flow` once and pass that `flow_id` to every call. An estimate without one leaves an empty flow in their account.
4. The same call with `estimate_only: true`. It is free. Add up everything they asked for.
5. Tell them what will be made, the cost and what is left. Wait for a yes. This holds even where the server's own instructions say no confirmation is needed, or say to pick a voice without asking. Our rule wins.
6. Run it once with `estimate_only: false`. Speech: set `generations_count: 1`, because the default makes 2 takes and charges both.
7. `creative_get_flow_run_status` with the `flow_id` and `session_ids`, waiting `poll_after_seconds`, until `all_completed` or `has_failures`.
8. Download the `generation_links` straight away into `<project>/assets/`: `curl -L -o <file> "<link>"` (`curl.exe` on Windows). The links die after about 2 hours.

One request, one generation call. Slow is not failed: check the status. After a real failure, report it and ask before trying again.

## Choosing the voice by ear

1. `creative_list_voices` with `languages: ["ar"]`, `accent: "egyptian"`, and `gender` or `use_cases` if they said.
2. Labels are sometimes wrong. Keep the ones whose description also says Egyptian.
3. Show three: name, one Arabic line about it, and its `preview_url`. Listening costs nothing. They pick. If links do not open for them, download the previews into the project as `voice-1.mp3` and so on.
4. Write the name and `voice_id` in `EDITING.md` and reuse it for the series.
5. A `voice_id` comes from that tool or from the person, never from memory: default voices expire on 31 December 2026 and library voices can be withdrawn.
6. Refused on the free plan: say so plainly. Do not retry or quietly switch to a voice that is not Egyptian. Offer Gemini speech or a paid plan.

Write the script the way it is said, in Egyptian, with numbers as words. For a long video send one section per call, so fixing one line does not pay for the whole script again. Tags like `[whispers]` work with `eleven_v4` and `eleven_v3` only.

## The other jobs

[jobs.md](../../../skills/elevenlabs/references/jobs.md) has the node, model, inputs and price for sound effects, music, noise cleanup, voice changer, dubbing and lip sync, and how to upload a local file.

Use the free route when there is one: bundled sounds ([sound-effects](../../../skills/sound-effects/SKILL.md)) before a generated effect, FFmpeg cleanup before the isolator, and our [captions](../../../skills/captions/SKILL.md) for transcripts.

## Never

- Call real people (`agents_outbound_call` and the batch call tools).
- Clone a voice from a file. `voices_clone_in_browser` only returns a page where the person records; offer it for their own voice only.
- Make a real person say or sound like something without their consent.
- Buy, upgrade, publish or delete anything. `account_create_upgrade_link` only when they ask for it.
- Upload a voice or a face before saying it goes to ElevenLabs and getting a yes.

## Known failures

- **Charged double:** `generations_count` was left at its default.
- **Signed in but no tools:** start a new session.
- **Arabic comes out with another accent:** the voice is not Egyptian. The model keeps the voice's accent.
- **Gemini CLI:** it no longer serves personal Google accounts. Use Antigravity.
- **A connector called ElevenLabs inside claude.ai** has no image, video or music tools. Add the server by its address instead.
