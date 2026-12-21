# Phase 5 — Cross-browser and device compatibility

**Status:** Automated browser coverage implemented and locally verified; physical-device installation checks remain open.

## Browser support target

LIFTLOG targets current and previous stable releases of mainstream evergreen browsers:

- Google Chrome on desktop and Android.
- Microsoft Edge on desktop.
- Mozilla Firefox on desktop.
- Safari on macOS and iOS.

The app does not target Internet Explorer or obsolete browser versions. Browser support is conditional on the platform providing ES modules, local storage, service workers, and the required PWA capabilities. A browser may still support ordinary web use when installation or offline capabilities are unavailable.

Playwright's WebKit project is an engine-level compatibility signal, not a substitute for testing Apple's shipped Safari on real macOS/iOS devices. Likewise, Pixel 7 emulation is not a physical Android installation test.

## Automated coverage

The Playwright configuration now runs the release-readiness suite in four projects:

- Chromium desktop.
- Chromium mobile emulation (Pixel 7 profile).
- Firefox desktop.
- WebKit desktop.

GitHub Actions installs all three browser engines and runs the same suite. The tests cover workout logging, reload persistence, v3/v4 backup restore, history editing, offline shell access, responsive layout, and automated WCAG 2.1 A/AA checks on the primary screens.

## Local verification snapshot

- Node tests: 78 passed, 0 failed.
- Playwright: 40 passed, 0 failed across the four projects, including keyboard navigation and focus visibility checks.
- The initial WebKit launch in the temporary sandbox was blocked by missing host libraries. After installing the required WebKit system dependencies, the full suite passed.
- These results are from the approved temporary Linux sandbox. GitHub Actions verification of the expanded browser matrix is still pending.

## Physical-device checks still required

- Install the preview from its HTTPS origin on the user's Android device.
- Confirm the installed app opens in standalone display mode and has the expected icon/name.
- Verify refresh, close/reopen, and offline relaunch after the first successful online load.
- Confirm saved workouts and unfinished drafts survive app restarts on that device.
- Confirm export and restore work from the device's file picker.
- Check the installed app's viewport, navigation, and timer interactions.

A desktop browser's mobile emulation cannot certify Android installation behaviour. Do not cut over the root application until the physical-device checks and the final release review are complete.
