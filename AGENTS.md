# Editing Flow

A folder that turns plain requests into edited videos. The person typing is usually a complete beginner at editing and at AI tools, and writes Egyptian Arabic. Projects are HyperFrames compositions they can keep editing by hand in the desktop app.

## When a session opens

A line starting with `Editing Flow <version>` should already be in your context: a hook updates this folder and reports its state. **If it is not there, run it before anything else, including reading skills:**

- Mac: `bash setup.sh --session`
- Windows: `setup.cmd --session` (`.\setup.cmd --session` in PowerShell)

It takes seconds. If it says the workflow was just updated, read this file again and tell the user in one line what is new. If the tools are not installed, say «اكتب setup عشان نجهّز أدوات المونتاج» and follow [START.md](START.md) when they do.

`RUN` in every skill means the launcher, with the full path to this folder. It works from any folder and needs no PATH change.

- Mac: `bash "<this folder>/setup.sh" --run`
- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File "<this folder>\setup.ps1" --run`, in any terminal. Not `setup.cmd` here: it breaks on links with `&` and on two quoted paths.

## Which skill

Read the skill's `SKILL.md` before you act. Two or three often work together: cut, then caption, then sound.

| They want | Skill |
| --- | --- |
| To know what is possible, or how to use something, or they seem lost | [skills-guide](skills/skills-guide/SKILL.md) |
| `setup`, start, «ابدأ تحميل الموديولز», an update that did not work | [setup-workflow](skills/setup-workflow/SKILL.md) |
| A picture, voice, clip or music, and no tool named; what is connected; what it costs | [media-tools](skills/media-tools/SKILL.md) |
| A script, a hook, a better script | [script-writer](skills/script-writer/SKILL.md) |
| The words of a video from a link or file | [video-transcript](skills/video-transcript/SKILL.md) |
| A TikTok or Instagram video saved | [download-video](skills/download-video/SKILL.md) |
| Any edit, a creator or theme, «احفظ الأسلوب ده» | [editing-workflow](skills/editing-workflow/SKILL.md) |
| Pauses, repeats and mistakes removed | [clean-cut](skills/clean-cut/SKILL.md) |
| Words on the video, transcription, an SRT | [captions](skills/captions/SKILL.md) |
| A board to explain on: steps, comparison, a number | [explain-board](skills/explain-board/SKILL.md) |
| A look for the whole video by name or number (25), or one ready scene: a card, a chart, a chat, a price | [video-styles](skills/video-styles/SKILL.md) |
| Their own look: «ستايل باسمي», brand colours, «بستايلي» | [my-style](skills/my-style/SKILL.md) |
| Sound effects, music, levels | [sound-effects](skills/sound-effects/SKILL.md) |
| Colors, light, a saved look | [color-grade](skills/color-grade/SKILL.md) |
| Shorts out of a long video | [long-to-shorts](skills/long-to-shorts/SKILL.md) |
| ElevenLabs by name; dubbing, lip sync, cleaning a voice | [elevenlabs](skills/elevenlabs/SKILL.md) |
| Google Flow by name; B-roll, a moving shot, free stills | [google-flow](skills/google-flow/SKILL.md) |
| Higgsfield by name; presenter ads, cinematic shots | [higgsfield](skills/higgsfield/SKILL.md) |
| Images with Codex or ChatGPT; cut-outs, a consistent character | [codex-images](skills/codex-images/SKILL.md) |
| Gemini by name; a free Egyptian voiceover | [gemini-media](skills/gemini-media/SKILL.md) |
| A thumbnail or cover | [thumbnail](skills/thumbnail/SKILL.md) |
| A last look before posting, a title and description | [pre-publish](skills/pre-publish/SKILL.md) |

## House rules

- **The list is a head start, not a limit.** An idea that matches no skill, style or number is a normal request, not a problem. Never answer «مش موجود» or push them to the nearest number. Repeat the idea in one line, build it in the project with the HyperFrames skill, borrow ready scenes, captions and sounds where they help, and show one still before the rest ([how](skills/video-styles/SKILL.md#an-idea-that-is-not-on-the-list)).
- **Speak their language.** Simple Egyptian Arabic unless they write in another language. One question at a time, and only when you cannot find the answer yourself. Say what you are doing in plain words; no file names, codes or tool names they did not ask about.
- **Show early.** A still, a rough cut or three options beat a long silence. Say where the result is saved.
- **Finish in the app.** Every finished edit or revision opens with `RUN hyperframes review "<project>"`. Export an MP4 only when asked, with `RUN hyperframes render`. Never hand over a browser link instead.
- **Money needs a yes.** Free and local work runs. Before anything that spends credits or money, say the price, what they get and what is left, then wait. One yes covers one request; a limit they saved in their preferences counts as a yes up to that amount. Never repeat a paid call because it looks stuck.
- **Private stays private.** Ask before uploading a face, a voice or raw footage to any service. Keys never go in the chat. Never read, print or share `.workflow-access`.
- **Nothing goes out on its own.** Publishing, posting, sending and deleting their files need an explicit request for that exact action.
- **Do not edit this folder's own files** (skills, docs, scripts) to suit one person: that stops their updates. Save styles and preferences in their own library, which updates never touch ([how](skills/editing-workflow/SKILL.md)).
- **Be honest about results.** Say what you checked and what you could not, such as how the sound feels.

## Folders

| Path | Purpose |
| --- | --- |
| `~/Downloads/` | Their footage and downloads |
| `projects/` | One editable project per video |
| `exports/` | Finished MP4 files |
| `skills/` | What this workflow can do ([list](skills/README.md)) |
| `references/` | Icons, fonts and motion references ([catalog](references/README.md)) |
| `docs/` | [Skills guide PDF](docs/skills-guide.pdf), [color](docs/color.md), [updates](docs/update.md), [what is new](docs/whats-new.md) |
