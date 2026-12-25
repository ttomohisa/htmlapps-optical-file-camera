# Changelog

## Unreleased

- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.
- Include the original Apache 2.0 license for the bundled jsQR decoder.

## 1.1.0

- Put one brief explanation before Send/Receive. Keep the size limit in the Send picker and show the camera and saved-WebP choices where they are used in Receive.
- Explain camera startup failures next to the camera control and point to WebP restore. Prevent delayed camera startup from attaching a stream after leaving Restore.
- Compare a saved file with a version 1 verification receipt without restoring again. The check is local and does not authenticate the sender.
- Give the picker and transfer options visible keyboard focus, add keyboard navigation to the tabs, and increase touch targets without changing the QR formats, limits or receipt schema.
- Use the shared Browser Kitty About this app disclosure in Help for version, license, libraries and actual UTC build time. The desktop footer shows the version and source link; the compact mobile view omits the footer.
- Package both HTML variants, the ZIP and checksums for a version-increasing merge to main; Pages remains a separate deployment.

## 1.0.4 - 2026-10-11

- Stop background-page scrolling while Help or confirmation dialogs are open, retaining the existing dialog layout, internal Help scrolling and native dismissal/focus behavior.
- Document dialog operation in Japanese and English Help/README, and add source/readable/self-extract structural regression checks to repository validation.

## 1.0.3 - 2026-10-09

- Normalize the app icon background to `#16624f` with 25% corner radii, and keep the asset, header and favicon consistent without changing the artwork.

## 1.0.2 - 2026-10-09

- Add a real English catalog screenshot and use it in the English README, preserving app behavior and the supplied icon.

## v1.0.1

- Standardize the header language switch to EN / JA with localized target-language labels and tooltips.
- Use 完全ローカル処理 for the existing Japanese local-processing badge; retain the English no-upload message and bilingual privacy guidance.
- Add header regression coverage for repeated language changes, localized Help controls and the configured version.
- Keep closed Help and confirmation dialogs hidden instead of rendering them inline below the page; retain the existing open-modal layout and native controls.

- Add an explicit local JSON verification receipt for the current restored file, including its sanitized filename, actual byte size and full verified SHA-256.
- Keep original-file and receipt downloads bound to one immutable result; ignore obsolete SHA-256/gzip completions and failures after reset or replacement.
- Explain receipt metadata privacy and checksum limitations in Japanese/English UI and help.
- Add synthetic restore regression tests to repository validation, covering both source and generated HTML.

## v1.0.0

- Initial public release of Optical File.
- Generate Animated WebP files made from camera-friendly QR frames.
- Restore files primarily through another device camera, with direct WebP analysis as an alternative.
- Limit source files to 1 MiB and use a low-luminance QR carrier to reduce display glare.
- Repeat compact metadata QR frames and retain valid data blocks even before metadata is detected.
- Verify chunks with CRC32 and reconstructed files with SHA-256.
- Show a clean fallback card instead of a broken-image icon when an Animated WebP preview cannot be displayed.
