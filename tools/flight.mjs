/** Capture CityNav street activity for the free camera in the project film. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(process.env.COCO_ROOT || join(here, '../../CoCo'));
const sim = name => import(pathToFileURL(join(root, 'citynav/sim', name + '.mjs')));
const { CityEngine, STEP_SECONDS } = await sim('engine');
const { visualState } = await sim('visual-state');

const dest = process.argv[2];
if (!dest) throw new Error('Pass a destination directory');
mkdirSync(dest, { recursive: true });
const camera = {eye: [0, 1, 0], target: [0, 1, 1], fov: 86, far: 180};

function record(episodeId, count, options = {}) {
  const engine = new CityEngine({ episodeId, robotId: 'go2', sensors: [], ...options });
  const frames = [];
  for (let i = 0; i < count; i++) {
    if (engine.ticks !== i) throw new Error('Early stop in ' + episodeId);
    frames.push(visualState(engine, camera));
    engine.advanceSteps({ throttle: 0.35, turn: 0.05 }, 1);
  }
  return { frames, stepSeconds: STEP_SECONDS };
}

for (const town of ['waterfront', 'boulevard', 'nightmarket', 'oldtown']) {
  const data = record(town + '-01-s14', 187, { domain: 'outdoor' });
  writeFileSync(join(dest, town + '-movie.json'), JSON.stringify(data));
}
for (const id of ['native-02-s22', 'native-05-s14', 'native-06-s14', 'native-06-s11', 'native-07-s14', 'native-07-s17']) {
  const data = record(id, Math.ceil(12 / STEP_SECONDS) + 1);
  if (!data.frames[0].nativeMap) throw new Error('Expected a native map in ' + id);
  writeFileSync(join(dest, id + '.json'), JSON.stringify(data));
}
