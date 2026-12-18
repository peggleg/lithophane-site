# Changelog

Notable changes and detailed feature history for Design Studio. Current setup and verification live in [README.md](README.md).

## 2026-12-18

- Added true image resizing to the flat lithophane and cylinder photo studios: Fill, Fit whole photo, Stretch and Custom size (20–400%) modes with position controls, replacing the enlarge-only zoom. Defaults reproduce the previous cover behaviour and old recipes still load.

## 2026-12-17

- Added an optional built-in solid top lid for lithophane cylinders. The lidded variant exports lid-down for printing, then flips over so the open end seats on the stand; the open cylinder remains the default.

## 2026-12-15

- Added photo cylinders: one to four local photos around a cylinder, with panorama-crop and mirror-tile wrap modes, using the existing seam, tone and download pipeline.
- Added a midtone (gamma) control and highlight/shadow clipping feedback to the flat lithophane and cylinder studios. Lithophane recipes keep the midtone setting; cylinder guides record it.

## 2026-12-12

- Cylinder 3MF exports now use 100% gyroid infill, 2 wall loops and 4/4 skins for the cylinder wall, restoring light transmission and hiding layer lines. Cylinder stands keep 8% gyroid and 3/3 skins.

## 2026-12-11

- Added “Added” dates to cylinder gallery cards. The 16 original holiday panoramas are dated 2026-11-03; later entries use their catalogue date.
- Added 18 cylinder panoramas across the holiday, Gonk, Animals and themed sections.

## 2026-12-10

- Added rotation, horizontal/vertical mirror and panel aspect-ratio lock controls to the single lithophane panel, included in settings recipes and the print guide.
- Added a lithophane calibration pack: a light/thickness ladder, clearance plate and tab, with a print guide.
- Added a versioned lithophane print pack with STL, 3MF, guide, settings recipe, licence and metadata.

## 2026-12-09

- Added local JSON settings recipes for the lithophane studio: printer, frame, panel, crop and tone settings, with validation and no photo/model content.
- Added a Copy link action for lithophane settings recipes; settings travel in the URL hash and are validated on load.
- Archived full-resolution artwork masters outside Git and replaced the tracked flat/cylinder artwork with 1600 px WebP derivatives.
- Added `npm run assets:optimize`, `npm run assets:restore` and `npm run check:assets`; CI enforces the 500 MiB tracked-repository budget.

## 2026-12-08

- Added GitHub Actions CI: Node tests, both builds, preview/resolution checks, a 12-script browser smoke job and a 70-script nightly browser suite.
- Ignored late export-worker messages after a settings change in the desk, home and text studios.
- Made the full Node suite green (385 tests); replaced stale catalogue snapshot tests with stable-ID catalogue checks.
- Retired the Pets, Photography and Reading collections, including Circa.
- Added a single page registry for build inputs, SEO, navigation, homepage cards and page checks.
- Added a WebGL fallback preview on every generator page.

## Earlier feature history

> These notes were moved from the pre-split README. Counts and route lists describe the checkpoint when they were written; see the current [README.md](README.md) and [QUALITY_VALIDATION.md](QUALITY_VALIDATION.md) for current verification.

### Design and seasonal collection

The selected visual direction is **Option 03 — Crafted keepsakes**: oat/paper textures, forest-green accents, serif headings and warm product styling. This replaces the initial Option 01 cream/terracotta direction. See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for completed work and launch/physical-design tasks.

The seasonal catalogue contains 48 detailed grayscale illustrations across Christmas, Easter, Halloween, Valentine’s Day, New Year 2027, Mother’s Day, Father’s Day and Thanksgiving. Each holiday has four portrait and two landscape samples. The original twelve portrait samples retain their IDs and artwork. New illustrations use locally bundled four-cell atlas sheets, loaded on demand; the gallery and panel export use the same source cell. Samples automatically load at 105 × 148 mm (portrait) or 148 × 105 mm (landscape), with 3 mm maximum thickness. These are AI-generated digital illustrations, not photographs of real prints. Visitor photos, working previews and generated STL/3MF files remain browser-local.

“Use design” decodes the selected artwork in-browser and loads it into the existing studio. The selected mesh spacing and custom panel dimensions are preserved; tonal/crop-position controls are reset. Users can adjust and export immediately. Source-resolution feedback warns when the requested grid exceeds the available image pixels; finer spacing cannot invent missing detail. The browser downloads a static first-party artwork asset, without sending visitor content anywhere. Selecting a template releases the active photo reference.

LED Tealight and Bambu Lab Light Kit frame variants are planned for seasonal designs, but the exported files currently contain **flat panels only**. Do not describe them as complete lamps or validated frame-compatible downloads. Test actual frames, final sizes, thermal clearance, the 0.2 mm mechanical fit convention and Bambu cable slit before enabling compatibility presets or publishing model-specific download links.

Keep this README, the implementation plan and relevant Markdown documents current with every change.

Seasonal thumbnail canvases are bounded to fixed preview areas so their intrinsic export resolution cannot overlap the card content on desktop or mobile.

### Crop controls

In Fill panel mode, zoom above 100% creates room to move the image on both axes, including photos that match the panel proportions. Sliders with no available movement are disabled with a nearby explanation. Fit whole photo shows the full image with centred white margins and disables crop-only controls. Reset crop returns to 100% zoom and centred positioning without changing tones or dimensions; a new photo or seasonal design also resets crop positioning. Preview and worker exports share the same source rectangle. Print summaries include zoom and positions.

### First Bambu LED frame prototypes

Editable A6 postcard and four-sided lantern prototypes are now in [models/bambu-led-frames](models/bambu-led-frames/README.md), with STL, STEP and FreeCAD files. These have 11 mm front borders and pockets for the supplied 59 × 8 mm LED dimensions. This is a CAD checkpoint; physical fit, lighting and thermal checks remain pending, so website compatibility presets stay disabled.


### Slim postcard frame revision

The postcard prototype now uses an 8.8 mm open frame with 11 mm borders and a removable 110 × 90 mm stand with a raised, angled LED cradle. The deep hood and roof are superseded. A top-loading panel channel and removable rail use two M3 × 6 mm screws for retention in either orientation. Updated STL/STEP/FreeCAD files and insertion renders are in models/bambu-led-frames/. Digital checks cover panel insertion and assembly clearances; physical fit and illumination remain pending. The lantern geometry is unchanged.


The postcard stand is now split into a base plate and keyed press-in LED holder. Route the cable in the open-bottom central bypass before pressing the holder into the socket. Joint fit-test pieces and CAD cable-clearance/insertion checks are included. Lantern assembly renders are supplied without changing lantern geometry.


### Direct crop dragging

Drag the image directly in the preview to choose the crop. Mouse and pointer/touch input use bounded crop positions, synchronised with the sliders and worker export. Arrow keys provide keyboard positioning. At 100% the panel stays filled; optional enlargement up to 400% creates more movement room. Shrinking below the fill size has been removed so dragging cannot create blank strips. Fit whole photo remains an explicit mode with margins when aspect ratios differ.

At this checkpoint, all 19 Node tests passed, including drag direction, edge clamping, no movement on a fitted axis and no blank source edges. Chromium checks verify actual pointer dragging (50/50 to 16/25), release outside the canvas clamping to 100/100, arrow-key movement, STL download, reset to 100%, and mouse drag at a 390 × 844 responsive viewport without page overflow. Touch-event handlers are implemented; a physical phone has not been tested. Production/preview builds and preview-policy checks pass.


Physical-fit adjustment: postcard top-rail tabs are now 5.2 × 3.4 × 8.5 mm with tapered tips, giving 0.4 mm width clearance per side in the unchanged frame pockets. Reprint only the rail or try its small fit coupon first. Rear screw positions are unchanged.

### Postcard Frame V2

A separate screwless frame and rear-sliding dovetail top rail are available in [frame-v2](models/bambu-led-frames/frame-v2/README.md). The image channel is checked against V1 and remains identical. The existing base and LED-holder files are unchanged. V1 remains available; V2 has its own filenames, CAD, ZIP and small fit samples.


Frame V2 print orientation: the frame is exported display-face down and its rail exposed-rear-face down. The rail keeper is flush with that print face, with 959.32 mm² of verified plate contact. Image channel, dovetail clearance, base and LED fitting remain unchanged.


V2 loose-rail adjustment: only the top rail female dovetails now use 0.1 mm side/top clearance. The main-frame STL/STEP and frame coupon files are hash-verified unchanged; reprint only the rail or its short fit coupon.

#### Compact samples gallery

The seasonal section shows one holiday at a time, starting with Christmas. Desktop holiday buttons wrap; phones use a labelled dropdown. The gallery uses four, two or one columns according to viewport width and contains artwork without cropping. Switching collections retains the selector controls and resets the orientation filter to All. Orientation filters appear only for collections containing landscape artwork. Artwork orientation, collection names and samples are derived from catalogue data. All eight holidays now include both formats.

Gallery data and filtering regression cases run with `npm test`. DOM checks also covered buttons, dropdown selection, delegated sample actions, eight temporary holiday labels and orientation reset. Browser visual and touch checks were unavailable in the implementation session.


### Nameplates, keyrings and themes

Both text generators support two lines, 12 bundled font choices, alignment, automatic fitting, and raised/recessed lettering. They use OpenType.js outlines and Manifold WASM solid operations in cancellable workers. The rotatable Three.js preview uses the same meshes as exports. Those dependencies load only on text-generator pages. Nameplates optionally include an upright stand and slot-fit coupon. Keyrings offer rounded rectangles, capsules, circles, hearts, stars and clouds with shape-specific ring holes; the metal ring is separate. STL is a single solid, or a parts ZIP when a stand is included. 3MF contains named millimetre objects arranged alongside one another. Raised-text colour changes are explained in the guide, never embedded as printer instructions or filament assignments.

System/Light/Dark is available on all pages. An early inline boot script prevents a light flash; its CSP hash is included alongside page-schema hashes. Only the theme choice persists. The CSP permits local WebAssembly compilation (`wasm-unsafe-eval`) without permitting general JavaScript `unsafe-eval`. Preview/model lighting and filament colours are independent of page theme. Storage failures fall back to System and session-only switching.

New defaults: 160 × 50 × 3 mm plaque, 0.8 mm text relief, optional stand; 70 × 25 × 3 mm tag, 0.8 mm relief and 5 mm hole. Recessed text leaves at least 1.2 mm base; fitted font size must be at least 5 mm and detached text components must survive a 0.2 mm inset. These checks are starting assumptions for a 0.4 mm nozzle, not physical-print certification. The stand's 0.3 mm total slot allowance needs a test print. Its front lip covers 2 mm of the lower edge; lettering has at least 3 mm edge clearance.

Verification at this checkpoint: 42 automated tests; preview/production builds and per-page CSP hashes; Chromium tests for all fonts, shapes, relief modes, exports, cancellation/reset, five-page theme switching, System changes, blocked storage, mobile layout and production subpaths. Existing photo generators retain identical 2D preview pixels across theme changes and export both formats. Slic3r 1.3 CLI imports representative STL/3MF objects as manifold solids; raised keyring and recessed plaque fixtures slice successfully at 0.2 mm. Physical fit, stability and small-letter quality remain unvalidated.

### Design Studio redesign

Conversational project copy, compact navigation (Menu dropdown on desktop and mobile, without chevrons), and a remembered Light/Dark toggle. Light is the default. Nameplates and keyrings offer 12 locally bundled Noto/Nunito font faces. Keyrings support heart, star and cloud outlines plus up to eight heart, star, cloud, flower or plus symbols. The top-down symbol editor supports pointer/touch dragging, arrow-key positioning (Shift for larger steps), resizing and removal. Geometry validates placement inside the outline with 3 mm edge/hole clearance. Existing generators, exports and sample collections remain available. Physical print quality still requires testing.

#### Keyring outline correction
Shape selection now starts with suitable dimensions: rounded/capsule 70 × 25, circle 50 × 50, heart 60 × 55, star 60 × 60 and cloud 70 × 45 mm. The previous shape selection retained the thin rectangular dimensions, squashing the heart and preventing other outlines from fitting the default text. Regression coverage now selects every outline directly from a fresh page with unchanged EXPLORE text, adds a symbol and downloads both STL and 3MF. Individual top-view screenshots support visual review.

#### Top ring holes and shared symbol editor
Ring holes have 3 mm of surrounding material: left-side holes for rounded rectangles and capsules, top holes for circles, hearts, stars and clouds. Top holes are centred where possible; the heart uses an upper lobe so it clears the notch. Lettering and symbols avoid the actual two-dimensional hole position. Both keyrings and nameplates have a symbol dropdown (heart, star, cloud, flower, plus), with mouse/touch dragging, arrow-key positioning, resizing and removal. Nameplates have edge clearance without a ring-hole exclusion. Tests cover each actual top through-hole, all motifs in raised/recessed nameplates with and without stands, and both browser export formats.

Updated the home-page keyring illustration to show top holes; removed the misplaced decorative metal ring. The illustration remains separate from generated models.

#### Shape-specific ring-hole placement
Rounded rectangles and capsules use a left-side ring hole. Circles, hearts, stars and clouds retain a top hole. Text fitting, draggable symbol clearance, the editor, model exports and home-page rectangle illustrations use the same placement rule. Regression checks verify the actual through-hole position and desktop/mobile editor position for every shape.

### Mechanical clickers

Seven presets offer up to 12 buttons, 12 fonts and ten symbol collections with twelve choices each, including Christmas. Each download contains only one closed base and one cap per button, plus a text guide. There are no separate decks, inserts or fit-test models.

The default base is 15.8 mm high with a 1.8 mm floor, 9 mm blind square pockets and 5 mm upper wells. Dry-fit switches first. Glue the fixed lower housing sides to the pocket walls, or its stationary flange to the surrounding ledge. Keep adhesive off moving stems, seams, contacts and caps. Let it cure before adding the caps. Actual switch fit needs physical verification.

Caps taper from 21.5 mm to 18.8 mm with rounded corners and hollow skirts. Automated tests check closed meshes, switch-pocket floors and glue ledges, cap taper and coverage, nominal 4 mm travel, every symbol and export part counts. `npm run test:clickers` checks the complete browser flow, downloads, all presets, touch and responsive layouts.

#### Fan photo positioning

The open fan preview supports bounded mouse/touch dragging, arrow-key positioning (Shift for larger steps), 100–400% zoom and a photo-position reset. Fit whole photo remains centered. Preview and exported blade relief share the same cropped image. Samples reset the crop. Run `CHROMIUM_PATH=/usr/bin/chromium npm run test:fan` to check mouse, touch, keyboard, crop modes, reset and STL export.

Clicker symbols: 120 distinct choices across Everyday Favourites, Cute & Cosmic, Sports Club, Fruit Salad, Halloween, Christmas, Animal Friends, Great Outdoors, Snack Time, and Hobbies & Adventures. Every collection contains 12 symbols. A starter set uses its first five choices; each button can then use any symbol from the collection. Catalogue integrity and closed-cap geometry are covered by automated tests.

Clicker design limits: Letter Charms accepts 1–12 buttons, Number Pad 1–9, Daisy Chain exactly 5, and Pocket Pebble exactly 1. Name Bar and Symbol Strip have been removed. Lettering accepts individual printable letters, numbers and punctuation, including `!"£$%`; whitespace and unsupported font glyphs remain explicit errors. Count limits apply to both UI controls and generated exports. Punctuation geometry is checked in all 12 bundled fonts.

Pocket Pebble batches: select Pocket Pebble to reveal A–Z, a–z, 0–9 and custom batch lettering (1–64 characters; whitespace separates entries and duplicates are retained). Each entry exports its own base and cap in a numbered STL folder. Batch 3MF contains the same independent objects in a grid; arrange or split plates in the slicer. The single-pebble preview stays separate. Font, keyring and switch-fit settings apply to every item. Batch creation runs in a cancellable worker. `npm run test:pebble-batch` checks alphabet ZIP/3MF contents, custom duplicates, presets, limits, cancellation and mobile layout.

### Resizable desk collection

`/desk/` generates storage drawers, pen pots and sorting trays locally. Width, depth, height, wall/floor thickness, compartments, drawer count (1–4) and per-side drawer clearance are adjustable. Smooth, Soft Fluted and Slatted finishes change the exported solids; Ivory/Sand, Sage/Cream and Charcoal/Wood palettes affect the preview only.

Each finished part is measured in its supplied printing orientation and must remain within 170 × 170 × 170 mm for the A1 mini’s 180 mm build volume. Invalid or oversized settings block generation and downloads. Brims, supports and slicer exclusions still need checking. Parts may require multiple plates; 3MF is not printer-bed packing.

Print the drawer case on its closed back, open front upwards, so its shelves print vertically. Print drawers, pots and trays bottom-down and open-side-up. STL ZIP and millimetre 3MF contain separate named parts; the guide lists their print sizes and orientation. The assembled preview includes an open-drawer view and a view of printing orientations. Physical fit, strength and surface quality are untested.

Validation at this checkpoint: 73 unit tests passed, including eight desk geometry tests for connected/closed/oriented meshes, actual part sizes at the 170 mm limit, resized geometry, dividers, floors, finish changes, assembly dimensions and case/drawer collision checks at 0.2 mm clearance. `npm run test:desk` covers all three items and finishes, resizing, all downloads, invalid settings, palettes, reset/cancellation, mobile and touch. `npm run test:navigation` checked the seven pages then present at desktop/tablet/mobile sizes in both themes. Production and preview builds plus the seven-page CSP/indexing checks passed.

Sorting trays now default to removable inner boxes in a 2 × 2 layout. Rows (1–3), columns (1–4) and per-side clearance (0.2–0.8 mm) are adjustable; fixed dividers and open trays remain optional. Every lift-out box has a separate solid floor and walls, a smooth interior, and a top 0.8 mm below the tray rim. Profiles are clipped to the rounded tray interior with physical clearance. Preview, print-size checks, ZIP and 3MF include each numbered box as an independent part. Digital tests cover all finishes, corner and neighbor collisions, closed floors and export counts; physical fit remains untested.

The sorting tray also offers “Full-width pen box + smaller boxes”. One lift-out pen box spans the tray width and defaults to 50% of its interior depth (adjustable 25–65%). Columns and rows apply to the remaining area. All insert dimensions derive from tray size, finish, wall thickness and clearance; internal spans are listed in the UI and print guide. Selecting this layout starts with one row of smaller boxes. Dimensions that cannot provide the minimum usable space are rejected. Geometry checks cover auto-sizing, part-size limits, collision clearance and separate pen-box STL/3MF exports.

Stackable drawer units: both top variants include four integral 1.2 mm feet with chamfered leading/trailing edges. “Locating pockets” adds matching 1.4 mm recesses with 0.3 mm side clearance; “Smooth top” is the final unit option. Stack only units with matching width and depth. Total height includes the feet, and each additional unit seats 1.2 mm into the one beneath. Drawer cases require at least 2.4 mm walls, preserving roughly 1 mm of roof under the recesses. Files include a pockets/smooth suffix, and the preview has an underside view. Digital tests verify four feet/recesses, solid final tops, closed roof skins, aligned seating, lateral obstruction and the 170 mm part limit. These are nonlocking locating features; physical fit and stack stability remain untested.


Desk bins and round pen pots: square/round bins export three parts (closed body, removable bearing rim, flat flush swing lid). Integral 2 mm pivot pins seat on raised body pads; the rim encloses them. Glue the stationary rim/body joint only. Bearing clearance is 0.25 mm radial and lid gap 0.6 mm per side. Round pots use one diameter and real radial fluted/slatted detailing. All finished parts remain within 170 mm per print axis. Collision checks cover ±90° lid travel; physical fit, glue durability and balance still require print testing. Inspect pin supports in the slicer.


All generators show estimated filament in grams. Mesh-based tools sum enclosed triangle-mesh volumes at PLA density 1.24 g/cm³ with 8% gyroid and 2 wall loops, with per-part breakdowns in the UI and print guides; millimetre 3MF includes the total in Description metadata. Lithophanes retain their photo-based panel estimate and now show corner-test weight too. Pocket Pebble batches can be estimated before download and include all bases/caps in their guide. These shell-and-infill estimates exclude supports, brim, purge and waste; the slicer remains authoritative for the selected material and print settings. Run `npm run test:filament` for cross-generator browser checks.


QR keyrings: optional locally encoded link/text (up to 120 UTF-8 bytes), error correction M, raised modules at least 0.8 mm wide and a four-module quiet border. Layout is fitted inside the actual outline with a 3 mm edge/ring-hole exclusion. QR mode reserves the face, without front lettering or symbols. A light base and dark modules require a slicer colour change; exported geometry does not assign filament. Validate the scan on a physical print. Automated tests decode QR patterns recovered from the exported mesh (including UTF-8), and from the actual rendered preview, and reject undersized/dense layouts.

Desk drawers support 1–4 independent columns and 1–4 rows (up to 16 drawers), with integral vertical dividers and shelves. Drawer widths, positions and compartment validation derive from the selected grid. Back-down case printing is retained; all parts remain within the 170 mm A1 mini limit. Collision tests cover neighboring drawers and the case at closed/partly-open positions across all finishes. Existing stacking feet and top options are preserved. `npm run test:qr-drawers` covers responsive UI, validation, reset and downloads for both additions. Physical drawer fit remains unvalidated.


At this checkpoint, default slicing settings across the six generators then present: 8% gyroid sparse infill and 2 wall loops, with 2 top/bottom layers for keyrings and nameplates, 3 for clickers and desk items (and future generators), and the existing 4 for lithophanes and fans. Each 3MF writer embeds the starting values in `Metadata/project_settings.config` for compatible Bambu Studio/OrcaSlicer project imports; confirm settings after import, as geometry-only imports and other slicers may ignore them. STL ZIPs include `PRINT-SETTINGS.json` as a reference. No machine, filament, supports or colour changes are assigned. Import behaviour has not been checked in a desktop slicer.

Filament estimates now budget 0.8 mm walls and profile-specific top/bottom skins from projected mesh surface areas (2 loops × 0.4 mm, profile-specific skin layers × 0.2 mm), cap the shell budget at model volume, then apply 8% density to the remaining core at 1.24 g/cm³ PLA. This conservative geometric approximation does not generate gyroid toolpaths or promise sliced weight/strength. Thin features may remain fully filled. Lithophane preview/corner estimates use a box approximation with the same shell/core assumptions; gyroid may affect backlit image quality. Physical strength, fit and transmission still need print testing. At the earlier four-layer skin setting, default desk estimates were approximately 347.5 g versus 495.1 g at the solid-volume assumption; these are not slicer measurements. Tests check every archive writer's settings, thin-feature caps, core-only density and UI/guide consistency.


Layer policy: `src/print-profile.js` is the shared source for both exports and filament estimates. Keyrings/nameplates use 2 top and 2 bottom layers, lithophanes/fans retain 4 of each, and all other/future generators default to 3 of each. Infill remains 8% gyroid with 2 wall loops. New generators must pass their kind to the shared profile and estimate helpers.


Desk surface options now include Deep Ribs, Scalloped and Soft Wave, alongside Smooth/Soft Fluted/Slatted. New sculpted finishes have 0.6–2.4 mm projection and 4–14 mm target spacing, with tapered ends to reduce abrupt overhangs. Walnut/oat and sand/ivory preview palettes are available. Decoration stays outside the smooth cavity; inner boxes remain plain, and requested exterior dimensions include all details. Drawer fronts reserve clearance for their projection; tray inserts auto-size from the reduced body dimensions. Tests cover closed/connected nondegenerate meshes, maximum 170 mm bounds, extreme detail settings, neighbor/case/insert clearance and bin lid travel. Float32 meshes are re-imported and unified before final export to remove tiny seam triangles. Print defaults remain 8% gyroid, 2 wall loops, and 3 top/bottom layers for desk items. Physical finish and fit still need test printing. `npm run test:desk-details` checks all new styles and controls in desktop/mobile previews and downloads.


Standalone sorting boxes and pen trays are available directly from the desk Item selector. Each is one open part with a closed floor and rounded 3 mm corners, using the same hollow-box construction as the removable inserts. Width/depth start at 25 mm and cap at 170 mm, with compartment-space validation. Standalone controls hide outer-tray layouts and dividers, start with a smooth finish and allow all six finishes/palettes. Actual interior spans and filament weights are shown. Desk defaults remain 8% gyroid, 2 wall loops and 3 top/bottom layers in guides and exports. `npm run test:standalone-trays` covers resizing, exports, mobile, limits and returning to the existing tray layout.
