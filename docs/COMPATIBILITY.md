# Phase 5 — Cross-browser and device compatibility

**Status:** Automated browser matrix and GitHub Actions run #99 passed; physical-device installation checks remain open.

## Browser support target

LIFTLOG targets current and previous stable releases of mainstream evergreen browsers:

- Google Chrome on desktop and Android.
- Microsoft Edge on desktop.
- Mozilla Firefox on desktop.
- Safari on macOS and iOS.

The app does not target Internet Explorer or obsolete browser versions. Browser support is conditional on the platform providing ES modules, local storage, service workers, and the required PWA capabilities. A browser may still support ordinary web use when installation or offline capabilities are unavailable.

Playwright's WebKit project is an engine-level compatibility signal, not a substitute for testing Apple's shipped Safari on real macOS/iOS devices. Likewise, Pixel 7 emulation is not a physical Android installation test.

## Automated coverage

The Playwright configuration runs the release-readiness suite in four projects:

- Chromium desktop.
- Chromium mobile emulation (Pixel 7 profile).
- Firefox desktop.
- WebKit desktop.

GitHub Actions installs all three browser engines and runs the same suite. The tests cover workout logging, reload persistence, v3/v4 backup restore, history editing, offline shell access, responsive layout, keyboard navigation, visible focus, automated WCAG 2.1 A/AA checks on the primary screens, and optional body-weight entry/history. The latest added v5 body-weight backup-restore ordering case is running in CI run #104.

## Verification

- Local Node tests: 78 passed, 0 failed.
- GitHub Actions run #99: **success**. Dependency installation, syntax checks, Node tests, browser installation, and cross-browser/mobile-emulation checks all completed successfully. The body-weight entry, reload persistence, and deletion test was included.
- GitHub Actions run #104 adds v5 body-weight backup-restore ordering coverage; its result is pending.
- WebKit initially required host system dependencies in the temporary sandbox; after installing them, the full local suite passed.

## Physical-device checks still required

- Install the preview from its HTTPS origin on the user's Android device.
- Confirm the installed app opens in standalone display mode and has the expected icon/name.
- Verify refresh, close/reopen, and offline relaunch after the first successful online load.
- Confirm saved workouts and unfinished drafts survive app restarts on that device.
- Confirm export and restore work from the device's file picker.
- Check the installed app's viewport, navigation, and timer interactions.

A desktop browser's mobile emulation cannot certify Android installation behaviour. Do not cut over the root application until the physical-device checks and the final release review are complete.
