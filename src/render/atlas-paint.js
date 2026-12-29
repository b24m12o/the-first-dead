/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Paints every picture in the atlas, area by area (src/render/paint/). The order matters: it is the order the
// regions are packed in, and the order the random details are drawn in
import { rand } from '../core/util.js';
import { paintBasics } from './paint/basics.js';
import { paintBlast } from './paint/blast.js';
import { paintSurvivors } from './paint/survivors.js';
import { paintBlocks } from './paint/blocks.js';
import { paintStreet } from './paint/street.js';
import { paintInteriors } from './paint/interiors.js';
import { paintDead } from './paint/dead.js';
import { paintPeople } from './paint/people.js';
import { paintBeasts } from './paint/beasts.js';
import { paintGore } from './paint/gore.js';
import { paintProps } from './paint/props.js';
import { paintStreetLife } from './paint/street-life.js';
import { paintCues } from './paint/cues.js';
import { region } from './atlas.js';
import { puddlePicture } from '../world/stains.js';
import { RF_SIZES, WB_SIZES } from './bake.js';
export function paintAtlas() {
  paintBasics();
  paintSurvivors();
  paintBlocks();
  paintStreet();
  paintInteriors();
  paintDead();
  paintPeople();
  paintBeasts();
  paintGore();
  paintProps();
  for (const [n, [w, h, z]] of Object.entries(WB_SIZES))
    region(
      n,
      w,
      h,
      (a, e) => {
        if (!/win$/.test(n)) return;
        e.fillStyle = n === 'wb_c30win' ? '#9fc4d8' : '#ffb060';
        if (n === 'wb_c30win') e.fillRect(-16.5, 17.4 - 24.5 + z / 2, 33, 21);
        else e.fillRect(-8.5, 17.2 - 20.6 + z / 2, 17, 14);
      },
      0.2,
      0.5,
      0.7
    ); // the 3D wall blocks; a lit window's pane glows (drawn where the glass sits in the picture)
  for (const [n, [w, h]] of Object.entries(RF_SIZES)) region(n, w, h, () => {}, 0.12, 0.4, 0.6); // the roof pieces, last: they only fill the gaps left in the atlas's rows
  for (let v = 0; v < 4; v++)
    region(
      'puddle' + v,
      64,
      40,
      a => {
        puddlePicture(a, v); // standing water: glassy, so lamps reflect in it
      },
      1.0,
      0,
      0
    );
  paintStreetLife();
  paintBlast(); // (last: nothing before it moves)
  paintCues();
  region('painted', 30, 18, freshPaint, 0.7, 0.2, 0.4); // (story-scenes.js)
}
// a roller's width of white paint, just laid: square at its sides, a dribble where the sleeve ends, running thin at the
// top and bottom so that one goes into the next
function freshPaint(a) {
  for (let x = -12; x < 12; x += 0.8) {
    const top = rand(4.5, 7.5),
      g = a.createLinearGradient(0, -top, 0, top),
      o = Math.abs(x) > 11 ? rand(0.3, 0.9) : rand(0.75, 1);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, `rgba(255,255,255,${o})`);
    g.addColorStop(0.65, `rgba(255,255,255,${o})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    a.fillStyle = g;
    a.fillRect(x, -top, 0.9, top * 2);
  }
}
