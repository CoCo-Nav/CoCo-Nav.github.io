/** Export CityNav-Streets traffic and pedestrians for the FPV camera. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CityEngine } from '../../src/engine.mjs';
import { visualState } from '../../src/visual-state.mjs';

const dest = process.argv[2];
if (!dest) throw new Error('Pass a destination directory');
mkdirSync(dest, { recursive: true });
for (const town of ['waterfront', 'boulevard', 'nightmarket', 'oldtown']) {
  const engine = new CityEngine({
    episodeId: town + '-01-s14', robotId: 'go2', domain: 'outdoor', sensors: []
  });
  const frames = [];
  for (let i = 0; i < 187; i++) {
    // The camera is replaced by the flight path in flight.py.
    frames.push(visualState(engine, { eye: [0, 1, 0], target: [0, 1, 1], fov: 86, far: 180 }));
    engine.advanceSteps({ throttle: 0.35, turn: 0.05 }, 1);
  }
  writeFileSync(join(dest, town + '-movie.json'), JSON.stringify({ frames }));
}
