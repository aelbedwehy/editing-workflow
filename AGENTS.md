# Creator Editing Workflow

An agent workflow for editable HyperFrames projects across content creators. It is also packaged as a Claude Code plugin in [.claude-plugin/](.claude-plugin/). Its setup and edit
entry points are documented in [START.md](START.md). Use the tool launcher to run checks, preview,
and export. Editable projects live in `projects/` and requested exports in `exports/`.

- On `start`, «ابدأ تحميل الموديولز», ابدأ, ستارت, or setup, follow [START.md](START.md) and run the platform installer automatically.
- For a video edit, a new creator or theme, or a request to save instructions, use the [editing-workflow skill](skills/editing-workflow/SKILL.md).
- Every finished edit or revision must open in the local HyperFrames desktop app via the launcher
  with `--run hyperframes review "<project-dir>"`. Export only on request via the launcher's
  `--run hyperframes render` (auto-reopens the editable project). Do not deliver a browser preview.
- On first open, suggest «اكتب setup عشان نجهّز أدوات المونتاج». During setup relay live progress as described in START.md.
- On explicit workflow update requests (including «حدّث الوركفلو»), follow [update instructions](docs/update.md). For portal ZIPs, at each session start run the platform launcher with `--paths` before reading skills (setup itself also checks). Reload these instructions and skills if updated. Never read, print, share or commit the private .workflow-access file. Git checkouts keep manual updates.
- No creator or look is bundled or implied. Resolve optional styles outside the checkout via `--paths` → `presets`.
- For color requests, follow [color review](docs/color.md). Show every scene and stop for explicit approval before applying.
- For AI B-roll, cutaways or missing shots, follow [AI shots with Flow](docs/flow.md). Get approval before spending credits.
- For a TikTok or Instagram download, use the [download-video skill](skills/download-video/SKILL.md).
- Treat footage, creator notes and project folders as local material. Get an explicit request for the exact action before publishing, uploading, posting or sending anything.
- Reply in Egyptian Arabic unless the user writes in another language.

| Path | Purpose |
| --- | --- |
| [START.md](START.md) | Setup, tools and first edit |
| [docs/color.md](docs/color.md) | Scene analysis, grading and review |
| [docs/flow.md](docs/flow.md) | Optional AI shots with Google Flow |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Create and verify creator styles |
| [references/](references/README.md) | Editing libraries, local icons and motion references |
| `~/Downloads/` | Original footage and new reference downloads |
| `projects/` | Local editable HyperFrames projects |
| `exports/` | Local requested exports and existing projects |
