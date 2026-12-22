# Optical File 1.1.0 — browser checks

Tested on the Dot cloud computer with Linux headless Chromium 158.0.8127.0. Mobile results are emulated viewports/touch, not physical phones. Fixtures contain only synthetic text or test bytes.

| Check | Observed result |
| --- | --- |
| UI layout | The existing 12-case suite passed in Japanese and English, including 1360×900, 541/540×568, 320×568, and 393×252 landscape. It also checked a 360×640 self-extracting page and the repository’s readable HTML. No horizontal page overflow; Help's last text is reachable; the footer follows the 540px breakpoint. |
| Offline workflows | Both generated distributions opened from file:// with the browser context offline. Four runs (desktop English / 320px Japanese × readable / self-extracting) created and downloaded an animated WebP, restored the downloaded WebP via the file picker, and compared the downloaded file name and bytes with the original. Receipt downloads were identical across language changes and repeated restores. No HTTP(S) request or unexpected console error was recorded in these runs. |
| Keyboard, touch, and dialogs | Desktop keyboard or mobile tap opened the native file chooser; cancelling left the empty state intact. Directional keys, Home/End and Enter/Space worked with manual tab activation. Help dismissed using Escape, its close control, and a real click outside its bounds, returning focus to Help. The header title's computed typeface and size matched between languages. Help showed the configured version, MIT, and the build manifest's UTC value. |
| Failure, cancellation, and re-entry | Oversize source and wrong restore file type were rejected. Changing language during generation did not enable a second generation or permit replacement; cancellation left no result. Dropping on the selected source and restore rows worked, cancelled replacement/reset retained the existing result, and confirming reset invalidated downloads. Reload retained the chosen language but not the selected file or result. |
| Compatibility | A WebP created by the checked-in 1.0.4 app restored to the same file name and bytes in 1.1.0. |
| Missing camera | With no camera in the cloud browser, camera startup failed as expected and the WebP picker remained available. This was **not** a test of optical capture. |

The screenshot links show actual rendered UI, not mockups: [Japanese desktop result](../assets/screenshot.png), [English desktop result](../assets/screenshot-en.png), [Japanese 320px create](../assets/mobile-ja-create.png), [English 320px restore](../assets/mobile-en-restore.png).

To repeat: build first, then use the repository's PR preview workflow, which installs its pinned Playwright and runs both the layout and workflow suites. To select a local Chromium binary, set `OPTICAL_CHROMIUM`. Set `OPTICAL_QA_DIR` for alternate workflow screenshot storage.

Not verified here: real Android/iPhone file dialogs or saving from OS pickers, a physical camera reading a separate display, signed downloads, assistive technology on physical devices, or Firefox/WebKit UI. Publishing, PR preview, and release status are separate from this offline test record.
