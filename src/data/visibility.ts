/**
 * How well mechs are seen (`src/sim/visibility.ts`). Sight is a multiplier on an AI pilot's
 * detection and chase ranges: 1 is a clear noon against a target doing nothing to stand out.
 */
export const VISIBILITY = {
  /** Sight in the dark of night and in a full storm. The two multiply. */
  night: 0.5,
  storm: 0.5,
  /** Sight never falls below the first of these or rises above the second. */
  min: 0.35,
  max: 1.25,
  /** What each thing that gives a mech away adds to sight, before the storm dulls it. */
  exposure: {
    /** Lamps, at full dark; they add nothing in daylight. */
    lamps: 0.5,
    /** Just after a shot, fading over `firingFade` seconds. */
    firing: 0.4,
    /** Jump jets or a dash. */
    thrust: 0.3,
    /** At full heat, growing from nothing at `heatFrom`. */
    heat: 0.3,
  },
  firingFade: 2.5,
  /** Heat fraction above which a mech starts to glow. */
  heatFrom: 0.5,
  /** The HUD says the player is exposed above this much exposure. */
  hudAbove: 0.1,
  /** The player's radar range in metres, in clear weather and in a full storm. */
  radar: { clear: 260, storm: 130 },
  /** In a storm stronger than this, mechs beyond radar range are not shown at all. */
  radarHidesAbove: 0.2,
};
