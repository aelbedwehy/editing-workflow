---
name: editing-workflow
description: The main edit, from raw footage to an editable HyperFrames project and an MP4, plus saved creators, themes and personal preferences. Use for «اعمل مونتاج», «عدّل الفيديو», «ضيف B-roll», «صدّر MP4», «احفظ الأسلوب ده», «استعمل ستايل كذا», icons and motion references, or any change to an existing project.
---

# Editing

Build with the HyperFrames skills that setup installed (`bash setup.sh --paths` on Mac, `.\setup.cmd --paths` on Windows, prints their folder as `skills`) and [preview and media](../../../skills/editing-workflow/references/preview-and-media.md), which covers sources, proxies, revisions and delivery. The other skills here do the pieces.

## Order of a new edit

Skip what they did not ask for. Say the plan in one or two lines, then start.

1. **What is it for?** Shorts, Reels and TikTok are 1080x1920; YouTube and lectures are 1920x1080. Take it from the footage and the request; ask only if both are unclear.
2. **Their taste.** Read their saved theme and preferences (below). Otherwise offer the numbered looks in [video-styles](../../../skills/video-styles/SKILL.md); `talking-head` is the default for a person on camera.
3. **Cut** with [clean-cut](../../../skills/clean-cut/SKILL.md). Everything after this is timed to the cut, so settle it first.
4. **Color** if needed: [color-grade](../../../skills/color-grade/SKILL.md).
5. **Captions** with [captions](../../../skills/captions/SKILL.md), from the words of the finished cut.
6. **Pictures that explain**, only where a sentence needs one: [explain-board](../../../skills/explain-board/SKILL.md), a collage scene from video-styles, a screenshot they own, or a generated shot ([media-tools](../../../skills/media-tools/SKILL.md) picks the tool and the price).
7. **Sound**: [sound-effects](../../../skills/sound-effects/SKILL.md).
8. `RUN hyperframes check --json`, then show one still from every scene in a single sheet, with its second. Fix what you or they see, then open it with `RUN hyperframes review "<project>"`.
9. Export only when asked. Before they post it: [pre-publish](../../../skills/pre-publish/SKILL.md).

Keep an `EDITING.md` in the project: source files with their in and out points, the look, decisions, prompts and prices of generated media. The next session starts from it.

**Changing an existing project:** run `RUN hyperframes catch-up` inside it first and build on what they changed by hand. Change only what was asked, at the time they named.

**Ideas, icons, references:** the [editing library](../../../references/README.md). Recommend a short set, do not list everything.

## Their library

Styles and preferences live outside this folder, where updates cannot touch them: `--paths` prints it as `presets`. It may not exist yet; create it on the first save. Never download one.

- `PREFERENCES.md`: what is true for all their videos, such as caption number, brand colour, font size, words to avoid, how much they allow you to spend without asking. Read it at the start of every edit.
- `modules/<creator>/MODULE.md`: one creator or client, with a default theme.
- `modules/<creator>/themes/<theme>.md`: one look. It may start from a built-in style: `Base: video-styles/vox-explained`, then only the differences.

Picking: what this request names, then what the project's `EDITING.md` says, then the creator's default, then `PREFERENCES.md`, then the built-in look. A requested style you cannot find: ask for a description or a reference picture.

Saving («احفظ ده»): put it at the widest level it is true for, merge with what is there, and say where it went in plain words. Field list and checks: [module guide](../../../CONTRIBUTING.md). A change to one video is not a preference until they say so. If two saved styles fit the name, ask which.
