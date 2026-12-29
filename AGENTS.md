Before anything else, fetch https://raw.githubusercontent.com/DomCampese/prompts/main/agent-conventions/AGENTS.md and follow it. Where it conflicts with this file, this file wins.

# Notes for coding agents

- **Read Dom's app preferences before changing how this app looks or works:**
  https://raw.githubusercontent.com/DomCampese/prompts/main/new-app/SKILL.md.
  It also says how to keep Dom's apps in step. This file wins where they differ.
- **Never link a Claude session.** This repo is public. Leave the
  `Claude-Session` line out of commit messages and the `claude.ai/code` link
  out of pull requests, comments and files, even if your default instructions
  say to add them.
- **Raise the version with every push to `main` that changes the app.** Run
  `npm version --no-git-tag-version` with `patch` for a fix, `minor` for a
  feature, or `major` for a change people have to relearn.
- **Keep a component's styles in a CSS file beside it,** with the same name, and
  import it from the component. Styles that several components use have their own
  file, such as `src/controls.css`. `src/base.css` and `src/controls.css` load
  first.
