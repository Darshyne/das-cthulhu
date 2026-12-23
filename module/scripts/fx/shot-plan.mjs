// From the shots stored on the system's ranged card to a list of dated events (a bullet leaves, a dry click), decided
// once by the client that rolled, so that every screen shows the same thing. No Foundry global here.

/**
 * How each kind of weapon plays. `gap`: ms between two shots of the card; `rate`: ms between two bullets of a burst;
 * `pitch` and `volume` shape the packs' only gunshot; `flash`: length of the muzzle flash, in tokens; `pellets` for
 * a shotgun. Projectiles and sounds: the first name Sequencer knows is used.
 */
const GUNSHOT = ["psfx.ranged-weapons.guns.single-fire.revolver"];
const BULLET = ["jb2a.bullet.01.orange"];
const gun = extra => ({ gun: true, projectile: BULLET, sound: GUNSHOT, rate: 110, ...extra });
export const RECIPES = {
  handgun: gun({ gap: 480, pitch: 1, volume: 0.7, flash: 1.5 }),
  rifle: gun({ gap: 950, pitch: 0.8, volume: 0.85, flash: 2 }),
  shotgun: gun({ gap: 800, pitch: 0.66, volume: 0.95, flash: 2.3, pellets: 5 }),
  smg: gun({ gap: 420, rate: 85, pitch: 1.12, volume: 0.55, flash: 1.4 }),
  machinegun: gun({ gap: 420, rate: 120, pitch: 0.88, volume: 0.65, flash: 1.8 }),
  bow: { gap: 1400, pitch: 1, volume: 0.7, projectile: ["jb2a.arrow.physical.white.01"],
    sound: ["psfx.ranged-weapons.longbow.v1.30ft"] },
  knife: { gap: 900, pitch: 1.1, volume: 0.5, projectile: ["jb2a.dagger.throw.01.white"],
    sound: ["psfx.weapon-attacks.spear.v1"] },
  spear: { gap: 900, pitch: 0.9, volume: 0.6, projectile: ["jb2a.spear.throw.01"],
    sound: ["psfx.weapon-attacks.spear.v1"] },
  rock: { gap: 900, pitch: 0.9, volume: 0.5, projectile: ["jb2a.slingshot"], sound: ["psfx.weapon-attacks.spear.v1"] }
};
/**
 * How the packs' projectiles are toned down: they come as wide glowing beams, or with a long wind-up and bright sparks.
 * `skip`: ms cut at the start of the animation, whose end is then cut too, on arrival; `thin`: part of its height kept; `rate`: speed.
 * `reach`: ms when it arrives, in the files Sequencer picks for less than 2, 5, 9, 15 squares, and beyond.
 */
export const TONED = {
  "jb2a.bullet.01.orange": { reach: [130, 233, 433, 600, 733], thin: 0.32, rate: 1.7, opacity: 0.6, saturate: -0.55 },
  "jb2a.arrow.physical.white.01": { reach: [450, 600, 600, 800, 1100], skip: 300, thin: 0.6, opacity: 0.9, saturate: -0.4 },
  "jb2a.dagger.throw.01.white": { reach: [833, 833, 933, 1100, 1233], skip: 500, thin: 0.6, opacity: 0.9, saturate: -0.6 },
  "jb2a.spear.throw.01": { reach: [900, 900, 1033, 1100, 1300], skip: 620, thin: 0.7, opacity: 0.9, saturate: -0.6 },
  "jb2a.slingshot": { reach: [1833, 1900, 2000, 2300, 2433], skip: 1700, thin: 0.6, opacity: 0.9, saturate: -0.6 }
};
const RANGES = [2, 5, 9, 15];

/** Ms between the departure of a projectile and its impact. @param {number} squares  Distance */
export function flightTime(projectile, squares) {
  const { reach, skip = 0, rate = 1 } = TONED[projectile] ?? {};
  if ( !reach ) return 300;
  const range = RANGES.findIndex(limit => squares < limit);
  return Math.round((reach.at(range) - skip) / rate);
}
export const FLASH = ["jb2a.muzzle_flash.single.01.yellow"];
export const IMPACT = ["jb2a.liquid.splash_side02.red"];
export const CLICK = ["psfx.ranged-weapons.guns.prepare.revolver"];

/**
 * The result of a stored dice pool of the system (CoC7DicePool.toObject): the class itself is not reachable from here.
 * @returns {{rolled: boolean, total?: number, success?: boolean, malfunction?: boolean}}
 */
export function readPool(pool) {
  const roll = pool?.rolledDice?.findLast(r => r.rolled);
  if ( !roll ) return { rolled: false };
  const extra = Number(pool.currentPoolModifier) || 0;
  const tens = [roll.baseDie, ...((extra < 0) ? roll.penaltyDice : roll.bonusDice ?? []).slice(0, Math.abs(extra))];
  const values = tens.map(ten => (((ten % 10) * 10) + (roll.unitDie % 10)) || 100);
  const raw = (extra < 0) ? Math.max(...values) : Math.min(...values);
  const total = Math.max(1, Math.min(100, raw + (pool.flatDiceModifier || 0) - (pool.luckSpent || 0)));
  const skill = (Number(pool.threshold) || 0) + (pool.flatThresholdModifier || 0);
  // Difficulty: 1 regular, 2 hard, 3 extreme, 4 critical only. A fumble never succeeds, a 1 always does.
  const needed = { 1: skill, 2: Math.floor(skill / 2), 3: Math.floor(skill / 5) }[pool.difficulty] ?? 1;
  const success = (typeof pool.setSuccess === "boolean") ? pool.setSuccess
    : (total === 1) || (total <= Math.min(needed, (needed < 50) ? 95 : 99));
  const malfunction = Number.isFinite(pool.malfunctionThreshold) && (total >= pool.malfunctionThreshold);
  return { rolled: true, total, success, malfunction };
}

const between = (a, b, part) => ({ x: a.x + ((b.x - a.x) * part), y: a.y + ((b.y - a.y) * part) });

/** Where a bullet ends: on the body when it hits; past the target and beside it when it misses. */
function landing(from, target, hit, random) {
  if ( hit ) {
    const spread = target.size * 0.18;
    return { x: target.x + ((random() - 0.5) * 2 * spread), y: target.y + ((random() - 0.5) * 2 * spread) };
  }
  const length = Math.hypot(target.x - from.x, target.y - from.y) || 1;
  const along = { x: (target.x - from.x) / length, y: (target.y - from.y) / length };
  const side = ((random() < 0.5) ? -1 : 1) * target.size * (0.75 + (random() * 0.35));
  const past = target.size * (0.3 + (random() * 0.9));
  return { x: target.x + (along.x * past) - (along.y * side), y: target.y + (along.y * past) + (along.x * side) };
}

/**
 * @param {object} options
 * @param {string} options.kind             A kind of weapon (RECIPES)
 * @param {object[]} options.shots          The card's shots
 * @param {boolean} options.automatic       Burst or full auto: about half the bullets of a success hit, as in the rules
 * @param {object|null} options.from        The shooter `{x, y, size}`, or null when no token is on the scene
 * @param {Function} options.targetOf       Target uuid → `{x, y, size}`, or null
 * @param {Function} [options.random]
 * @returns {Array<{t: number, shot: number, click?: boolean, hit?: boolean, to?: object[]|null, aim?: object, size?: number}>}
 *   `to`: where each projectile ends (null: only heard); `aim`: where the impact shows; `size`: the target's.
 */
export function planShots({ kind, shots, automatic, from, targetOf, random = Math.random }) {
  const recipe = RECIPES[kind];
  const events = [];
  let t = 0, last = null;
  for ( const [index, shot] of shots.entries() ) {
    const result = readPool(shot.dicePool);
    if ( !result.rolled ) break;   // after a malfunction the system leaves the following shots unrolled
    const bullets = Number(shot.bulletsShot) || 0;
    if ( result.malfunction || !bullets ) {
      if ( recipe.gun ) events.push({ t: Math.round(t), shot: index, click: true });
      t += recipe.gap;
      continue;
    }
    const target = from ? targetOf(shot.targetUuid) : null;
    // Full auto: the bullets lost while the gun swings from one target to the next.
    const transit = Number(shot.transitBullets) || 0;
    for ( let i = 0; i < transit; i++ ) {
      const aim = (target && last) ? landing(from, { ...between(last, target, (i + 1) / (transit + 1)), size: target.size }, true, random) : null;
      events.push({ t: Math.round(t), shot: index, hit: false, to: aim && [aim], aim, size: target?.size });
      t += recipe.rate;
    }
    const hits = !result.success ? 0 : automatic ? Math.max(1, Math.floor(bullets / 2)) : bullets;
    for ( let i = 0; i < bullets; i++ ) {
      // Spread the hits over the burst: 5 bullets, 2 hits → the 3rd and the 5th.
      const hit = Math.floor(((i + 1) * hits) / bullets) > Math.floor((i * hits) / bullets);
      const aim = target && landing(from, target, hit, random);
      // Pellets leave together, spread around one line of fire.
      const cone = (target?.size ?? 0) * 0.7;
      const to = !aim ? null : !recipe.pellets ? [aim] : Array.from({ length: recipe.pellets }, () => (
        { x: aim.x + ((random() - 0.5) * cone), y: aim.y + ((random() - 0.5) * cone) }));
      events.push({ t: Math.round(t), shot: index, hit, to, aim, size: target?.size });
      t += (recipe.rate ?? 0) * ((bullets > 1) ? 0.92 + (random() * 0.16) : 0);
    }
    t += recipe.gap * (0.9 + (random() * 0.2));
    last = target ?? last;
  }
  return events;
}
