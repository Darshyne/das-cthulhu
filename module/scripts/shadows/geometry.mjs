// Shadow geometry, pure computation (ported from DAS · Shadows & Ambience, same author, MIT).
// A token is a column from its base to its top; a point light stands at a height above the ground.
// On the ground the shadow runs from the projected base to the projected top, away from the light,
// and is drawn as a soft ellipse covering that segment.

export const CONTACT = Object.freeze({
  size: 1.25,     // shadow diameter / token width: it must stick out of an opaque round token
  aspect: 0.95,   // ellipse height / width
  offsetY: 0.1,   // shift towards the bottom of the screen, as a share of the token's height
  opacity: 0.8
});

export const CAST = Object.freeze({
  intensity: 0.6,   // opacity of a cast shadow in bright light, before fading
  maxLength: 3,     // longest shadow, in grid squares
  width: 0.8,       // shadow width / token width
  maxShadows: 2,    // lights kept per token
  flicker: 1        // strength of the wavering under a flame
});

/** Contact shadow: a soft ellipse under the token, sized on its squares (never on its image scale). */
export function contactShadowGeometry({ width, height }, options = {}) {
  const { size, aspect, offsetY, opacity } = { ...CONTACT, ...options };
  const w = Math.min(width, height) * size;
  return { width: w, height: w * aspect, offsetY: height * offsetY, alpha: Math.min(1, Math.max(0, opacity)) };
}

/** Light received, from 1 in bright light to 0 at the edge of dim light. Distances in pixels. */
export function lightIntensity(d, bright, dim) {
  const outer = Math.max(bright, dim);
  if ( !(outer > 0) || (d >= outer) ) return 0;
  if ( d <= bright ) return 1;
  return 1 - ((d - bright) / (outer - bright));
}

/** The strongest lights first, at most `max`, negligible ones dropped. */
export function pickLights(candidates, max = CAST.maxShadows) {
  return candidates.filter(c => c.intensity > 0.05).sort((a, b) => b.intensity - a.intensity).slice(0, max);
}

/**
 * Geometry of a cast shadow, in pixels.
 * @param {object} args
 * @param {{x: number, y: number, footprint: number, height: number, elevation: number}} args.token
 *   Centre (px), width on the ground (px), height and elevation above the ground (scene units).
 * @param {{x: number, y: number, height: number}} args.light   Position (px), height above the ground (units).
 * @param {{distance: number, size: number}} args.grid
 * @returns {{x: number, y: number, length: number, width: number, rotation: number, fade: number}|null}
 *   `null` when the light is on the token or below its base.
 */
export function castShadowGeometry({ token, light, grid }, options = {}) {
  const { maxLength, width } = { ...CAST, ...options };
  const dx = token.x - light.x;
  const dy = token.y - light.y;
  const dPx = Math.hypot(dx, dy);
  if ( (dPx < 1) || !(grid.distance > 0) || !(grid.size > 0) ) return null;
  const d = dPx * grid.distance / grid.size;
  const hL = light.height;
  const base = Math.max(0, token.elevation);
  if ( hL <= base ) return null;

  const cap = maxLength * grid.distance;
  const project = z => ((hL - z) > 1e-6) ? (d * hL) / (hL - z) : Infinity;
  const start = project(base);
  const end = Math.min(project(base + token.height), start + cap);
  if ( !Number.isFinite(start) || ((start - d) > cap) ) return null;

  const u = { x: dx / dPx, y: dy / dPx };
  const pxPerUnit = grid.size / grid.distance;
  const w = token.footprint * width;
  const length = Math.max(w, ((end - start) * pxPerUnit) + (token.footprint * 0.5));
  const along = ((start - d) * pxPerUnit) + (length / 2) - (token.footprint * 0.25);
  // The longer the shadow, the more diffuse; lifted off the ground, it pales too.
  const stretch = Math.min(1, Math.max(0.35, (token.footprint * 1.5) / length));
  const lifted = 1 - Math.min(0.6, base / Math.max(token.height * 4, 1e-6));
  return {
    x: token.x + (u.x * along), y: token.y + (u.y * along),
    length, width: w, rotation: Math.atan2(u.y, u.x), fade: stretch * lifted
  };
}

/**
 * Wavering of a shadow under a flame, from the `brightnessPulse` Foundry sets each frame on the light
 * (0.55 + noise). Low flame: paler, a little longer, slightly off; high flame: the reverse.
 * @returns {{alpha: number, length: number, rotation: number}}
 */
export function flicker(pulse, amount = CAST.flicker) {
  if ( !Number.isFinite(pulse) || !(amount > 0) ) return { alpha: 1, length: 1, rotation: 0 };
  const n = Math.min(1, Math.max(0, (pulse - 0.55) / 0.45));
  const dev = (n - 0.5) * amount;
  return { alpha: Math.max(0, 1 + (0.6 * dev)), length: Math.max(0.5, 1 - (0.2 * dev)), rotation: 0.08 * dev };
}
