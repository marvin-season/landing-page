import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  advanceJellyPull,
  createJellyMesh,
  DEFAULT_JELLY_OPTIONS,
  warpJellyMesh,
} from "./jelly-engine";
import {
  readJellySoundPreference,
  writeJellySoundPreference,
} from "./jelly-sound";

describe("jelly-engine", () => {
  it("builds a uniform identity mesh with valid triangle indices", () => {
    const mesh = createJellyMesh(400, 300);
    const vertexCount = (mesh.cols + 1) * (mesh.rows + 1);

    assert.equal(mesh.points.length, vertexCount * 4);
    assert.equal(mesh.indices.length, mesh.cols * mesh.rows * 6);
    assert.ok(vertexCount <= 65535);

    for (let i = 0; i < mesh.points.length; i += 4) {
      assert.equal(mesh.points[i], mesh.points[i + 2]);
      assert.equal(mesh.points[i + 1], mesh.points[i + 3]);
    }
    for (const index of mesh.indices) {
      assert.ok(index < vertexCount);
    }
  });

  it("warps interior vertices while pinning image borders", () => {
    const mesh = createJellyMesh(300, 300);
    warpJellyMesh(mesh, { x: 150, y: 150, dx: 60, dy: -20 }, 120);

    const stride = mesh.cols + 1;
    const centerIdx =
      Math.floor(mesh.rows / 2) * stride + Math.floor(mesh.cols / 2);
    const centerShiftX =
      mesh.points[centerIdx * 4 + 2] - mesh.points[centerIdx * 4];
    const centerShiftY =
      mesh.points[centerIdx * 4 + 3] - mesh.points[centerIdx * 4 + 1];

    // Inverse sampling moves opposite to drag direction.
    assert.ok(centerShiftX < -10);
    assert.ok(centerShiftY > 2);

    // Top-left corner stays pinned.
    assert.equal(mesh.points[0], mesh.points[2]);
    assert.equal(mesh.points[1], mesh.points[3]);

    // Bottom-right corner stays pinned.
    const last = (stride * (mesh.rows + 1) - 1) * 4;
    assert.equal(mesh.points[last], mesh.points[last + 2]);
    assert.equal(mesh.points[last + 1], mesh.points[last + 3]);
  });

  it("oscillates and decays stably with elasticity controlling damping", () => {
    const low = { x: 100, y: 100, dx: 80, dy: 0, vx: 0, vy: 0, time: 0 };
    const high = { x: 100, y: 100, dx: 80, dy: 0, vx: 0, vy: 0, time: 0 };

    // Simulate 400ms in 16ms steps.
    let lowActive = true;
    let highActive = true;
    for (let t = 16; t <= 400; t += 16) {
      lowActive = advanceJellyPull(low, t, 10);
      highActive = advanceJellyPull(high, t, 95);
    }

    assert.equal(highActive, true);
    const lowEnergy = Math.hypot(low.dx, low.vx / 20);
    const highEnergy = Math.hypot(high.dx, high.vx / 20);
    assert.ok(highEnergy > lowEnergy);

    // Large time jump (e.g. tab resume) must settle cleanly instead of diverging.
    const settled = advanceJellyPull(
      high,
      10_000,
      DEFAULT_JELLY_OPTIONS.elasticity,
    );
    assert.equal(settled, false);
    assert.ok(Math.abs(high.dx) < 0.01);
    assert.equal(typeof lowActive, "boolean");
  });

  it("handles sound preferences safely outside browser environments", () => {
    assert.equal(readJellySoundPreference(), true);
    assert.doesNotThrow(() => writeJellySoundPreference(false));
  });
});
