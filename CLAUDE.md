# CLAUDE.md: read before changing the widget starter

## Two Claude accounts, one after the other

Guillaume alternates two Claude accounts: a **widget**-focused one and a **main-app** one (GEM Layer, `PhotinoVue1`).
Near release their roles overlap. They never run at the same time, but neither sees the other's conversation or its
claude.ai project: **the repos are the shared memory.** Whatever the next session needs goes in a repo (`docs/`, a
`CLAUDE.md`), not only in a project.

- **Something for GEM Layer:** a widget's need goes in the shell repo's `docs/design/<widget>-shell-additions.md`, as
  the Console, Corkboard, Forge, Game Library and Monitor ones did.
- **Docs moved on 2026-12-21:** the shell repo's `docs/claude/` is gone. Its files are now in `docs/changes/<yyyy-MM>/`,
  `docs/design/`, `docs/handoffs/`, `docs/architecture/` and `docs/archive/`; `docs/README.md` there is the index. The
  root `*-SHELL-ADDITIONS.md` files moved to `docs/design/<name>-shell-additions.md`, and `BUGS.md` to
  `docs/archive/BUGS.md` (its open bugs are the roadmap's B16 and B17). This repo's leftovers were removed (empty
  files, search dumps), and the shell account's notes moved to `docs/archive/`.

## Rules

- GEM Layer's rules, which also bind its widgets: the shell repo's `CLAUDE.md` (no secrets in logs, previews are
  samples, improve the API rather than work around it).
- Widget versions live in `entry.ts` (`version: 'x.y.z', // x.y.z (date): …`, newest first); bump on every change.
- Line endings: CRLF; keep each file's own BOM or none.
- Fixtures (test widgets) are listed in `widgets.skip.json` and built with `--no-install`.
- The SDK's documentation is `README.md`; its typings are `types/widgets-sdk.d.ts`.
- Text people read goes through `sdk.i18n()` (`t`, `tn`, `tc`; README, "Your widget in French"), its French in
  `widgets/<type>/locales/fr.json`; `npm run i18n -- <type>` says what's missing. Logs and developer messages stay
  English.
