# Design Studio

A static, browser-only collection of generators for lithophanes, printable homeware, desk storage, pegboards, games and personalised gifts. Photos, previews and models stay in tab memory and are downloaded directly. There are no upload endpoints, accounts, analytics or cookies. Only the System/Light/Dark preference is stored in local storage (`design-studio-theme`); photos, text and models are never stored there. Exports run in cancellable Web Workers and downloads remain on the visitor's device.

## Studio pages

The site has 20 built pages in four navigation groups:

- **Personalise:** `lithophane/`, `cylinders/`, `folding-fan/`, `nameplates/`, `keyrings/`, `clickers/` and `ornaments/`. `colouring-postcards/` and `stained-glass/` are also available outside the main navigation.
- **Home & Living:** `coasters/`, `kitchen/`, `bathroom/` and `hooks/`.
- **Workspace:** `desk/`, `mounts/` and `pegboards/`.
- **Hobbies & Games:** `seeds/`, `crochet/` and `games/`.

Every generator offers local updates, STL downloads and printable Bambu project files. Several pages also include fit-test coupons, print guides and filament estimates.

## Run locally

Requires Node 22.12 or newer.

```sh
npm ci
npx playwright install chromium
npm run dev
```

The dev server defaults to port 5173. Build and preview the production and noindex preview variants with:

```sh
npm run build
npm run build:preview
npm run check:preview
npm run check:resolution
npm run preview:pages
```

`npm run preview:pages` serves `dist-preview` on port 4175. Run the browser checks against it in another terminal:

```sh
npm run test:browser:smoke
npm run test:browser:all
```

Playwright's Chromium is the default browser. Set `CHROMIUM_PATH` to use a system Chromium instead. A manual live-site pass should load a JPEG/PNG/WebP, adjust crop and tones, inspect the preview overlay, export STL and 3MF, cancel an export, and reset.

## Verification and CI

The current suite is **400 Node tests**, a **16-script browser smoke suite** and a **74-script full browser suite**.

- `npm test` runs the Node suite.
- `npm run check:resolution` validates full-resolution meshes, every directed edge, STL coordinates and 3MF records.
- `npm run test:browser:smoke` covers navigation, homepage, WebGL fallback, stale exports, settings recipes and share links, calibration, print packs, desk, products, text generators, studio layout, fans, cylinders, hooks, ornaments and crop controls.
- `npm run test:browser:all` runs every browser check that uses the standard preview server.

[GitHub Actions](.github/workflows/ci.yml) runs the Node suite, `check:assets`, both builds, `check:preview` and `check:resolution` on pull requests and pushes. A browser smoke job runs on every change, and the full browser suite runs nightly at 03:00 UTC. npm and Playwright browsers are cached. Checks that need a separate seasonal or alternate-origin server are not part of the nightly job until those servers have a CI recipe.

## Artwork assets

Full-resolution image masters are archived outside Git; the repository keeps 1600 px app masters for flat and cylinder artwork. `npm run check:assets` enforces the 500 MiB tracked-repository budget. Restore the originals and the previous `src/seasonal.js` with `npm run assets:restore -- <archive>`. To rebuild derivatives, restore first, then run `ASSET_ARCHIVE_DIR=<new-archive> npm run assets:optimize`. Close preview servers and browser tabs using the artwork first; Windows can lock image files during replacement. Reverting the asset commit also restores the PNG imports.

## Deployment

`npm run build` writes `dist` for production. `.env.production` sets the canonical root to `https://imgdrop.app/lithophane/`, and the build uses that path as its asset base. Deploy `dist` under `/lithophane/`; do not deploy it over the domain root. Merge the generated `dist/_headers` rules into the existing deployment's root `_headers` file, and merge the crawler and sitemap lines from `dist/robots.txt` into the existing root policy.

`npm run build:preview` writes a root-hosted, noindex preview to `dist-preview` for Cloudflare Pages. Preview mode disables the production canonical URL, sitemap and indexing even when `SITE_URL` is present. An online preview is publicly reachable unless Cloudflare Access protects it. See [PREVIEW_DEPLOYMENT.md](PREVIEW_DEPLOYMENT.md) for the preview workflow and access notes.

`dist/robots.txt` is a merge proposal, not an effective subpath policy. Preserve the existing root rules; the generated file asks selected training crawlers not to crawl `/lithophane/`, while ordinary search indexing remains allowed. Submit `/lithophane/sitemap.xml` in Search Console and Bing Webmaster Tools after launch. Review Cloudflare bot controls in the actual account before adding challenges; robots rules are advisory.

All dependencies are bundled; there are no runtime CDNs, remote fonts, API calls or secrets. Static hosting is intended to fit the Cloudflare Pages free plan; verify current quotas and pricing before deployment.

## Printer and print profiles

Every generator defaults to the **Bambu A1 mini**: a 180 mm build volume with a 170 mm per-part design allowance. The optional **256 mm** selection targets a Bambu A1, with a 256 × 256 × 256 mm build volume. Limits and part-size checks live in `src/printer-settings.js`.

Print defaults live in `src/print-profile.js` and are shared by exports, filament estimates and the UI:

- Standard lightweight parts use 8% gyroid sparse infill and 2 wall loops.
- Cylinder walls use 100% gyroid infill, 2 wall loops and 4/4 skins to hide layer lines; cylinder stands keep 8% gyroid and 3/3 skins.
- Skins are 3 top/3 bottom by default; keyrings and nameplates use 2/2, lithophanes and fans use 4/4, coasters use 5/5 and coaster holders use 3/3.
- Load-bearing parts (character wall hooks, desk clamps, mounted accessories, pegboard panels/supports and cupboard hinge halves) use 30% gyroid, 4 wall loops and 5/5 skins.
- 3MF exports are Bambu Studio project files with the selected printer and starting profile. STL ZIPs include `PRINT-SETTINGS.json` as a reference. Support settings and colour changes follow the generator's selected mode.
- Filament figures are geometric shell-and-infill estimates, not slicer measurements or strength ratings.

See [AGENTS.md](AGENTS.md) for the complete per-generator policy and the frame/LED notes.

## Privacy and security

Processing is local to the visitor's browser. There are no upload endpoints, analytics, cookies or third-party runtime requests. The Content Security Policy permits local WebAssembly compilation without general `unsafe-eval`. Public site assets and generator code can still be downloaded and copied; visitor photos never leave the device.

## Known limits

- Physical frame, LED fit, thermal clearance, cable routing and assembly checks are still pending. Frame compatibility presets stay disabled until measured.
- A real-print gallery is not yet published. Some fit coupons and stand slots still need physical test prints.
- The backlit preview is an illustrative tone curve, not a calibrated prediction of filament transmission.
- 3MF archive checks do not prove sliced toolpaths. Confirm the selected profile after import in Bambu Studio or OrcaSlicer.

## Licence

The original code, artwork, models and documentation are proprietary; see [LICENSE](LICENSE). Third-party components remain under their own licences; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Visitor photos and models exported from a visitor's own photo are not claimed.

## Documentation

- [CHANGELOG.md](CHANGELOG.md) — recent changes and detailed feature history.
- [QUALITY_VALIDATION.md](QUALITY_VALIDATION.md) — resolution, export and slicer evidence.
- [PRODUCT_REVIEW.md](PRODUCT_REVIEW.md) — historical product review and remaining feature ideas.
- [PREVIEW_DEPLOYMENT.md](PREVIEW_DEPLOYMENT.md) — Cloudflare Pages preview workflow.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — implementation notes and follow-up work.
- [FAN_PREVIEW.md](FAN_PREVIEW.md) — folding-fan preview notes.
- [models/bambu-led-frames](models/bambu-led-frames/README.md) — CAD, STL and STEP frame sources.
