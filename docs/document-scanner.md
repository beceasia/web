# Document Scanner / Pemindai Dokumen (beta)
BECE independent browser-native scanner: /apps/document-scanner.
Feature inspiration: OpenScan Android (Apache-2.0; Alexey Grigorev),
https://github.com/alexeygrigorev/openscan ; no code, branding, screenshot,
ML Kit, binaries or data from that repository were reused. No new dependency.
Browser Canvas decodes/re-encodes allowed raster images, estimates bright
rectangular paper corners, applies manually revisable projective geometry,
filters and rotations, and writes an image-only PDF (no text layer, OCR,
cloud processing or metadata copied). Camera uses native local file picker
with capture hint; no direct getUserMedia or device permission requests.

Security and capacity: allowlisted raster signatures (JPEG/PNG/WebP; no
SVG, PDF, HTML, remote URL, HEIC or animated WebP); dimensions checked
before decode, 24.5 MP / 12 MB file, 60 MB per batch, 12 pages total,
source long-side 2200 px and export 1800 px, fixed locally computed PDF
objects with offsets, no file or name in network requests or local storage.
Object URLs revoked at delete, reset, result invalidation and unmount.
Existing site CSP/permissions policy remains unchanged.

Run `node --experimental-strip-types scripts/test-document-scanner.mjs`
with Node 24+ for geometry, header and PDF checks. Run `npm ci` and
`npm run build`. Use only synthetic test photos, never official documents.

Local browser QA on Chromium, mobile-size 390px:
- existing /apps catalog → scanner; three fake photos import;
- detected 4 corners match a known skewed paper within 45/1000 normalized
  coordinates; actual touch drag via CDP and keyboard corner adjust;
- four filters, preview, rotate, reorder and delete; two-page PDF and
  selected JPEG/PNG downloads, filename with Indonesian Unicode;
- independent pdfinfo + pdftoppm confirmed two A4 pages in requested order;
  JPG/PNG safe dimensions, no EXIF; white-background full-frame fallback;
- corrupt JPEG/SVG reject, valid WebP/PNG import; 0 POST requests,
  0 external requests and 0 page exceptions.
Physical iPhone/Android camera-picker behaviour, upper memory limit and
arbitrary document images are not guaranteed; manual correction is required.

Extra mobile checks: 320/375/390/430/1280 CSS pixels had no horizontal
overflow; synthetic input through camera-associated file picker passed
(physical camera not tested). Oversized raw bytes and forged oversized
PNG dimensions rejected before browser decode, and 13-page batch rejected.
Fixed consultation bubble hidden only on scanner routes to prevent
covering crop handles; site header/footer links remain.

## BECE Scanner standalone PWA
Canonical entry: /apps/scanner (old /apps/document-scanner and locale entries
remain fully functional and link to the installable scanner). Manifest has
distinct app identity, start URL and narrow scope; PNG/maskable/touch icons.
iOS Safari requires system Share → Add to Home Screen; Chromium's install
prompt is available only when the browser offers it.
The scanner service worker uses only a scanner-owned public app-shell cache,
allowlisted same-origin static JS/CSS/font/icon assets and exact scanner
navigation without query. No cookies requested by precache, no API, private
routes, documents, blob URL or upload cached. Offline indicator appears only
after shell cache and worker readiness; export/download local while offline.
Close or refresh discards working pages. System share (when browser supports
files) is user-initiated only; download fallback remains.

## Canonical-route migration (2027-01-02)
The scanner now lives at /apps/scanner, matching other BECE tools.
New manifest manifest-v2.webmanifest retains explicit id /scanner while
start_url and scope are /apps/scanner. Chromium manifest identity therefore
remains the same; physical OS app update/reinstall behavior is device-specific.
The legacy /scanner route, original manifest file, original service worker and
cache remain functional online and offline for previously installed shortcuts:
there is no automatic redirect or unregister. An optional link points to the
new address. The new SW /apps/scanner-sw.js controls /apps/scanner only with
a separate bece-apps-scanner-shell-* cache namespace; neither worker deletes
the other cache, intercepts other apps/API routes or stores document data.
The Tools catalog and sitemap now point to /apps/scanner.

## P0 responsive local engine (2027-01-02)

The scanner now uses a single browser module Worker for local decode, resize,
edge estimation, perspective correction, filters, rotation and encoding when
Worker + ImageBitmap + OffscreenCanvas are supported. Immutable public assets
`/scanner-assets/engine-v1.mjs` and `engine-worker-v1.js` are directly
included in the exact scanner-owned precache list for both routes. Worker
accepts memory-local Blob jobs; no file/network/storage API. Bounded job queue,
generation/request IDs, cancellation/worker termination, 30s timeout, idle
teardown, and DOM Canvas fallback preserve scanner functionality even if Worker
construction, module loading or worker canvas fails. The same pure pixel engine
runs in both paths; no new dependency, wider camera/WASM policy, or backend.
Import/Export cancel retains working pages already imported and leaves no
partial download. The existing native file/camera picker remains unchanged.

Edge suggestions now require consistent independent contrast on all four edges,
reject significant competing bright components, and compare multiple thresholds
including a shadow-sensitive probe. Low-confidence, clipped, ambiguous or
discordant results fall back to full-frame manual adjustment. Suggestions are
not guaranteed and still need user verification. Unit corpus is reproducible:
`node scripts/test-scanner-engine.mjs` (22 known clear synthetic quads,
9 uncertain scenarios; accepted 22/22, worst normalized drift .00515, all 9
manual fallback; identity/gray/BW and cooperative cancellation assertions).
`node --experimental-strip-types scripts/test-document-scanner.mjs` remains
valid. Synthetic 12 MP Chromium same harness: four-page import 3.755s → 2.091s
and PDF ready 4.162s → 3.095s (1×); four-page import 8.966s → 1.565s and PDF ready
14.812s → 5.938s at CDP 4× throttle. All four generated two-version four-page
PDFs are byte-identical SHA256
`f0a7255dd2ba962ac337ff4ea925c9e2064cc7276fb2b8e5512b9fb839788d76`.
Worker instrumentation 28/28 actual successes; zero unexpected requests/errors.
CDP CPU throttling and shared desktop Chromium do not measure physical phone
performance, and worker scheduling may differ from main-thread throttling.
Physical iPhone/Android installation, camera and limited-memory devices remain
untested. HEIC, OCR, live camera permissions, and local recovery not added.

**Immutable engine release rule:** change the versioned filenames and broker URL
on any future engine/worker content change, update exact precache paths for both
workers and their worker-import guard together, and verify offline update and
old-scope behavior. Keep both manifest IDs/start/scope, cache ownership prefixes
and legacy URL behavior. No document files or result blobs may enter caches.
