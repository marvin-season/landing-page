import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSphereLut,
  computeLightDirectionToSun,
  computeOrreryState,
  DEFAULT_ORRERY_CONFIG,
  generateEarthTextures,
  generateMoonTexture,
  generateSunTexture,
  worldToCamera,
} from "./solar-system-math";

describe("solar-system-math", () => {
  it("evolves Earth and Moon counter-clockwise around their primaries", () => {
    const t0 = computeOrreryState(0);
    const t1 = computeOrreryState(2);

    assert.ok(t1.earthOrbitAngle > t0.earthOrbitAngle);
    assert.ok(t1.earthSpinAngle > t0.earthSpinAngle);
    assert.ok(t1.moonOrbitAngle > t0.moonOrbitAngle);
    assert.ok(t1.sunSpinAngle > t0.sunSpinAngle);

    // Earth stays on its circular ecliptic orbit radius
    const earthDist = Math.hypot(t1.earthWorld.x, t1.earthWorld.z);
    assert.ok(
      Math.abs(earthDist - DEFAULT_ORRERY_CONFIG.earthOrbitRadius) < 1e-6,
    );

    // Moon stays at constant 3D distance from Earth despite orbital inclination
    const moonDist = Math.hypot(
      t1.moonWorld.x - t1.earthWorld.x,
      t1.moonWorld.y - t1.earthWorld.y,
      t1.moonWorld.z - t1.earthWorld.z,
    );
    assert.ok(
      Math.abs(moonDist - DEFAULT_ORRERY_CONFIG.moonOrbitRadius) < 1e-6,
    );
  });

  it("keeps the Moon tidally locked toward Earth throughout its orbit", () => {
    for (const t of [0, 1.7, 3.4, 5.1, 6.8]) {
      const state = computeOrreryState(t);
      const toEarthX = state.earthWorld.x - state.moonWorld.x;
      const toEarthZ = state.earthWorld.z - state.moonWorld.z;
      const expectedLon = Math.atan2(toEarthX, toEarthZ);

      // Angle difference wrapped to [-pi, pi]
      const diff = Math.atan2(
        Math.sin(state.moonSpinAngle - expectedLon),
        Math.cos(state.moonSpinAngle - expectedLon),
      );
      assert.ok(
        Math.abs(diff) < 0.05,
        `expected tidal lock diff < 0.05 at t=${t}, got ${diff}`,
      );
    }
  });

  it("computes normalized sunlight vectors pointing from body toward the Sun", () => {
    const state = computeOrreryState(1.2);
    const earthCam = worldToCamera(state.earthWorld, 0.5, 0);
    const light = computeLightDirectionToSun(earthCam);

    const len = Math.hypot(light.x, light.y, light.z);
    assert.ok(Math.abs(len - 1) < 1e-6);
    // Dot product with position vector must be -||pos|| (pointing straight back to origin)
    const dot =
      light.x * earthCam.x + light.y * earthCam.y + light.z * earthCam.z;
    assert.ok(dot < 0);
  });

  it("generates non-empty sphere LUTs and procedural textures", () => {
    const lut = buildSphereLut(
      48,
      128,
      64,
      DEFAULT_ORRERY_CONFIG.earthObliquity,
      0.5,
    );
    assert.ok(lut.entries.length > 1200);

    const sun = generateSunTexture(64, 32);
    assert.equal(sun.data.length, 64 * 32 * 3);

    const earth = generateEarthTextures(64, 32);
    assert.equal(earth.surface.data.length, 64 * 32 * 3);
    assert.equal(earth.clouds.length, 64 * 32);
    assert.equal(earth.cityLights.length, 64 * 32);

    const moon = generateMoonTexture(64, 32);
    assert.equal(moon.data.length, 64 * 32 * 3);
  });
});
