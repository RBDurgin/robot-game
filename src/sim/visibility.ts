import { VISIBILITY } from "../data/visibility";
import { clamp, lerp } from "./math";

/** What can give a mech away. */
export type ExposureSource = keyof typeof VISIBILITY.exposure;

/** The state of a mech that decides how much it stands out. */
export interface Signature {
  /** Lamps or headlights on. */
  lamps: boolean;
  /** Seconds since it last fired. */
  sinceFired: number;
  /** Jump jets or a dash burning. */
  thrusting: boolean;
  /** Heat as a fraction of capacity. */
  heatFrac: number;
}

export interface Exposure {
  /** How much the mech stands out: 0 for nothing, added to sight. */
  total: number;
  /** What gives it away most, or null if nothing does. */
  source: ExposureSource | null;
}

/** How much a mech stands out. `darkness` is 0 by day and 1 at night: lamps only show in the dark. */
export function exposureOf(s: Signature, darkness: number): Exposure {
  const w = VISIBILITY.exposure;
  const parts: Record<ExposureSource, number> = {
    lamps: s.lamps ? w.lamps * darkness : 0,
    firing: w.firing * clamp(1 - s.sinceFired / VISIBILITY.firingFade, 0, 1),
    thrust: s.thrusting ? w.thrust : 0,
    heat: w.heat * clamp((s.heatFrac - VISIBILITY.heatFrom) / (1 - VISIBILITY.heatFrom), 0, 1),
  };
  let total = 0;
  let source: ExposureSource | null = null;
  for (const id of Object.keys(parts) as ExposureSource[]) {
    total += parts[id];
    if (parts[id] > (source ? parts[source] : 0)) source = id;
  }
  return { total, source };
}

/**
 * How far a pilot can see a target, as a multiplier on its sight ranges. A target that stands
 * out makes up for the dark, but a storm between the two dulls everything.
 */
export function sightScale(darkness: number, storm: number, exposure: number): number {
  const seen = (lerp(1, VISIBILITY.night, darkness) + exposure) * lerp(1, VISIBILITY.storm, storm);
  return clamp(seen, VISIBILITY.min, VISIBILITY.max);
}

/** The player's radar range in metres. */
export const radarRange = (storm: number): number => lerp(VISIBILITY.radar.clear, VISIBILITY.radar.storm, storm);

/** Whether the radar shows a mech at this distance. In clear weather far ones sit on its rim. */
export const radarShows = (distance: number, storm: number): boolean => storm <= VISIBILITY.radarHidesAbove || distance <= radarRange(storm);
