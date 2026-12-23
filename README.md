# Roboku — Robot Logic Puzzle

A TAJ LABS IQ puzzle game. Robot + Sudoku: the board is split into coloured
zones, and you must place **exactly one robot in every row, column and zone**
with **no two robots touching — not even diagonally** (their signals jam).

Original game in the Queens/Star-Battle genre; name, art, levels and branding
are all original to Roboku.

## Features

- **Unlimited fresh puzzles**, generated on-device, fully offline. Every board
  is proven by a solver to have **exactly one solution** before it is shown,
  and the generator prefers boards solvable by basic human logic rules
  (singles + confinement) over boards that need deep search.
- Difficulties: **Easy 6×6**, **Medium 7×7 / 8×8**, **Hard 9×9**.
- Tap = mark ✕, double-tap (or *Place robot* mode) = place robot, tap a robot
  to pick it up. Optional auto-marking of ruled-out cells.
- **3 hearts**: only placements that contradict the unique solution cost a
  heart; obvious row/column/zone/touching clashes just warn.
- Explainable **hints**, undo, restart, timer, score, win/lose screens with
  solution reveal, how-to-play, per-difficulty stats and streaks stored
  locally (AsyncStorage). No accounts, no ads, no backend.
- TAJ LABS liquid-glass identity, light + dark themes, original vector robot,
  font scaling capped so large system fonts cannot break the board.

## Stack

React Native + Expo + TypeScript (`com.tajlabs.roboku`).

- `src/engine.ts` — pure puzzle engine (generator, solver, logic solver, hints)
- `src/Robot.tsx` — original SVG robot + X mark
- `src/theme.ts`, `src/storage.ts`, `App.tsx`
- `tests/engine.test.ts` — proves unique solutions, connected zones, correct
  hints and generation speed across difficulties

## Run / verify

```bash
npm install
npm run typecheck
npm test              # engine proof tests
npm start             # Expo dev server
npm run export:web    # web preview build -> dist/
```

## Android APK + iOS + Web

One Expo codebase, three targets:

- **Android APK (free, GitHub Actions):** `.github/workflows/build-apk.yml`
  typechecks, runs engine tests, generates icons
  (`scripts/generate-icons.py`) and the native `android/` project
  (`expo prebuild`) in CI — binary files cannot be pushed through the Muse
  GitHub connector — then builds a debug-signed release APK with Gradle,
  uploads the `roboku-apk` artifact, and publishes it to the rolling
  `apk-v1.0.0` GitHub Release for direct phone download:
  `https://github.com/FardinRehman/Roboku/releases/download/apk-v1.0.0/roboku.apk`
- **Web / PWA (free, GitHub Pages):** the same workflow exports the web build
  and deploys it to `https://fardinrehman.github.io/Roboku/` with a PWA
  manifest and Apple home-screen meta. On iPhone: open in Safari → Share →
  Add to Home Screen. Works today, no App Store needed.
- **iOS native:** code is ready (`bundleIdentifier: com.tajlabs.roboku`,
  icon/splash configured, `eas.json` has iOS profiles). An installable iOS
  build needs an Apple Developer account ($99/year) for TestFlight/App Store,
  or a Mac with Xcode for local install. Nothing has been purchased.

### One-time repo setup (Fardin)

The Muse GitHub App cannot create repositories (403), so:

1. github.com → New repository → name `roboku`, Public, no README/.gitignore
   → Create repository.
2. In the Muse GitHub App installation settings, add `roboku` to the
   selected repositories (same place TAJ LABS repos were selected).
3. Tell Senorita "repo ready" — she pushes the code; if the workflow file is
   blocked by App permissions, she will give the exact file to paste via
   GitHub → Actions → New workflow.
4. The push triggers the workflow: APK lands in the `apk-v1.0.0` release and
   the web version on GitHub Pages.

Optional: save a base64 debug keystore as the `ANDROID_DEBUG_KEYSTORE_B64`
repo secret so future APKs install as updates instead of requiring an
uninstall first.

EAS alternative: `eas build --platform android --profile preview` (APK) or
`eas build --platform ios --profile preview` (needs Apple Developer account).

## v1.0.1 — Jelly UI

Squash-and-stretch jelly buttons/tiles, robot pop and win wave, confetti celebration, animated hearts/score, and smooth screen transitions.
