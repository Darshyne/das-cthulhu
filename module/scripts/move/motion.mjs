// Smooth token movement (ported from DAS · Combat UI, same author, MIT): one speed profile for the whole path.
//
// Foundry V14 animates a movement leg by leg, each at constant speed (one chained animation per waypoint). A curve
// applied to each leg would make the token brake at every square; so one curve is computed for the whole path,
// and each leg gets its duration and its piece of the curve.
//
// "Soft trapezoid" profile: the speed rises from 0 to the normal speed over `ramp` ms (half cosine), holds, then
// falls the same way. Cruising speed is unchanged; the whole path only lasts `(rise + fall) / 2` ms longer.
import { MODULE_ID, setting } from "../constants.mjs";

/** Distance covered (in ms of normal speed) at time `t` of a rise lasting `a`. */
function rampDistance(t, a) {
  if ( a <= 0 ) return 0;
  return (t / 2) - ((a / (2 * Math.PI)) * Math.sin(Math.PI * t / a));
}

/**
 * @param {number} linear   Duration of the path at constant speed (ms).
 * @param {number} ramp     Wanted duration of the rise and of the fall (ms).
 * @param {{accel?: boolean, decel?: boolean}} [options]  No rise: the token is already moving; no fall: another leg follows.
 * @returns {{duration: number, at: (t: number) => number, inverse: (u: number) => number}}
 */
export function profile(linear, ramp, { accel = true, decel = true } = {}) {
  let a1 = accel ? Math.max(ramp, 0) : 0;
  let a2 = decel ? Math.max(ramp, 0) : 0;
  // A path too short to reach the normal speed: both ramps shrink together.
  if ( (a1 + a2) / 2 > linear ) {
    const k = (a1 + a2) > 0 ? (2 * linear) / (a1 + a2) : 0;
    a1 *= k;
    a2 *= k;
  }
  const duration = linear + ((a1 + a2) / 2);
  const at = t => {
    if ( t <= 0 ) return 0;
    if ( t >= duration ) return linear;
    if ( t < a1 ) return rampDistance(t, a1);
    if ( t <= duration - a2 ) return (a1 / 2) + (t - a1);
    return linear - rampDistance(duration - t, a2);
  };
  const inverse = u => {
    if ( u <= 0 ) return 0;
    if ( u >= linear ) return duration;
    let lo = 0;
    let hi = duration;
    for ( let n = 0; n < 40; n++ ) {
      const mid = (lo + hi) / 2;
      if ( at(mid) < u ) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return { duration, at, inverse };
}

/**
 * Cut a profile over the legs of a path.
 * @param {number[]} lengths  Duration of each leg at constant speed (ms).
 * @returns {{duration: number, easing: (pt: number) => number}[]}
 */
export function segmentPlan(lengths, ramp, options) {
  const linear = lengths.reduce((sum, length) => sum + length, 0);
  const p = profile(linear, ramp, options);
  const plan = [];
  let u0 = 0;
  let t0 = 0;
  for ( const length of lengths ) {
    const u1 = u0 + length;
    const t1 = p.inverse(u1);
    const span = t1 - t0;
    const start = t0;
    const from = u0;
    plan.push({
      duration: span,
      easing: (length > 0) && (span > 0)
        ? pt => Math.min(Math.max((p.at(start + (pt * span)) - from) / length, 0), 1)
        : pt => pt
    });
    u0 = u1;
    t0 = t1;
  }
  return plan;
}

/** Duration of the rise and of the braking (ms). */
const RAMP = 260;
/** One plan per movement: the key is the operation's `document.movement` object (frozen, one per update). */
const plans = new WeakMap();

/** Duration of a leg at constant speed, as the core computes it. */
function linearDuration(from, to, speed) {
  const size = canvas.dimensions.size;
  const dz = ((from.elevation ?? 0) - (to.elevation ?? 0)) * canvas.dimensions.distancePixels;
  const dist = Math.hypot(from.x - to.x, from.y - to.y, dz) / size;
  const resize = Math.hypot((from.width ?? 0) - (to.width ?? 0), (from.height ?? 0) - (to.height ?? 0), (from.depth ?? 0) - (to.depth ?? 0)) * 0.5;
  return Math.max(dist, resize) / speed * 1000;
}

/**
 * The legs as the core animates them: every waypoint passed, except the implicit intermediate ones. The stops
 * added for regions listening to animate-in / animate-out are not reproduced: no smoothing then.
 */
function buildPlan(document, movement, original) {
  const object = document.object;
  if ( !object ) return null;
  const animated = document.parent?.regions?.some(region => !region.hidden && region.behaviors.some(behavior => !behavior.disabled
    && (behavior.hasEvent(CONST.REGION_EVENTS.TOKEN_ANIMATE_IN) || behavior.hasEvent(CONST.REGION_EVENTS.TOKEN_ANIMATE_OUT))));
  if ( animated ) return null;
  const forced = movement.updateOptions?.animation?.movementSpeed;
  const lengths = [];
  let from = movement.origin;
  for ( const waypoint of movement.passed.waypoints ) {
    if ( waypoint.intermediate && !waypoint.explicit ) continue;
    const base = original[waypoint.action]?.(document) ?? {};
    if ( base.duration !== undefined ) return null;   // an action without animation (teleport…)
    let speed = (forced ?? base.movementSpeed ?? CONFIG.Token.movement.defaultSpeed) * (base.speedMultiplier ?? 1);
    if ( waypoint.terrain instanceof foundry.data.TerrainData ) speed /= Math.min(waypoint.terrain.difficulty, 10);
    if ( !(speed > 0) || !Number.isFinite(speed) ) return null;
    lengths.push(linearDuration(from, waypoint, speed));
    from = waypoint;
  }
  if ( !lengths.length ) return null;
  // Continuing a movement still under way: no new standing start. More legs to come: no braking.
  const accel = !object.animationContexts?.has(object.movementAnimationName);
  const decel = movement.state !== "pending";
  return { steps: segmentPlan(lengths, RAMP, { accel, decel }), next: 0 };
}

/**
 * At `init` (the core freezes these objects before `setup`): wrap the default animation options of each movement
 * action. The core asks for them once per leg, in path order: the leg's duration and curve are added. Options
 * given explicitly by the caller keep the last word.
 */
export function installMotion() {
  const original = {};
  for ( const [action, config] of Object.entries(globalThis.CONFIG?.Token?.movement?.actions ?? {}) ) {
    const { speedMultiplier = 1 } = config;
    const base = config.getAnimationOptions ?? (() => ({ speedMultiplier }));
    if ( typeof base !== "function" ) continue;
    original[action] = base;
    config.getAnimationOptions = function(document, ...rest) {
      const options = base.call(this, document, ...rest);
      try {
        if ( !setting("smoothMovement") || (options?.duration !== undefined) || !canvas.ready ) return options;
        const movement = document?.movement;
        if ( !movement?.passed?.waypoints?.length || (movement.state === "planned") ) return options;
        let plan = plans.get(movement);
        if ( plan === undefined ) {
          plan = buildPlan(document, movement, original);
          plans.set(movement, plan);
        }
        const step = plan?.steps[plan.next++];
        if ( !step ) return options;
        return { ...options, duration: step.duration, easing: step.easing };
      }
      catch (error) {
        console.error(`${MODULE_ID} | smooth movement`, error);
        return options;
      }
    };
  }
}
