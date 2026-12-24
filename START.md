# Start

افتح الفولدر في المساعد واكتب **setup**. هتشوف إيه اللي جاهز وإيه اللي بيتسطّب وفاضل كام خطوة. لما تظهر كلمة **READY** ابدأ، وأول سؤال ينفع تسأله: «إيه اللي أقدر أعمله هنا؟»

لو Codex سألك عن hooks: في الـ Terminal اختار **Trust all and continue**، وفي برنامج Codex دوس **Review hooks** ووافق. دي اللي بتخلّي الوركفلو يحدّث نفسه كل ما تفتحه.

---

The rest is for the agent.

## Where to work

Setup has to run on the computer that will do the editing. If this session only reads the web or runs on another machine, tell the user to paste the same link into a local agent (Claude Code, Codex, OpenCode or Antigravity) on their Mac or PC. If they asked for a review or an explanation of this page, do that instead of installing.

1. Use the open folder that holds this file, whatever its name. Never replace a copy the user was given with another build, and keep their local edits.
2. Only when there is no local copy: `git clone https://github.com/aelbedwehy/editing-workflow.git`.
   No Git? Offer to install it first (Mac: `xcode-select --install`, Windows: `winget install --id Git.Git -e`), because a cloned copy updates itself. If they prefer not to, extract the [main-branch ZIP](https://github.com/aelbedwehy/editing-workflow/archive/refs/heads/main.zip) and say that this copy will not update on its own.
3. Read `AGENTS.md`, then run the installer.

## Install

| System | Command |
| --- | --- |
| Mac | `bash setup.sh` |
| Windows | `setup.cmd` in Command Prompt, `.\setup.cmd` in PowerShell |

- Run it to the end without an interview. It needs internet and about 3 GB of free space, reuses what already works and installs the rest for this user only.
- Stream the output. Every 20 to 30 seconds say in the user's language what is ready, what is installing and how many steps remain. Give a time only when the output does.
- Success is exit code 0 and the final `READY` line. Then say «التجهيز خلص، تقدر تبدأ» and suggest one thing to try.
- On failure name the tool that failed, what did install, and that typing `setup` again continues from there. `--check` looks without changing anything.
- The HyperFrames desktop app is required even when its command line works. On Windows for ARM it runs under x64 emulation.

## What gets installed

| Tool | For |
| --- | --- |
| [HyperFrames](https://hyperframes.heygen.com) desktop app, CLI and skills | Editing, checking, preview and export. `--paths` prints where its skills are |
| FFmpeg and FFprobe | Reading, cutting and converting media |
| whisper.cpp | Speech to text on this computer |
| yt-dlp | Saving links the user asks for |

The first caption or transcript also needs a more accurate speech model, 547 MB, downloaded once after the user agrees ([captions](skills/captions/SKILL.md)). Accounts such as ElevenLabs, Google Flow, Higgsfield, Gemini and ChatGPT are optional and connected only when a skill needs one ([media-tools](skills/media-tools/SKILL.md)). HyperFrames sign-in is needed only for its own account features.

## First edit

1. The user names a file in `~/Downloads/`, gives a full path, or points at an existing project.
2. Follow [editing-workflow](skills/editing-workflow/SKILL.md) and the skills it leads to.
3. Finish with `RUN hyperframes review "<project>"`. Export only when asked.

Moving from an older ZIP copy: [updates](docs/update.md#moving-an-older-zip-copy).
