/** Rebuild the chapter buttons from the same shot list as the FPV player. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import '../assets/data/flight.js';

const { shots, duration } = globalThis.COCO_FLIGHT;
const assets = fileURLToPath(new URL('../assets/', import.meta.url));
const film = assets + 'motion/flight.mp4';

if (shots[0].at !== 0 || new Set(shots.map(s => s.id)).size !== shots.length) {
  throw new Error('The FPV timeline must start at zero and use unique shot IDs');
}
for (const [i, shot] of shots.entries()) {
  const end = shots[i+1]?.at ?? duration;
  if (!(shot.at <= shot.still && shot.still < end)) {
    throw new Error('Preview outside the shot for ' + shot.id);
  }
  // The three city covers also appear at full size in CoCo's documentation.
  const cover = ['downtown', 'jiading', 'campus'].includes(shot.id);
  execFileSync(process.env.FFMPEG || 'ffmpeg', [
    '-loglevel', 'error', '-y', '-ss', String(shot.still), '-i', film,
    '-frames:v', '1', '-vf', cover ? 'scale=768:432:flags=lanczos' : 'scale=448:252:flags=lanczos',
    '-quality', cover ? '85' : '78', assets + 'citynav/' + shot.id + '.webp'
  ]);
}
