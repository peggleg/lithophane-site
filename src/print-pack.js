import {stlBytes, threeMfParts} from './geometry.js';
import {zipParts, strToU8} from './zip.js';

export const PRINT_PACK_FILES = Object.freeze([
  'lithophane-panel.stl',
  'lithophane-panel.3mf',
  'PRINT-GUIDE.txt',
  'SETTINGS-RECIPE.json',
  'LICENCE.txt',
]);

export function printPackMetadata({panel, printer, frame, frameUrl, createdAt = new Date().toISOString()}) {
  return {
    pack: 'lithophane-print-pack',
    packVersion: 2,
    generator: 'lithophane',
    createdAt,
    printer,
    frame,
    frameUrl,
    panel: {width: panel.width, height: panel.height, min: panel.min, max: panel.max, detail: panel.detail},
    files: [...PRINT_PACK_FILES],
  };
}

export function printPackLicence() {
  return `LITHOPHANE PRINT PACK

The panel in this pack was generated locally from the source image. The source image is not included.
Frame models are separate MakerWorld downloads at https://makerworld.com/en/@peggleg; their licences apply.
The repository code and artwork licence applies to the generator:
https://github.com/peggleg/lithophane-site (LICENSE and THIRD-PARTY-NOTICES).
`;
}

export function printPackFiles({mesh, printer, guide, recipe, metadata, licence, progress = () => {}}) {
  return zipParts({
    'lithophane-panel.stl': stlBytes(mesh),
    'lithophane-panel.3mf': threeMfParts(mesh, progress, printer),
    'PRINT-GUIDE.txt': strToU8(guide),
    'SETTINGS-RECIPE.json': strToU8(recipe),
    'PRINT-PACK.json': strToU8(JSON.stringify(metadata, null, 2)),
    'LICENCE.txt': strToU8(licence),
  });
}
