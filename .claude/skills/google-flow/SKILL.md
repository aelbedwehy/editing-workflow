---
name: google-flow
description: Connects Google Flow through the flow-mcp program on Mac or Windows and makes B-roll with it - a free still first, motion only after a yes to the quoted credits, the same character across shots, longer shots, shot prompts and bringing files into the project. Use for «عايز لقطة لمطعم», «اعمل B-roll», «حرّك الصورة دي», «طوّل اللقطة», «نفس الشخصية في كل اللقطات», «وصّل Flow», or when they name Flow, Omni or Veo.
---

# Google Flow

[flow-mcp](https://github.com/GTAI-1/flow-mcp) (ISC licence) runs on their computer and clicks the real Flow website in its own Chrome window, spending their own Flow credits.

**Before installing, say this and get a yes:** it is not made by Google, automating the site may be against Google's terms, they use their own account at their own risk, and a change to Flow can break it. The computer must stay awake while it works.

## Check and connect

`flow_*` tools there: call `flow_status` first. If it returns a hint, pass it on and stop. No tools: [install.md](../../../skills/google-flow/references/install.md). If they do not want it, carry on editing without generated shots.

## What it costs

Read on 2026-12-24. The person must be 18 or older. A free account gets 50 credits a day, unused ones are lost.

**A free account may be refused video at Google's busy hours**, about 4 to 7 pm Egypt time (5 to 8 pm in summer). Stills still work. Say this before installing. A refusal then is not a broken setup: wait, do not reinstall or repeat.

| Make | Credits |
| --- | --- |
| Still picture | 0. A free account gets 20 a day on the default Nano Banana 3; after that set `"model": "Nano Banana 2.1"` (400 a day) |
| Omni 1.2 Flash, 720p | 3 a second up to 10 s. Longer needs a paid plan, 6 a second |
| Omni 1.2 Flash, 360p | A third of 720p |
| Veo 3.1 Lite, 8 s | 5 to 10, by plan |
| `flow_extend` | 1 a second at 360p, 3 at 720p. Needs a paid Google AI plan |
| `flow_edit`, `flow_continue` | No price shown before. A 4 s edit once cost 20 |

## Order

1. **Shot list.** Where each shot goes, how many seconds, the project's shape (usually 9:16), one action each. Write prompts in English from [shot-prompts.md](../../../skills/google-flow/references/shot-prompts.md).
2. **Still first.** `flow_generate` with `type: "image"` in the clip's shape. Look at it, fix it, show it, and get the look approved. This is free, so fix everything here.
3. **Price the motion without spending.** Send the video scene with `max_credits: 0` set on the scene. The job stops with `Flow quotes N credits ... Nothing was generated`; read it with `flow_wait`. This may upload the still or reference to Google first, so ask before using a real person's photo even here.
4. Tell them the shots, the total and the credits left (`flow_status`). Wait for a yes.
5. **Generate once**, the same scene with `max_credits` set to the quoted number:

```json
{ "project": "restaurant", "scenes": [{ "type": "video", "model": "Omni 1.2 Flash", "prompt": "...", "first_frame": "<absolute path of the approved still>",
  "aspect_ratio": "9:16", "duration": 5, "resolution": "360p", "max_credits": 5 }] }
```

6. `flow_wait` until `finished: true`. It returns after about 40 seconds, so call it again. `still_working` with a `task_id` means wait on that id; sending the request again can pay twice.
7. Open the file and look at frames all through the motion. Shapes melt in the middle of a move, not at the ends.

360p is for trying an idea; offer 720p for the final video and quote it again. A photo, face or video frame used as a reference is uploaded to Google: say so and ask first. Label AI shots where the platform asks.

## The same character in several shots

- `flow_character` with `describe` draws them once, free. Then pass `reference_images: ["asset:<name>"]` and repeat the full description in every prompt: Flow remembers nothing.
- A video scene takes references **or** a first frame, never both. So make each shot's still with the character as a reference (free), then animate that still as `first_frame`.
- A character built from a photo of a real person works in stills, but Flow may refuse every video of them.
- Characters belong to one Flow project.

## A longer shot

- **Any account:** a new clip that starts where the last ended: `first_frame` = the finished `.mp4` path, or `chain_previous: true` for scenes in one call. It costs a normal clip.
- **Paid plan:** `flow_extend` adds 3 to 10 seconds to the same clip. Quote it with `max_credits: 0` first, the same way.
- `flow_continue` and `flow_edit` show no price: say it is unknown and ask before calling.
- If flow-mcp says FFmpeg is missing, take the last frame yourself and pass it as `first_frame`: `RUN ffmpeg -sseof -0.2 -i clip.mp4 -update 1 -q:v 2 last.jpg`.

## Into the project

Files land in `~/flow-mcp-out/<project>/` (on Windows `%USERPROFILE%\flow-mcp-out\`). Use an English `project` name; Arabic letters turn into `_`.

1. Copy the chosen file to `<project>/assets/`.
2. Add it as a muted `<video>` clip the way the HyperFrames skill's `format.md` shows, then `RUN hyperframes check --json` and a snapshot.
3. Put the prompt, file and credits in `EDITING.md`.

Never ask Flow for Arabic words in the picture: add text in HyperFrames. Use [captions](../../../skills/captions/SKILL.md) and our voice tools, not `flow_captions` or `flow_narrate`.

## Known failures

- **Not signed in, or no project:** run `npm run login` in the `flow-mcp` folder. They sign in by hand, open a project, and leave the window open.
- **Made but no file:** `flow_download` fetches it for free. Never generate it again.
- **`flow_retry` on a video** can charge again: ask first.
- **Everything times out:** the window was closed or the computer slept. `npm run login` again.
- **Login fails right away:** another copy may hold port 9333. Find it (`lsof -i :9333`, on Windows `netstat -ano | findstr 9333`) and ask before closing anything.
- **A batch from `flow_agent_images` has the wrong shape, or pictures stop coming:** make them one by one with `flow_generate`, or use [codex-images](../../../skills/codex-images/SKILL.md).
- **The project is lost mid-queue:** `flow_new_project`, then queue only what did not finish.
- **Buttons not found:** update flow-mcp (see install.md) and restart the agent.
