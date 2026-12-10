import {makePanel, stlBytes} from './geometry.js';
import {zipParts, strToU8} from './zip.js';
import {profileSidecar} from './print-profile.js';
import {assertPartsFit, printerSizeText} from './printer-settings.js';

export const CALIBRATION_BANDS = Object.freeze([0, 36, 73, 109, 146, 182, 219, 255].map(tone => ({
  tone,
  thickness: (3 - tone / 255 * 2.2).toFixed(2),
})));
export const CALIBRATION_SLOTS = Object.freeze(['3.0', '3.1', '3.2', '3.3', '3.4', '3.5']);

function lightLadder(printer) {
  const cols = 121, rows = 2, tones = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1) {
    tones[y * cols + x] = CALIBRATION_BANDS[Math.min(7, Math.floor(x / 15))].tone;
  }
  return makePanel({width: 120, height: 80, min: 0.8, max: 3, cols, rows, tones, printer});
}

function meshOf(solid) {
  if (solid.status() !== 'NoError' || solid.volume() <= 0) throw Error('Could not build a closed calibration part.');
  const mesh = solid.getMesh(), vertices = new Float32Array(mesh.vertProperties.length / mesh.numProp * 3);
  for (let i = 0; i < vertices.length / 3; i += 1) for (let axis = 0; axis < 3; axis += 1) vertices[i * 3 + axis] = mesh.vertProperties[i * mesh.numProp + axis];
  return {vertices, faces: new Uint32Array(mesh.triVerts)};
}

function mechanicalParts(module) {
  const {CrossSection: C} = module, owned = [];
  const own = value => (owned.push(value), value);
  let plate = own(C.square([100, 60], true).extrude(6));
  for (let index = 0; index < CALIBRATION_SLOTS.length; index += 1) {
    const slot = own(C.square([Number(CALIBRATION_SLOTS[index]), 15], true).extrude(8).translate([-35 + index * 14, -22.5, -1]));
    plate = own(plate.subtract(slot));
  }
  const tab = own(C.square([30, 10], true).extrude(3));
  const plateMesh = meshOf(plate), tabMesh = meshOf(tab);
  for (const value of owned) value.delete();
  return [{name: 'clearance-ladder', mesh: plateMesh}, {name: 'clearance-tab', mesh: tabMesh}];
}

export function calibrationGuide(printer) {
  const bands = CALIBRATION_BANDS.map((band, index) => `Band ${index + 1}: ${band.thickness} mm (tone ${band.tone})`).join('\n');
  const slots = CALIBRATION_SLOTS.map((width, index) => `Slot ${index + 1}: ${width} mm wide`).join('\n');
  return `LITHOPHANE CALIBRATION PACK

${printerSizeText(printer)}
Supported printers: A1 mini and Bambu A1.

LIGHT / THICKNESS LADDER
Print the 120 x 80 mm panel with the same filament, LEDs and orientation you plan to use.
Hold it in front of the intended light and look through it. Record which bands remain distinguishable and which disappear.
${bands}

CLEARANCE LADDER
Print the 100 x 60 x 6 mm plate and the 30 x 10 x 3.0 mm tab flat on the bed.
Slide the tab into each slot from the open edge. Record the first slot that accepts the tab with light drag, and the first that is loose.
${slots}

Use the result to choose the clearance for a frame or rail test. This is a printer, fit and light check, not a frame specification or load rating. Measure the actual frame or rail before changing a published model.

RESULTS
Band that disappears first: ______
Band that remains visible: ______
First slot that accepts the tab: ______
First loose slot: ______
Filament / colour: ______
LED / light: ______

PRINTING
Print in millimetres with the same layer height as your panel (0.12–0.16 mm on this page). Use your normal lithophane filament, plate and starting profile; confirm the profile after import. Keep the light ladder vertical and the clearance plate flat. Remove any elephant's foot before judging the narrow slots.

FILES
light-ladder.stl
clearance-ladder.stl
clearance-tab.stl
CALIBRATION-GUIDE.txt
PRINT-SETTINGS.json
`;
}

export function calibrationParts(module, printer) {
  const light = lightLadder(printer);
  const parts = [{name: 'light-ladder', mesh: light}, ...mechanicalParts(module)];
  assertPartsFit(parts, printer);
  return {parts, guide: calibrationGuide(printer)};
}

export function buildCalibration(module, printer) {
  const {parts, guide} = calibrationParts(module, printer);
  return zipParts({
    'light-ladder.stl': stlBytes(parts[0].mesh),
    'clearance-ladder.stl': stlBytes(parts[1].mesh),
    'clearance-tab.stl': stlBytes(parts[2].mesh),
    'CALIBRATION-GUIDE.txt': strToU8(guide),
    'PRINT-SETTINGS.json': profileSidecar('lithophane', printer),
  });
}
