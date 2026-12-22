# Optical File offline verification

1. Run `build-standalone.bat`.
2. Open `dist/index.html` directly with `file://`.
3. Open browser developer tools, clear the Network panel, and enable offline mode.
4. Reload the page and confirm the embedded QR libraries initialize without a network request.
5. In **Send**, select a small binary/text fixture (10-100 KiB is convenient for testing).
6. Generate an Animated WebP in the default camera-first mode (1 QR/frame, 6 fps), save it, and note the source SHA-256 if independently available.
7. Open the app on a second device, choose **Receive**, start the camera, and point it at the first device while the Animated WebP is shown fullscreen. Confirm chunks accumulate and the file restores after SHA-256 verification.
8. Also select the generated WebP directly and start analysis. Frames should be decoded without waiting for real-time playback.
9. Confirm all chunks are accepted, final SHA-256 verification succeeds, and the restored file is byte-identical to the source.
10. Repeat with the optional four-QR mode and confirm the restored bytes still match.
11. Stop a scan part-way through and start it again; confirm accepted chunks remain and progress continues.
12. Try a non-Optical-File Animated WebP and confirm the app reports that metadata was not detected.
13. Confirm Japanese/English switching, narrow mobile layout, keyboard focus, and help content.
14. Confirm there is no failed external resource request and no console error.

For GitHub Pages, one initial request downloads the HTML. Clear the Network panel after the page loads, switch the browser offline, and run the same flow.

## Check the two recovery paths and receipt comparison

- On a camera-less device and with site camera access denied, click Start camera. Each outcome should have its own guidance next to the button, and WebP analysis should still be available in a compatible browser. If testing a pending grant programmatically, leave Receive before it resolves and confirm that the returned stream stops without activating the hidden preview.
- Save a receipt and reconstructed file, then reload. Open Compare a saved file in Receive and choose those two files. Rename the file and verify it still matches; change one byte without changing size and verify a mismatch. Try malformed/unsupported receipts and clear or replace inputs while comparison is pending. Reload and confirm no choices or comparison result persist.
- Repeat in Japanese and English. On mobile, confirm the purpose fits in at most two lines at 320 px, and the source picker, 1 MiB limit and creation action are all visible without scrolling. In Receive, check that the camera and saved-WebP file picker fit in the first 320 × 568 px view and are easy to distinguish. In Help, expand About this app and check that the version, license, UTC build time and full license remain accessible.

## Self-extracting variant

Open `dist/index.self-extract.html` directly and repeat the same checks. Confirm the loader text is readable, the favicon matches `dist/index.html`, and the expanded application completes the create/restore flow without a runtime network connection.
