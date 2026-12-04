# ditmesh-site

Release download metadata is generated from `release-manifest.json`. Use `python3 tools/release_manifest.py sync`, then regenerate language pages; [release synchronization](RELEASE_SYNC.md) documents the automatic PR workflow and offline checks.

Official website for [DitMesh](https://github.com/agentx-icu/ditmesh), served at
**https://ditmesh.agentx.icu**.

A static site (no build toolchain, third-party fonts or trackers) in English and 简体中文,
laid out like [toxee-site](https://github.com/agentx-icu/toxee-site):

| URL | Language |
| --- | --- |
| `/` | follows the visitor's browser language, with an EN / 中文 toggle |
| `/en/` | English |
| `/zh/` | 简体中文 |

## Layout

| Path | What |
| --- | --- |
| `index.html` | The single source page. Every text node exists in both languages as `<span class="en">` / `<span class="zh">`; `html[data-lang]` picks one. |
| `en/index.html`, `zh/index.html` | **Generated** language-pinned copies. Never edit by hand; run `python3 tools/build_lang_pages.py` after every change to `index.html`. |
| `tools/build_lang_pages.py` | The generator for the two pages above; it also localizes the `SoftwareApplication` JSON-LD block. |
| `tools/check_site.py` | Fails when `index.html` or `404.html` reference a missing local file or `#anchor`, when an English string has no Chinese counterpart, when a screenshot is missing for one language, when the JSON-LD is invalid, or when `sitemap.xml` does not list `/`, `/en/` and `/zh/`. |
| `tools/check_release.py` | Fails when the checked-in release info (links, file names, sizes and dates in `index.html`, the `FALLBACK` block in `assets/main.js`, the JSON-LD `softwareVersion`) no longer matches the latest release. |
| `404.html` | Bilingual not-found page with absolute links (GitHub Pages serves it for any missing path). |
| `assets/style.css` | Styles. Light theme follows the app's teal and brass; dark mode follows `prefers-color-scheme`. |
| `assets/main.js` | Language toggle, the phone menu, the full-size screenshot viewer, tabs, copy buttons, OS detection, the Morse tape and the release resolver. |
| `assets/img/app_icon.png`, `favicon.png` | The app icon (from `apps/ditmesh/macos/Runner/Assets.xcassets`). |
| `assets/img/{en,zh}/{desktop,ios,ipad,android}/` | WebP copies of the real UI captures in `ditmesh/doc/screenshots` (desktop = macOS). |
| `assets/img/{en,zh}/og.jpg` | Social preview image per language. |
| `CNAME`, `.nojekyll` | GitHub Pages custom domain and raw static serving. |
| `sitemap.xml`, `robots.txt` | Search-engine sitemap (`/`, `/en/`, `/zh/` with hreflang alternates) and the robots file pointing at it. Update both if pages are added. |
| `.github/workflows/pages.yml` | Deploys the repository root with GitHub Pages. |
| `.github/workflows/check.yml` | On pushes, pull requests and weekly: fails if `en/` / `zh/` were not regenerated, if `tools/check_site.py` finds a broken link or translation, or if `tools/check_release.py` finds stale release info. |

## Release links

DitMesh release assets carry the version in their filename (for example
`ditmesh-1.0.1-macos-arm64.pkg`). The page therefore matches each package by its
stable suffix (`macos-arm64.pkg`, `windows-x64.msi`, `android.apk`, and so on). On
every page load `assets/main.js` asks GitHub's stable `/releases/latest` resolver for
the newest release and swaps in each exact `browser_download_url`, file name, size and
SHA-256 digest. The hero button links the package for the detected OS (and CPU, when
the browser reveals it); the matching download card and install tab are preselected.

If a stable release is missing a package, or has more than one asset with the same
suffix, that link is disabled instead of silently pointing at an older release. This
keeps the version heading and every active download link on the same release.

When JavaScript or the GitHub API is unavailable, the static links in `index.html` and
the `FALLBACK` block at the top of `assets/main.js` are used. After a published stable release, run `python3 tools/release_manifest.py sync` and regenerate the language pages, or use the automatic release-sync PR. The validated inventory updates links, filenames, sizes, dates, checksums and fallbacks together. If asset naming changes, review the `data-asset` / `data-file` attributes. See [release synchronization](RELEASE_SYNC.md). The existing weekly `check_release.py` check still detects drift.

## Screenshots

The site uses the December 4, 2026 development captures at [DitMesh revision
`5cd7a3f`](https://github.com/agentx-icu/ditmesh/commit/5cd7a3fb9e29d05024b493acef0a8b7e3afecbd9).
The screenshot note on the page identifies them as development builds. Download
links and checksums track the published stable release independently.

To refresh the images after the app's captures change, convert them from a DitMesh
checkout (needs ImageMagick and `cwebp`):

```bash
S=../ditmesh/doc/screenshots
for l in en zh; do
  for s in conversation group_conversation listen reference translator me network_bootstrap backup_wizard chat_list contacts; do
    magick $S/macos/$l/$s.png -resize 1280x png:- | cwebp -quiet -q 80 -m 6 -o assets/img/$l/desktop/$s.webp -- -
  done
done
```

Phones use 440 px (iOS) and 412 px (Android) widths; the iPad uses 774 px.
Cover any complete identity or request IDs, QR codes and bootstrap node values
while preserving the layout. Match the image dimensions in `index.html` to the
exported files. Each 1200 × 630 social preview pairs the localized desktop and
iPhone conversation captures on a teal background.

## Local rhythm demo and first contact

`#try-rhythm` compares a measured key-press sample with normalized 10 WPM timing.
The initial CQ fixture is explicitly illustrative. Visitors can hold the on-screen
key, Space or Enter to replace it with their own timings in tab memory. No audio
starts automatically; Stop, Escape, focus loss and page hiding stop playback.
There is no microphone, upload, local persistence or browser Tox connection.
`#first-contact` is a bilingual two-person CQ/reply guide and explains delivery
receipts and the need for both applications to stay running and reachable.

Behavior checks use Node's built-in test runner (no application dependencies):

```bash
node --test tests/rhythm-demo.test.cjs
python3 tools/check_site.py
```

Optional browser regression uses a temporary Playwright installation and an
installed Google Chrome; start the local preview first:

```bash
npm install --prefix /tmp/ditmesh-browser-check --no-save playwright
NODE_PATH=/tmp/ditmesh-browser-check/node_modules node tests/browser-rhythm.cjs
```

Override `DITMESH_SITE_URL` for a different preview URL and
`DITMESH_BROWSER_OUTPUT` for the screenshot directory. The script verifies both
languages, keyboard and pointer capture, playback teardown, blocked GitHub API,
mobile width and no-JavaScript behavior. See
[verification notes](docs/2026-11-25-rhythm-guide.md).

## Local preview

```bash
python3 -m http.server 8000
# open http://127.0.0.1:8000/, /en/ or /zh/
```

## Deployment

1. In repository Settings → Pages, set **Source** to **GitHub Actions**.
2. Add the custom domain `ditmesh.agentx.icu` and enable HTTPS after DNS is ready.
3. Point DNS with a CNAME: `ditmesh.agentx.icu CNAME agentx-icu.github.io.`
4. Push to `master` or run the **pages** workflow manually.

## Content updates

Edit both language spans when changing copy, then run
`python3 tools/build_lang_pages.py`. Feature claims should match the DitMesh README,
`doc/operations/NETWORK.md` and `site/privacy.md`.

## Licence

GPL-3.0, same as DitMesh. See [LICENSE](LICENSE).
