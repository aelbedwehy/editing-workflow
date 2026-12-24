---
name: media-tools
description: The front door for any media the video does not have yet - voice, music, sound effect, picture, video shot, presenter, dubbing, lip sync, noise cleanup or cropping. Picks the tool, says why, what it costs and which account it needs, free route first, and checks which tools are connected without spending. Use for «محتاج صوت», «محتاج مزيكا», «اعملي صورة», «عايز لقطة لمطعم», «حرّك الصورة دي», «أنهي أداة أستعمل», «ده هيكلف كام», «أنهي أدوات متوصلة عندي».
---

# Media tools

Choose the tool, say what it will cost, then follow that tool's skill.

## How to answer

1. **They named a tool? Use it.** If it is not connected or cannot do the job, say why, offer the other route and wait. Never swap it silently.
2. Otherwise take the row below and try the free column first.
3. Say four things in two or three lines: the tool, why this one, what it costs, what account it needs.
4. Free and local: start. Anything paid: the money rules at the bottom.

Ask one question only when the answer changes the tool, such as «ده لشغل أو إعلان؟» before a free-plan voice.

## Pick by need

| They need | Free first | When free is not enough |
| --- | --- | --- |
| Egyptian voiceover | Gemini speech: [gemini-media](../../../skills/gemini-media/SKILL.md) | Other voices, picked by ear: [elevenlabs](../../../skills/elevenlabs/SKILL.md). Free plan is not for commercial use |
| Sound effect | The bundled library: [sound-effects](../../../skills/sound-effects/SKILL.md) | A custom sound: [elevenlabs](../../../skills/elevenlabs/SKILL.md) |
| Music | A track they have the right to use, placed by [sound-effects](../../../skills/sound-effects/SKILL.md). No music is bundled | Gemini music (billing) or ElevenLabs (paid plan for commercial use) |
| Picture, product shot, keyframe | A Flow still, 0 credits: [google-flow](../../../skills/google-flow/SKILL.md) | ChatGPT Plus: [codex-images](../../../skills/codex-images/SKILL.md). [higgsfield](../../../skills/higgsfield/SKILL.md), Gemini billing |
| Text, chart, map, diagram, title card, drawn animation | HyperFrames: [explain-board](../../../skills/explain-board/SKILL.md), [video-styles](../../../skills/video-styles/SKILL.md) | Nothing to pay. Do not generate these: AI garbles Arabic text |
| Thumbnail | [thumbnail](../../../skills/thumbnail/SKILL.md) | |
| Video shot, a picture that moves | A few Flow clips from the daily free credits | A paid Google AI plan, or [higgsfield](../../../skills/higgsfield/SKILL.md) |
| A person presenting an ad | They film themselves on the phone | A generated presenter: [higgsfield](../../../skills/higgsfield/SKILL.md) |
| Captions, transcript | [captions](../../../skills/captions/SKILL.md), on this computer | |
| Noisy recording | FFmpeg cleanup, command in [elevenlabs](../../../skills/elevenlabs/references/jobs.md) | ElevenLabs voice isolator |
| Change a voice, dub, lip sync | Instead of dubbing: translated captions | [elevenlabs](../../../skills/elevenlabs/SKILL.md) |
| Wide video into vertical | A crop: `RUN ffmpeg -i in.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920,setsar=1" -c:a copy out.mp4` | Higgsfield reframe invents the missing top and bottom |

The crop keeps the middle of the picture. Look at a frame: if the person is off centre, set the left edge with `crop=ih*9/16:ih:<x>:0`.

A generated shot is illustration. Never fake the person speaking or a real event, and never show one as proof of what a real product does.

## Costs and accounts

Read on 2026-12-24. Prices change, so quote the live price from the tool before spending.

| Tool | Account | Free | Paid |
| --- | --- | --- | --- |
| HyperFrames, FFmpeg, captions, bundled sounds | None | Everything | Nothing |
| Gemini speech | Google, 18 or older, an API key | Speech only, with a daily limit. Google may read free-tier text, so nothing private | Billing, usually $5 minimum. Speech is then charged too |
| Google Flow | Google, 18 or older | 50 credits a day. Stills 0 (20 a day on the default model). Video 1 a second at 360p, 3 at 720p, may be refused 4 to 7 pm Egypt time | A Google AI plan |
| Codex images | ChatGPT Plus or higher | None on the Free plan | Counts against Codex limits (Plus is $20 a month) |
| ElevenLabs | ElevenLabs, 18 or older | 10,000 credits a month, not commercial, their name in the title | From $6 a month |
| Higgsfield | Higgsfield with a paid plan, 18 or older | Nothing for agent use | From $19 a month for 270 credits |

50 free Flow credits is about six 8-second clips at 360p, or two at 720p.

## «أنهي أدوات متوصلة عندي؟»

Spend nothing. Never generate something to test a connection.

1. Look at your own tools for names containing `elevenlabs`, `flow` or `higgsfield`, including ones you load on demand.
2. Confirm with the checks below. Run the `mcp list` of the agent you are in.

| Check | Tells you |
| --- | --- |
| `claude mcp list`, `codex mcp list`, `opencode mcp list` or `agy mcp list` | Which servers are added. Only your own tools prove one is signed in. OpenCode can answer "none" on its first call: run it again |
| `account_get_usage` | ElevenLabs signed in, credits left |
| `flow_status` | Flow signed in, credits left. It may open the Flow Chrome window |
| `higgsfield version`, then `higgsfield account status` | Installed and logged in. The output shows their e-mail: repeat only plan and credits |
| `codex login status` | Codex images available, on a Plus plan or higher |
| `RUN gemini key --check` | Gemini key there, billing on or off |

3. Answer as a short list: شغال من غير حاجة، متوصل، محتاج دخول، مش متسطّب. Add the one thing worth connecting for what they are making. Do not push a paid one.

## Money and privacy

- Free and local things run without asking.
- Paid: get the price from the tool, tell them the price, what they get and what is left, wait for a yes. One yes covers one request. «بسرعة» is not a yes. Price unknown: say so and ask.
- Say it like this: «هعملها بـ Higgsfield: لقطة 5 ثواني بـ 2.5 credit، ومعاك 270. أبدأ؟»
- Never repeat a paid call because it looks slow or failed. Check its status first.
- A face, a voice or private footage leaving the computer: name the service and ask first.
- Keys are never typed into the chat, printed or committed.
- Note the tool, prompt and cost of anything generated in the project's `EDITING.md`.
