import { expect, test, type Page } from "@playwright/test";
import { approachOutpost, boot, SHOTS, startGame, waitTicks } from "./helpers";

type Texts = { hud: { exposed: { isVisible: boolean; text: string } } };
const exposed = (page: Page) =>
  page.evaluate(() => {
    const e = (window.__game!.world as unknown as Texts).hud.exposed;
    return e.isVisible ? e.text : "";
  });

test("visibility: at night a pilot misses a dark player and spots a lit one", async ({ page }) => {
  const errors = await boot(page);
  await startGame(page);
  await page.evaluate(() => {
    const w = window.__game!.world;
    w.warPaused = true;
    w.setTime("night");
  });
  await approachOutpost(page);

  // Leave one pilot, facing the player across 85 m of open ground: inside its daylight sight
  // (120 m), outside its night sight (60 m).
  const found = await page.evaluate(() => {
    const w = window.__game!.world;
    const keep = w.enemies[0]!;
    for (const m of [...w.enemies]) if (m !== keep) m.health.alive = false;
    for (let i = 0; i < 72; i++) {
      const a = (i * Math.PI) / 36;
      const r = 200 + 40 * Math.floor(i / 24);
      const x = w.missionOutpost.x + Math.sin(a) * r;
      const z = w.missionOutpost.z + Math.cos(a) * r;
      const px = x + 85;
      const eye = w.heightAt(x, z) + 3;
      const chest = w.heightAt(px, z) + 2.3;
      let open = true;
      for (let k = 0; k <= 1; k += 0.05) if (w.heightAt(x + 85 * k, z) > eye + (chest - eye) * k - 1) open = false;
      if (!open) continue;
      keep.teleport({ x, y: w.heightAt(x, z) + 0.5, z }, Math.PI / 2);
      keep.brain!.hold = true;
      w.player.teleport({ x: px, y: w.heightAt(px, z) + 0.5, z }, 0);
      w.intentOverride = { aimYaw: -Math.PI / 2, aimPitch: 0, moveX: 0, moveZ: 0 };
      return true;
    }
    return false;
  });
  expect(found).toBe(true);
  // Hold both where they are, so only the light changes.
  await page.evaluate(() => {
    const w = window.__game!.world;
    const keep = w.enemies[0]!;
    const at = keep.feet.clone();
    const me = w.player.feet.clone();
    const g = window as unknown as { pin: number };
    g.pin = window.setInterval(() => {
      if (keep.brain!.state.mode !== "patrol") return;
      keep.teleport({ x: at.x, y: at.y, z: at.z }, Math.PI / 2);
      w.player.teleport({ x: me.x, y: me.y, z: me.z }, -Math.PI / 2);
    }, 100);
  });
  const mode = () => page.evaluate(() => window.__game!.world.enemies[0]!.brain!.state.mode);
  await waitTicks(page, 180);
  expect(await mode()).toBe("patrol");
  expect(await exposed(page)).toBe("");

  await page.evaluate(() => (window.__game!.world.headlightsOn = true));
  await waitTicks(page, 20);
  expect(await exposed(page)).toBe("EXPOSED: LIGHTS");
  await page.screenshot({ path: `${SHOTS}/55-visibility-exposed.png` });
  await page.waitForFunction(() => window.__game!.world.enemies[0]!.brain!.state.mode !== "patrol", undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("visibility: a storm hides mechs beyond the shorter radar", async ({ page }) => {
  const errors = await boot(page);
  await startGame(page);
  await page.evaluate(() => (window.__game!.world.warPaused = true));
  await approachOutpost(page);
  // Each check compares the radar with where the mechs are at that moment.
  const radar = () =>
    page.evaluate(() => {
      const w = window.__game!.world;
      const p = w.player.feet;
      const markers = (w.hud as unknown as { markers: Map<unknown, { isVisible: boolean }> }).markers;
      const marked = (m: (typeof w.others)[number]) => markers.get(m.visual.markerNode)!.isVisible;
      const kinds = ["enemy", "neutral", "allied"];
      const blips = (w as unknown as { radarBlips(): { x: number; z: number; kind: string }[] }).radarBlips();
      return {
        far: w.others.filter((m) => Math.hypot(m.feet.x - p.x, m.feet.z - p.z) > 150).length,
        shown: blips.filter((b) => kinds.includes(b.kind) && Math.hypot(b.x, b.z) > 150).length,
        markedFar: w.others.filter((m) => marked(m) && Math.hypot(m.feet.x - p.x, m.feet.z - p.z) > 150).length,
        bases: blips.filter((b) => b.kind === "base").length,
      };
    });
  await page.evaluate(() => {
    const w = window.__game!.world;
    const post = w.missionOutpost;
    const x = post.x - 100;
    const z = post.z - 230;
    w.player.teleport({ x, y: w.heightAt(x, z) + 2, z }, 0);
  });
  await waitTicks(page, 20);
  const clear = await radar();
  expect(clear.far).toBeGreaterThan(0);
  expect(clear.shown).toBe(clear.far);
  expect(clear.markedFar).toBe(clear.far);

  await page.evaluate(() => window.__game!.world.setWeather("rain"));
  await waitTicks(page, 400);
  const storm = await radar();
  expect(storm.far).toBeGreaterThan(0);
  expect(storm.shown).toBe(0);
  expect(storm.markedFar).toBe(0);
  expect(storm.bases).toBe(1);
  await page.screenshot({ path: `${SHOTS}/56-visibility-storm-radar.png` });
  await page.evaluate(() => (window.__game!.world.cameraRig.mode = "cockpit"));
  await waitTicks(page, 20);
  await page.screenshot({ path: `${SHOTS}/57-visibility-storm-cockpit.png` });
  expect(errors).toEqual([]);
});
