# Creators, themes and new skills

## A creator or theme

Paths here are inside the **personal library**, outside this folder. `bash setup.sh --paths` prints it as `presets` (default: a `creator-editing-presets/` folder beside this one; `EDITING_PRESETS_HOME` overrides it). Create folders only when something is saved.

`modules/<creator>/MODULE.md` holds the display name, aliases, default theme, language and rules shared by all their videos. Slugs are lowercase with hyphens. A creator who already has a module gets a new or revised theme inside it.

`modules/<creator>/themes/<theme>.md` holds one look. Write only what the user decided or approved:

```markdown
# Theme name

- Base: a built-in style from skills/video-styles, if it starts from one
- Use cases and reference timestamps
- Palette and contrast
- Typeface, weights, sizes, line spacing
- Caption style by name, position, how many coloured words
- Layer order from front to back
- Cut rhythm, transitions and motion
- Voice, music and sound effects
- Relative links to fonts, logos, lower thirds and other assets
```

Assets go in the creator's `assets/` folder, fonts with their licence, linked relatively. Footage, exports and projects stay out. For a HyperFrames block, note its registry name and what was changed.

Check a new theme on a short project before calling it done: default link, asset paths, fonts loading, captions, layer order, contrast and safe areas. For saved color looks see [color review](docs/color.md).

## A skill (maintainers)

1. `skills/<id>/SKILL.md` for the agent and `skills/<id>/GUIDE.md` for the person. [captions](skills/captions/) is the example.
2. Customers have Node, FFmpeg, whisper.cpp, yt-dlp and HyperFrames, on Mac and Windows. No Python, no npm packages.
3. `node maintain/sync-skills.mjs` writes the copies agents read (`.claude/skills`, `.agents/skills`) and [the list](skills/README.md). `node maintain/skills-pdf.mjs` rebuilds the PDF.
4. Add a row to [AGENTS.md](AGENTS.md), a line to [what is new](docs/whats-new.md), and raise the version in `.claude-plugin/plugin.json`.
5. `node --test tests/*.test.mjs`. New files ship only from the folders the updater accepts (`allowed` in `scripts/auto-update.mjs`).
