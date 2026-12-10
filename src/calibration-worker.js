import init from 'manifold-3d/manifold';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {buildCalibration} from './calibration.js';

self.onmessage = async ({data}) => {
  try {
    const module = await init({locateFile: () => wasmUrl});
    module.setup();
    const chunks = buildCalibration(module, data.printer);
    self.postMessage({chunks}, chunks.map(chunk => chunk.buffer));
  } catch (error) {
    self.postMessage({error: error.message || 'Could not prepare calibration pack.'});
  }
};
