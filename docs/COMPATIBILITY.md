# Phase 5 — Cross-browser and device compatibility

**Status:** Automated browser compatibility and root release-candidate checks passed in GitHub Actions run #127; physical-device installation checks remain open.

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

GitHub Actions installs all three browser engines and runs the same suite. Tests cover workout logging, reload persistence, v3/v4 backup restore, history editing, offline shell access, responsive layout, keyboard navigation, visible focus, automated WCAG 2.1 A/AA checks on the primary screens, optional body-weight entry/history, and the root release candidate's manifest paths, service-worker cache replacement, offline relaunch, and preview-scope isolation.

## Verification

- Local Node tests: 78 passed, 0 failed.
- GitHub Actions run #99: success. Dependency installation, syntax checks, Node tests, browser installation, and the four-project browser matrix completed successfully.
- GitHub Actions run #104: success. Added explicit v5 body-weight backup-restore ordering coverage.
- GitHub Actions run #127: success on release-candidate code/test commit `4b93e5f7143e2d1d114f04ad831dae31916c8424`; 78 Node tests and 60 browser tests passed across all four projects, including root-path release and service-worker checks.
- WebKit initially required host system dependencies in the temporary sandbox; after installing them, the full local suite passed.

## Physical-device checks still required

- Install the app from its HTTPS origin on the user's Android device.
- Confirm the installed app opens in standalone display mode and has the expected icon/name.
- Verify refresh, close/reopen, and offline relaunch after the first successful online load.
- Confirm saved workouts and unfinished drafts survive app restarts on that device.
- Confirm export and restore work from the device's file picker.
- Check the installed app's viewport, navigation, and timer interactions.

A desktop browser's mobile emulation cannot certify Android installation behaviour. Do not cut over the production root application until physical-device checks and final release review are complete.
