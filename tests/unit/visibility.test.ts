import { describe, expect, it } from "vitest";
import { VISIBILITY } from "../../src/data/visibility";
import { WORLD } from "../../src/data/world";
import { exposureOf, radarRange, radarShows, sightScale, type Signature } from "../../src/sim/visibility";
import { frontsAt, stormAt, weatherAt } from "../../src/sim/weather";

const quiet: Signature = { lamps: false, sinceFired: Infinity, thrusting: false, heatFrac: 0 };
const loud: Signature = { lamps: true, sinceFired: 0, thrusting: true, heatFrac: 1 };

describe("sight", () => {
  it("is unchanged at a clear noon against a quiet target", () => {
    expect(exposureOf(quiet, 0)).toEqual({ total: 0, source: null });
    expect(sightScale(0, 0, 0)).toBe(1);
  });

  it("is shorter at night, in storms, and shortest in both, down to the floor", () => {
    expect(sightScale(1, 0, 0)).toBeCloseTo(VISIBILITY.night);
    expect(sightScale(0, 1, 0)).toBeCloseTo(VISIBILITY.storm);
    expect(sightScale(0.5, 0, 0)).toBeGreaterThan(sightScale(1, 0, 0));
    expect(sightScale(1, 1, 0)).toBe(VISIBILITY.min);
  });

  it("is longer for a target that stands out, up to the cap", () => {
    for (const over of [{ lamps: true }, { sinceFired: 0 }, { thrusting: true }, { heatFrac: 1 }]) {
      const e = exposureOf({ ...quiet, ...over }, 1).total;
      expect(sightScale(1, 0, e)).toBeGreaterThan(sightScale(1, 0, 0));
    }
    expect(sightScale(1, 0, exposureOf({ ...quiet, lamps: true }, 1).total)).toBeCloseTo(1);
    expect(sightScale(0, 0, exposureOf(loud, 0).total)).toBe(VISIBILITY.max);
  });

  it("lamps show only in the dark, a shot fades, and heat counts only when high", () => {
    expect(exposureOf({ ...quiet, lamps: true }, 0).total).toBe(0);
    const shot = (sinceFired: number) => exposureOf({ ...quiet, sinceFired }, 0).total;
    expect(shot(1)).toBeLessThan(shot(0));
    expect(shot(VISIBILITY.firingFade)).toBe(0);
    expect(exposureOf({ ...quiet, heatFrac: VISIBILITY.heatFrom }, 0).total).toBe(0);
  });

  it("names what gives a mech away most", () => {
    expect(exposureOf(loud, 1).source).toBe("lamps");
    expect(exposureOf(loud, 0).source).toBe("firing");
    expect(exposureOf({ ...quiet, heatFrac: 0.9 }, 1).source).toBe("heat");
  });
});

describe("radar", () => {
  it("shortens in a storm and hides mechs beyond it only then", () => {
    expect(radarRange(0)).toBe(VISIBILITY.radar.clear);
    expect(radarRange(1)).toBe(VISIBILITY.radar.storm);
    expect(radarShows(400, 0)).toBe(true);
    expect(radarShows(200, 1)).toBe(false);
    expect(radarShows(100, 1)).toBe(true);
  });
});

it("stormAt agrees with the weather at a place", () => {
  for (let s = 0; s < 20_000; s += 500) {
    const fronts = frontsAt(WORLD.seed, s);
    expect(stormAt(fronts, 300, -500)).toBe(weatherAt(WORLD, fronts, 300, -500).storm);
  }
});
