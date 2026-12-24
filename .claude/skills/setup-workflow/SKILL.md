---
name: setup-workflow
description: Installs or repairs the editing tools on this Mac or Windows PC and handles updates that need a hand. Use for «setup», «ابدأ», «ستارت», «ابدأ تحميل الموديولز», «جهّز الأدوات», «حدّث الوركفلو», an install that stopped, or a tool that is missing.
---

# Setup and updates

Opening the folder already checks for updates ([how](../../../docs/update.md)). This skill is for the first install, a broken tool, or an update that did not go through.

## Install or repair

1. Confirm this terminal belongs to the computer that will run HyperFrames. If not, say so before installing anything.
2. Follow [START.md](../../../START.md): find or clone the folder, run the installer, relay progress, wait for `READY`.
3. Say where the workflow folder is and suggest a first request that fits them.

A tool that fails later in the day (missing app, missing FFmpeg, browser not found) is repaired the same way: run the installer again. It touches only what is broken.

## Updates

- «فيه جديد؟»: read [what is new](../../../docs/whats-new.md) and answer in two or three lines.
- «حدّث»: `RUN update`.
- An update refused because files were edited here: name the files, ask, then `RUN update --replace`. Their copies are kept in the folder it prints. If the edit was a personal preference, move it to their own style library so it survives next time ([editing-workflow](../../../skills/editing-workflow/SKILL.md)).
- Codex asked to review hooks and they skipped it: they type `/hooks` and trust the Editing Flow hook. Without it, run `--session` yourself at the start of each session.

Installing the Claude Code plugin alone does not install HyperFrames or the other tools.
