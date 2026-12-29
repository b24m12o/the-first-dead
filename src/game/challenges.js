/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { saveMeta } from '../core/settings.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
// Two kinds, and nothing else (there were 54 of them: most only counted what you do anyway, "kill 10,000 zombies", and
// buried the rest). The first open something for your runs: a perk to buy, an E ability, a pick in your level-up cards.
// The others are feats: hard things to have done. The save stores which ids are done, and what they open asks for them by
// id (a perk's req, a pick's lock), so an id stays as it was, whatever number it was named after
const GRP = ['Unlocks', 'Feats'];
const ch = (grp, id, name, stat, goal, scrap, desc, hint = '', unlock = undefined) => ({
  grp: GRP[grp],
  id,
  name,
  stat,
  goal,
  scrap,
  desc,
  hint,
  unlock,
});
// what a run pays you when it's over, a kill and a night (before the rest of it: evac.js, screens.js). What the challenges
// that went used to pay is in this
export const PAY = { kill: 0.6, night: 20 };
const fmt = n => n.toLocaleString('en-US');
export const CHAL = [
  ch(0, 'k1000', 'Exterminator', 'kills', 1000, 100, 'Kill 1,000 zombies', '', 'Laser Sight'),
  ch(0, 'pistol300', 'Sidearm', 'pistol', 300, 100, '300 kills with the pistol or SMG', '', 'Compensator'),
  ch(0, 'shotgun300', 'Buckshot', 'shotgun', 300, 100, '300 kills with shotguns', '', [
    'Drum Magazines',
    'Claymore ability',
  ]),
  ch(0, 'rifle300', 'Rifleman', 'rifle', 300, 100, '300 kills with rifles or machine guns', '', 'Steel-Core Ammo'),
  ch(0, 'cars50', 'Road rage', 'cars', 20, 100, 'Blow up 20 cars', 'Shoot one until it burns.', 'Frag grenade ability'),
  ch(
    0,
    'trap50',
    'Minefield',
    'trapKills',
    50,
    100,
    'Kill 50 zombies with mines, fuel cans or rigged cars',
    '',
    'Road flare ability'
  ),
  ch(0, 'boss1', 'Giant slayer', 'bosses', 1, 100, 'Kill a boss'),
  ch(0, 'boss5', 'Giant killer', 'bosses', 5, 100, 'Kill 5 bosses', '', 'Mortar strike ability'),
  ch(0, 'flawless3', 'Untouchable', 'flawless', 3, 100, 'Get through 3 nights without a scratch'),
  ch(0, 'rescue5', 'Good Samaritan', 'rescues', 5, 100, 'Rescue 5 survivors'),
  ch(0, 'obj10', 'Odd jobs', 'objs', 10, 100, 'Finish 10 of the jobs Channel 9 offers at dawn', '', 'Trauma Training'),
  ch(
    1,
    'siegeAll',
    'Full house',
    'siegeAll',
    1,
    200,
    'Hold the house through a siege with every survivor alive',
    'Bar yourself in with them when Channel 9 calls it in.'
  ),
  ch(
    1,
    'hchain100',
    'Riptide',
    'hordeBest',
    100,
    200,
    'Get 100 kills in a row against a horde',
    'Never more than 2.4 s between two.'
  ),
  ch(
    1,
    'rideAll',
    'Nobody left behind',
    'rideAll',
    1,
    250,
    'Bring every survivor on the ride out through alive',
    'Keep the door gun on the dead around them until you have flown past.'
  ),
  ch(
    1,
    'evacAll',
    'No one left',
    'evacAll',
    1,
    300,
    'Make the evac with at least two of your people and none lost on the way',
    'Everyone who joins you on the road has to board with you.'
  ),
  ch(
    1,
    'inf5',
    'Carrier',
    'bestInf',
    5,
    300,
    'Make the evac on Infection 5',
    'Each evac opens the next Infection level.'
  ),
];
const UNLOCK_KIND = {
  'Laser Sight': ['perk', 'Laser Sight'],
  Compensator: ['perk', 'Compensator'],
  'Drum Magazines': ['perk', 'Drum Magazines'],
  'Steel-Core Ammo': ['perk', 'Steel-Core Ammo'],
  'Trauma Training': ['perk', 'Trauma Training'],
  // (they were starting loadouts; an E ability each now, to pick in your kit: abilities.js ABILITIES)
  'Road flare ability': ['ability', 'Road flare'],
  'Frag grenade ability': ['ability', 'Frag grenade'],
  'Claymore ability': ['ability', 'Claymore'],
  'Mortar strike ability': ['ability', 'Mortar strike'],
};
// what it opens, in a few words: a perk, an ability, or a pick that can now turn up as you level up
const opened = c => [
  ...unlocks(c).map(u => 'new ' + UNLOCK_KIND[u][0] + ': ' + UNLOCK_KIND[u][1]),
  ...gearLockedBy(c.id).map(n => n + ' can now turn up in your cards'),
];
const unlocks = c => [].concat(c.unlock || []).filter(u => UNLOCK_KIND[u]);
export let gearLockedBy = () => []; // the level-up gear a challenge teaches (set up in upgrades.js, which knows the picks)
export function setGearLocks(fn) {
  gearLockedBy = fn;
}
function rewardChips(c) {
  const h = [
    ...unlocks(c).map(u => `${UNLOCK_KIND[u][1]} (${UNLOCK_KIND[u][0]})`),
    ...gearLockedBy(c.id).map(n => `${n} (card)`),
  ];
  return h.length ? `Opens ${h.join(' and ')}` : `Pays ${c.scrap} scrap`;
}
let chalGrp = '';
function renderChalScreen() {
  checkChal(true);
  const done = CHAL.filter(c => chalDone(c.id)).length,
    open = CHAL.filter(c => !chalDone(c.id)).sort((a, b) => chalValue(b) / b.goal - chalValue(a) / a.goal);
  $('chalSum').innerHTML =
    `<b>${done}</b> of <b>${CHAL.length}</b> done.` +
    (open.length
      ? ` Closest: <b>${open[0].name}</b>, ${Math.floor(Math.min(1, chalValue(open[0]) / open[0].goal) * 100)}%.`
      : ' Every one of them.');
  const groups = GRP;
  // a kind at a time, picked from the list on the left
  if (!groups.includes(chalGrp)) chalGrp = open.length ? open[0].grp : groups[0];
  $('chalTabs').innerHTML = groups
    .map(g => {
      const G = CHAL.filter(c => c.grp === g);
      return `<button type="button" class="tm${g === chalGrp ? ' on' : ''}" role="tab" aria-selected="${g === chalGrp}" data-g="${g}"><b>${g}</b><small>${G.filter(c => chalDone(c.id)).length} of ${G.length}</small></button>`;
    })
    .join('');
  for (const b of $('chalTabs').children)
    b.onclick = () => {
      chalGrp = b.dataset.g;
      for (const o of $('chalTabs').children) {
        o.classList.toggle('on', o === b);
        o.setAttribute('aria-selected', o === b);
      }
      for (const o of $('chalList').children) o.hidden = o.dataset.g !== chalGrp;
    };
  $('chalList').innerHTML = groups
    .map(
      g =>
        `<div class="chal-grid" role="tabpanel" aria-label="${g}" data-g="${g}"${g === chalGrp ? '' : ' hidden'}>` +
        CHAL.filter(c => c.grp === g)
          .map(c => {
            const done = chalDone(c.id),
              v = done ? c.goal : Math.min(c.goal, chalValue(c));
            return `<div class="ch${done ? ' done' : ''}"><span class="nm">${c.name}</span><span class="num">${done ? 'Done' : `${fmt(v)} of ${fmt(c.goal)}`}</span><span class="how">${c.desc}.${c.hint ? ' ' + c.hint : ''}</span><span class="bar"><i style="width:${(v / c.goal) * 100}%"></i></span><span class="rw">${rewardChips(c)}</span></div>`;
          })
          .join('') +
        '</div>'
    )
    .join('');
}
export function openChal(from) {
  chalFrom = from;
  ['menu', 'over'].forEach(id => ($(id).hidden = true));
  renderChalScreen();
  $('chal').hidden = false;
  $('chalBack').focus({ preventScroll: true });
}
export let chalFrom = 'menu',
  chalAtStart = {};
export function snapChal() {
  chalAtStart = {};
  for (const c of CHAL) chalAtStart[c.id] = chalValue(c);
}
export function chalRunSummary() {
  const moved = CHAL.filter(c => !(chalAtStart[c.id] >= c.goal) && chalValue(c) > (chalAtStart[c.id] || 0))
    .sort((a, b) => chalDone(b.id) - chalDone(a.id) || chalValue(b) / b.goal - chalValue(a) / a.goal)
    .slice(0, 4);
  if (!moved.length) return '';
  return (
    '<h3 class="sec">Challenges you moved on</h3>' +
    moved
      .map(c =>
        chalDone(c.id)
          ? `<div class="ok">✓ <b>${c.name}</b> complete: +${c.scrap} scrap${opened(c)
              .map(o => ', ' + o)
              .join('')}</div>`
          : `<div><b>${c.name}</b>, ${Math.min(c.goal, chalValue(c)).toLocaleString()} of ${c.goal.toLocaleString()} (+${(chalValue(c) - (chalAtStart[c.id] || 0)).toLocaleString()} this run)</div>`
      )
      .join('')
  );
}
export function stat(k) {
  GS.meta.stats = GS.meta.stats || {};
  return GS.meta.stats[k] || 0;
}
export function bump(k, v = 1) {
  if (GS.RUN && (GS.RUN.practice || GS.RUN.attract)) return;
  GS.meta.stats = GS.meta.stats || {};
  GS.meta.stats[k] = (GS.meta.stats[k] || 0) + v;
}
export function statMax(k, v) {
  if (GS.RUN && (GS.RUN.practice || GS.RUN.attract)) return;
  GS.meta.stats = GS.meta.stats || {};
  GS.meta.stats[k] = Math.max(GS.meta.stats[k] || 0, v);
}
function chalValue(c) {
  return stat(c.stat);
}
export let chalDone;
export function checkChal(quiet) {
  if (GS.RUN && (GS.RUN.practice || (GS.RUN.attract && !quiet))) return; // (nothing said over the title)
  GS.meta.chal = GS.meta.chal || {};
  let any = false;
  for (const c of CHAL)
    if (!GS.meta.chal[c.id] && chalValue(c) >= c.goal) {
      GS.meta.chal[c.id] = true;
      GS.meta.seeds += c.scrap;
      any = true;
      if (!quiet) {
        showStreak('Challenge complete', [c.name, `+${c.scrap} scrap`, ...opened(c)].join(' · '));
        sfx.elite();
      }
    }
  if (any) saveMeta();
}
// a place on the road is open for Horde Mode once the campaign has taken you there (anyone who has made the evac
// has seen them all). Older profiles count by the three districts they reached
export function stopOpen(i) {
  if (i <= 0 || stat('evacs') >= 1) return true;
  const old = stat('reached') || 0;
  return Math.max(stat('reachedStop') || 0, old >= 2 ? 6 : old >= 1 ? 2 : 0) >= i;
}

/* ---------- per-night state ---------- */

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  delete GS.meta.outfit; // (outfits and starting loadouts are gone)
  delete GS.meta.loadout;
  chalDone = id => !!(GS.meta.chal && GS.meta.chal[id]);
}

// what a locked thing asks of you: the challenge's name and what it takes
export function lockLine(id) {
  const c = CHAL.find(c => c.id === id);
  return c ? `Locked · earn it with ${c.name} (${c.desc.charAt(0).toLowerCase() + c.desc.slice(1)})` : '';
}
