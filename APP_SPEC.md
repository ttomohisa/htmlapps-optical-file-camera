# Optical File — App Specification

## Purpose

Convert a small local file to a self-contained Animated WebP made of QR frames, and reconstruct the original file either from another device camera or from that WebP without uploading data.

## Create flow

1. Read source bytes locally.
2. Calculate SHA-256.
3. Optionally gzip when compression reduces transfer size.
4. Split the transfer bytes into 200-byte blocks in camera-first mode, or 160-byte blocks per QR in the optional four-QR mode.
5. Encode each block as a BK2D QR payload with CRC32.
6. Encode transfer metadata as a compact BK3M Base45/binary QR. The metadata frame is inserted at the start, approximately every 12 data frames, and again near the end.
7. Pack one large QR code per frame by default, or four smaller QR codes in the optional faster mode.
8. Encode each canvas frame as WebP and assemble the frames into one Animated WebP using the WebP `VP8X`, `ANIM`, and `ANMF` chunks.

The default playback rate is 6 fps. Generation does not wait for real-time playback.

## Restore flow

### Camera (primary)

1. Start the rear camera and show a square alignment guide.
2. On another device, display the generated Animated WebP at a 1:1 aspect ratio.
3. Scan frames continuously. Valid data QR blocks may be CRC-checked and retained even before metadata is detected.
4. When a repeated metadata QR is detected, merge the already-collected blocks into the active transfer.
5. Stop automatically once all chunks are present and SHA-256 verifies.

Camera start is always user-initiated. When the browser reports that no camera was found, permission or policy blocks access, hardware cannot be read, or secure context/browser support is missing, show localized next steps inline next to the camera control without exposing a raw browser error. A camera start or playback error does not disable the saved-WebP path. While awaiting camera startup, prevent duplicate starts and concurrent WebP analysis; leaving Receive or the page invalidates that attempt, and a stream returned after cancellation is stopped before it reaches the video element.

### WebP file (secondary)

1. Load the Animated WebP locally.
2. Use `ImageDecoder` to access frames directly rather than waiting for animation playback.
3. Decode QR codes with `BarcodeDetector` where available, otherwise the embedded jsQR implementation.
4. Retain valid blocks across repeated scans.
5. Validate each block with CRC32.
6. Reassemble, gunzip when needed, and validate the final bytes with SHA-256.

## Verified result and local receipt

After SHA-256 matches the reconstructed bytes, offer **Save original file** and a secondary **Save verification receipt** action. Both exports use one immutable verified-result snapshot: Blob, sanitized output filename, actual byte length, complete actual SHA-256, compression, transport byte count and block count. Reset or accepted replacement invalidates the result; delayed decompression/hash success, mismatch or rejection cannot restore old results or alter a newer transfer's UI.

The explicit receipt download is `<sanitized-output-name>.verification.json`, UTF-8 JSON with stable `schemaVersion: 1` and these fields:

- `app`: configured `name` and `version`
- `file`: sanitized download `name`, actual `sizeBytes`, and full lowercase `sha256`
- `verification`: `algorithm: "SHA-256"`, `status: "matched"`
- `transport`: `compression`, `sizeBytes`, and `blockCount`

No source bytes, QR payloads, session IDs, paths, camera data, timestamps or history are included. Repeated exports are deterministic; language changes affect UI only. Metadata can identify a file, so the result and help warn users to review before sharing. A checksum match is not encryption, authentication or a signed certificate. Receipt export does not add clipboard, storage, network access or permissions.

### Compare with a saved verification receipt

The secondary **Compare a saved file** action in Receive is available in a fresh session without a camera, generated WebP, or successful restore. Accept a supported Optical File schema version 1 JSON receipt up to 16 KiB and a user-selected file up to 1 MiB, including empty files. Validate the receipt before displaying a result. Compare the selected file’s actual byte count and SHA-256 with the receipt; do not require that the filename matches. Report match, mismatch, or an input/analysis error distinctly in both languages. Replacing or clearing inputs invalidates the displayed result and any pending comparison. Never persist selected contents or results. A match does not authenticate the sender, validate the origin of the receipt, or assert that the contents are safe.

### Regression coverage

`node --test scripts/restore-verification.test.cjs` tests actual extracted application functions with synthetic bytes and native crypto/compression. The repository check requires Node.js 22+ for this suite, tests source and built HTML, and builds/verifies both standalone variants. Coverage includes delayed success/error after reset/replacement, ownership after a newer result, compact and legacy payloads, reordered/duplicate/missing/pre-metadata blocks, CRC/SHA rejection, gzip, empty files, the 1 MiB boundary, receipt fields and bilingual help. Browser, keyboard, mobile, offline-runtime, camera and optical-transfer QA remain separate from these source-level tests.

## Limits

- Source hard limit: 1 MiB
- Default: 1 QR / frame, 200 bytes / QR, 6 fps
- Optional faster mode: 4 QR / frame, 160 bytes / QR
- Output: `.webp` only

## Runtime network

None.

## Header language controls

The compact language button shows the destination language as `EN` in Japanese and `JA` in English. Its accessible name and tooltip describe that action in the current UI language. Help and its close button remain localized. The existing Japanese privacy badge reads `完全ローカル処理`; the equivalent English badge reads `Fully local processing`.

Closed Help and confirmation dialogs remain hidden on initial load and after dismissal. While either dialog is open, a shared CSS rule locks scrolling on both the document root and body; the lock ends automatically when all dialogs close. Help keeps its independently scrollable body, existing flex layout, close button, native Escape/backdrop dismissal and focus behavior. Reopening a dialog must lock the background again without changing file, camera or restore state.

`node --test scripts/dialog-scroll-lock.test.cjs` checks these structural CSS, dismissal, shield and bilingual Help contracts. `OPTICAL_TEST_HTML` selects an alternate readable or self-extracting HTML without rewriting it. The canonical checker runs the guards on source and both generated variants. Native wheel/touch, short-viewport reachability and focus behavior still require browser QA.


## Camera-first carrier

The default carrier uses one lower-density QR per frame on a low-luminance gray background. Camera exposure compensation is applied when supported.

## Shared phone layout

The app title, language switch and Help occupy the sticky header in both languages; the version is not part of the title. Before the Send/Receive tabs, one brief sentence explains file transfer to another device as animated QR. Show the size limit in the file picker and recovery instructions next to the camera and WebP actions in Receive. There is no separate title or hero. Show the original-file action, then the generate action before tuning settings. Receive visibly separates camera scanning from opening a saved WebP. The local-processing shield stays on the right on desktop. Do not remove the native file pickers on mobile. Empty pickers show a drop affordance and keyboard focus; selected files show a replace control and still accept replacement drops. Show estimates only after source selection. File status and result warnings remain at the point of use.

The tab list has one entry in the tab sequence. Left/Right and Home/End focus a tab; Enter/Space selects it. Merely browsing the tabs does not switch modes or stop the camera. Both Help and the desktop footer show the configured version. A collapsed About this app disclosure at the end of Help uses the shared Browser Kitty app-info rows for version, MIT License and the build manifest’s actual UTC generation time. Nested disclosures show this app’s license and bundled libraries. The desktop footer links to the source; hide the footer at 820px and below.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.
