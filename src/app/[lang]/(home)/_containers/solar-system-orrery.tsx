"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { useEffect, useRef, useState } from "react";
import {
  buildSphereLut,
  computeLightDirectionToSun,
  computeOrreryState,
  DEFAULT_ORRERY_CONFIG,
  type EarthTextures,
  generateEarthTextures,
  generateMoonTexture,
  generateSunTexture,
  projectCameraPoint,
  type SphereLut,
  type TextureRgb,
  type Vec3,
  worldToCamera,
} from "./solar-system-math";

const BASE_PITCH = (29 * Math.PI) / 180;
const VIRTUAL_STAGE_SIZE = 360;
const SUN_RADIUS = 37;
const EARTH_RADIUS = 17.5;
const MOON_RADIUS = 7.2;
const TAU = Math.PI * 2;
const SPEED_OPTIONS = [0.5, 1, 2.5] as const;

interface ThemeTokens {
  dark: boolean;
  border: string;
  mutedForeground: string;
  primary: string;
  foreground: string;
}

interface BackgroundStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: "warm" | "cool";
}

interface SpriteBuffers {
  sunCanvas: HTMLCanvasElement;
  sunCtx: CanvasRenderingContext2D;
  sunImage: ImageData;
  sunLut: SphereLut;
  sunTex: TextureRgb;
  earthCanvas: HTMLCanvasElement;
  earthCtx: CanvasRenderingContext2D;
  earthImage: ImageData;
  earthLut: SphereLut;
  earthTex: EarthTextures;
  moonCanvas: HTMLCanvasElement;
  moonCtx: CanvasRenderingContext2D;
  moonImage: ImageData;
  moonLut: SphereLut;
  moonTex: TextureRgb;
}

function createStarfield(count = 44): BackgroundStar[] {
  const stars: BackgroundStar[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967295;
  };
  for (let i = 0; i < count; i += 1) {
    // Keep stars softly distributed in a circular halo around the orrery
    const angle = rand() * TAU;
    const radius = 0.18 + Math.sqrt(rand()) * 0.78;
    stars.push({
      x: 0.5 + Math.cos(angle) * radius * 0.5,
      y: 0.5 + Math.sin(angle) * radius * 0.5,
      r: 0.55 + rand() * 1.15,
      phase: rand() * TAU,
      speed: 0.7 + rand() * 1.4,
      tint: rand() > 0.35 ? "warm" : "cool",
    });
  }
  return stars;
}

function readThemeTokens(): ThemeTokens {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const dark = root.classList.contains("dark");
  return {
    dark,
    border: styles.getPropertyValue("--border").trim() || "currentColor",
    mutedForeground:
      styles.getPropertyValue("--muted-foreground").trim() || "currentColor",
    primary: styles.getPropertyValue("--primary").trim() || "currentColor",
    foreground:
      styles.getPropertyValue("--foreground").trim() || "currentColor",
  };
}

function createOffscreenSprite(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
} {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D context for celestial sphere.");
  }
  return { canvas, ctx, image: ctx.createImageData(size, size) };
}

function initSpriteBuffers(): SpriteBuffers {
  const sunSprite = createOffscreenSprite(112);
  const earthSprite = createOffscreenSprite(64);
  const moonSprite = createOffscreenSprite(36);

  return {
    sunCanvas: sunSprite.canvas,
    sunCtx: sunSprite.ctx,
    sunImage: sunSprite.image,
    sunLut: buildSphereLut(112, 256, 128, (7.25 * Math.PI) / 180, BASE_PITCH),
    sunTex: generateSunTexture(256, 128),

    earthCanvas: earthSprite.canvas,
    earthCtx: earthSprite.ctx,
    earthImage: earthSprite.image,
    earthLut: buildSphereLut(
      64,
      256,
      128,
      DEFAULT_ORRERY_CONFIG.earthObliquity,
      BASE_PITCH,
    ),
    earthTex: generateEarthTextures(256, 128),

    moonCanvas: moonSprite.canvas,
    moonCtx: moonSprite.ctx,
    moonImage: moonSprite.image,
    moonLut: buildSphereLut(36, 128, 64, (6.7 * Math.PI) / 180, BASE_PITCH),
    moonTex: generateMoonTexture(128, 64),
  };
}

function renderSunSprite(
  buffers: SpriteBuffers,
  spinAngle: number,
  dark: boolean,
) {
  const { sunLut, sunTex, sunImage, sunCtx } = buffers;
  const out = sunImage.data;
  const src = sunTex.data;
  const texW = sunLut.texWidth;
  const spinShift = ((((spinAngle / TAU) * texW) % texW) + texW) % texW;

  for (let i = 0; i < sunLut.entries.length; i += 1) {
    const e = sunLut.entries[i];
    const u = Math.floor((e.u0 - spinShift + texW) % texW);
    const sIdx = (e.vRow + u) * 3;

    // Realistic solar limb darkening with warm glowing edge
    const limb = 0.56 + 0.44 * e.nz ** 0.48;
    const hotCenter = e.nz ** 2.2 * (dark ? 28 : 16);
    const r = Math.min(255, src[sIdx] * limb + hotCenter);
    const g = Math.min(255, src[sIdx + 1] * limb * 0.98 + hotCenter * 0.85);
    const b = Math.min(255, src[sIdx + 2] * limb * 0.9 + hotCenter * 0.55);

    const p = e.pixelIndex;
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = (e.alpha * 255) | 0;
  }

  sunCtx.putImageData(sunImage, 0, 0);
}

function renderEarthSprite(
  buffers: SpriteBuffers,
  spinAngle: number,
  lightDir: Vec3,
  dark: boolean,
) {
  const { earthLut, earthTex, earthImage, earthCtx } = buffers;
  const out = earthImage.data;
  const surf = earthTex.surface.data;
  const clouds = earthTex.clouds;
  const cityLights = earthTex.cityLights;
  const texW = earthLut.texWidth;

  const spinShift = ((((spinAngle / TAU) * texW) % texW) + texW) % texW;
  // Clouds drift slightly faster than the solid crust
  const cloudShift =
    (((((spinAngle * 1.12) / TAU) * texW) % texW) + texW) % texW;

  // Half-vector between light and camera (+Z) for subtle ocean specular glint
  const hxRaw = lightDir.x;
  const hyRaw = lightDir.y;
  const hzRaw = lightDir.z + 1;
  const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
  const hx = hxRaw / hLen;
  const hy = hyRaw / hLen;
  const hz = hzRaw / hLen;

  const ambient = dark ? 0.13 : 0.25;

  for (let i = 0; i < earthLut.entries.length; i += 1) {
    const e = earthLut.entries[i];
    const uSurf = Math.floor((e.u0 - spinShift + texW) % texW);
    const uCloud = Math.floor((e.u0 - cloudShift + texW) % texW);
    const pSurf = e.vRow + uSurf;
    const sIdx = pSurf * 3;

    const cloudAlpha = clouds[e.vRow + uCloud] / 255;
    const baseR = surf[sIdx] * (1 - cloudAlpha) + 244 * cloudAlpha;
    const baseG = surf[sIdx + 1] * (1 - cloudAlpha) + 248 * cloudAlpha;
    const baseB = surf[sIdx + 2] * (1 - cloudAlpha) + 255 * cloudAlpha;

    const ndotl = e.nx * lightDir.x + e.ny * lightDir.y + e.nz * lightDir.z;
    // Soft twilight transition across terminator
    const diffuse = Math.max(0, Math.min(1, (ndotl + 0.1) / 1.1));
    const lit = ambient + (1 - ambient) * diffuse ** 0.88;

    // Subtle Rayleigh atmospheric rim on the sunlit limb
    const fresnel = (1 - e.nz) ** 2.5;
    const rimStrength =
      fresnel * Math.max(0, ndotl + 0.35) * (dark ? 0.95 : 0.72);

    // Ocean specular highlight (only where surface is blue ocean and not covered by clouds)
    const isOcean = surf[sIdx + 2] > surf[sIdx + 1] + 22;
    let spec = 0;
    if (isOcean && ndotl > 0.05) {
      const ndoth = Math.max(0, e.nx * hx + e.ny * hy + e.nz * hz);
      spec = ndoth ** 18 * (1 - cloudAlpha) * 62;
    }

    // Warm golden city lights on the shadowed night hemisphere
    let nightR = 0;
    let nightG = 0;
    let nightB = 0;
    if (ndotl < 0.02) {
      const nightFactor = Math.min(1, (-ndotl + 0.02) * 3.2);
      const city =
        (cityLights[pSurf] / 255) * nightFactor * (1 - cloudAlpha * 0.7);
      const cityBoost = dark ? 1.05 : 0.55;
      nightR = city * 255 * cityBoost;
      nightG = city * 204 * cityBoost;
      nightB = city * 118 * cityBoost;
    }

    // Subtle twilight indigo tint in shadow
    const shadowBlue = (1 - diffuse) * (dark ? 16 : 18);

    const p = e.pixelIndex;
    out[p] = Math.min(255, baseR * lit + rimStrength * 88 + spec + nightR);
    out[p + 1] = Math.min(
      255,
      baseG * lit + rimStrength * 168 + spec + shadowBlue * 0.35 + nightG,
    );
    out[p + 2] = Math.min(
      255,
      baseB * lit + rimStrength * 255 + spec + shadowBlue + nightB,
    );
    out[p + 3] = (e.alpha * 255) | 0;
  }

  earthCtx.putImageData(earthImage, 0, 0);
}

function renderMoonSprite(
  buffers: SpriteBuffers,
  spinAngle: number,
  lightDir: Vec3,
  dark: boolean,
) {
  const { moonLut, moonTex, moonImage, moonCtx } = buffers;
  const out = moonImage.data;
  const src = moonTex.data;
  const texW = moonLut.texWidth;
  const spinShift = ((((spinAngle / TAU) * texW) % texW) + texW) % texW;
  const earthshine = dark ? 0.21 : 0.28;

  for (let i = 0; i < moonLut.entries.length; i += 1) {
    const e = moonLut.entries[i];
    const u = Math.floor((e.u0 - spinShift + texW) % texW);
    const sIdx = (e.vRow + u) * 3;

    const ndotl = e.nx * lightDir.x + e.ny * lightDir.y + e.nz * lightDir.z;
    // Crisp lunar phase terminator (Moon has no atmosphere)
    const phase = Math.max(0, Math.min(1, (ndotl + 0.04) / 1.04));
    const lit = earthshine + (1 - earthshine) * phase ** 0.82;

    const p = e.pixelIndex;
    out[p] = Math.min(255, src[sIdx] * lit);
    out[p + 1] = Math.min(255, src[sIdx + 1] * lit);
    out[p + 2] = Math.min(255, src[sIdx + 2] * lit + (1 - phase) * 8);
    out[p + 3] = (e.alpha * 255) | 0;
  }

  moonCtx.putImageData(moonImage, 0, 0);
}

function drawOrbitArc(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number; z: number }>,
  zThreshold: number,
  drawBack: boolean,
  strokeStyle: string,
  lineWidth: number,
  alpha: number,
  dash?: number[],
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  if (dash) ctx.setLineDash(dash);

  let drawing = false;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    const matches = drawBack ? pt.z < zThreshold : pt.z >= zThreshold;
    if (matches) {
      if (!drawing) {
        ctx.moveTo(pt.x, pt.y);
        drawing = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    } else {
      drawing = false;
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawOrbitWake(
  ctx: CanvasRenderingContext2D,
  samplePoint: (angle: number) => { x: number; y: number; z: number },
  headAngle: number,
  arcLengthRad: number,
  zThreshold: number,
  drawBack: boolean,
  strokeStyle: string,
  maxWidth: number,
  maxAlpha: number,
) {
  const segments = 26;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = strokeStyle;

  for (let i = 0; i < segments; i += 1) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const a0 = headAngle - arcLengthRad * (1 - t0);
    const a1 = headAngle - arcLengthRad * (1 - t1);
    const p0 = samplePoint(a0);
    const p1 = samplePoint(a1);
    const midZ = (p0.z + p1.z) * 0.5;
    const matches = drawBack ? midZ < zThreshold : midZ >= zThreshold;
    if (!matches) continue;

    ctx.globalAlpha = maxAlpha * t1 * t1;
    ctx.lineWidth = maxWidth * (0.45 + 0.55 * t1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function SolarSystemOrrery() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(1);

  const pausedRef = useRef(paused);
  const speedRef = useRef<number>(SPEED_OPTIONS[speedIndex]);
  pausedRef.current = paused;
  speedRef.current = SPEED_OPTIONS[speedIndex];

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const buffers = initSpriteBuffers();
    const stars = createStarfield(44);
    let theme = readThemeTokens();
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    let cssSize = Math.max(container.clientWidth, 240);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      cssSize = Math.max(Math.min(rect.width, rect.height), 220);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const themeObserver = new MutationObserver(() => {
      theme = readThemeTokens();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Subtle pointer-driven camera inclination parallax
    let targetPitch = BASE_PITCH;
    let targetYaw = 0;
    let currentPitch = BASE_PITCH;
    let currentYaw = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetPitch = BASE_PITCH + ny * 0.22;
      targetYaw = nx * 0.24;
    };
    const handlePointerLeave = () => {
      targetPitch = BASE_PITCH;
      targetYaw = 0;
    };
    container.addEventListener("pointermove", handlePointerMove);
    container.addEventListener("pointerleave", handlePointerLeave);

    let simSeconds = 0;
    let lastTimestamp = performance.now();
    let rafId = 0;

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.08);
      lastTimestamp = now;

      const isReduced = reducedMotionQuery.matches;
      if (!pausedRef.current && !isReduced && !document.hidden) {
        simSeconds += dt * speedRef.current;
      }

      // Smooth camera tilt easing
      const ease = 1 - Math.exp(-dt * 5.5);
      currentPitch += (targetPitch - currentPitch) * ease;
      currentYaw += (targetYaw - currentYaw) * ease;

      const state = computeOrreryState(simSeconds, DEFAULT_ORRERY_CONFIG);
      const unitScale = cssSize / VIRTUAL_STAGE_SIZE;
      const cx = cssSize * 0.5;
      const cy = cssSize * 0.5;
      const focal = DEFAULT_ORRERY_CONFIG.focalLength;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssSize, cssSize);

      // 1. Subtle dark-mode starfield + architectural celestial reticle
      if (theme.dark) {
        ctx.save();
        for (const star of stars) {
          const twinkle =
            0.3 +
            0.55 *
              (0.5 + 0.5 * Math.sin(now * 0.0012 * star.speed + star.phase));
          ctx.globalAlpha = twinkle * 0.55;
          ctx.fillStyle =
            star.tint === "warm" ? theme.foreground : theme.primary;
          ctx.beginPath();
          ctx.arc(
            star.x * cssSize,
            star.y * cssSize,
            star.r * unitScale,
            0,
            TAU,
          );
          ctx.fill();
        }
        ctx.restore();
      }

      // Project celestial positions into camera space
      const sunCam = worldToCamera(state.sunWorld, currentPitch, currentYaw);
      const earthCam = worldToCamera(
        state.earthWorld,
        currentPitch,
        currentYaw,
      );
      const moonCam = worldToCamera(state.moonWorld, currentPitch, currentYaw);

      const sunProj = projectCameraPoint(sunCam, cx, cy, unitScale, focal);
      const earthProj = projectCameraPoint(earthCam, cx, cy, unitScale, focal);
      const moonProj = projectCameraPoint(moonCam, cx, cy, unitScale, focal);

      // Sample projected ecliptic & outer astrolabe dial
      const eclipticSamples: Array<{ x: number; y: number; z: number }> = [];
      const dialSamples: Array<{ x: number; y: number; z: number }> = [];
      const orbitSteps = 120;
      const dialRadius = 142;

      for (let i = 0; i <= orbitSteps; i += 1) {
        const a = (i / orbitSteps) * TAU;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);

        const eCam = worldToCamera(
          {
            x: DEFAULT_ORRERY_CONFIG.earthOrbitRadius * cosA,
            y: 0,
            z: -DEFAULT_ORRERY_CONFIG.earthOrbitRadius * sinA,
          },
          currentPitch,
          currentYaw,
        );
        const eProj = projectCameraPoint(eCam, cx, cy, unitScale, focal);
        eclipticSamples.push({ x: eProj.x, y: eProj.y, z: eCam.z });

        const dCam = worldToCamera(
          { x: dialRadius * cosA, y: 0, z: -dialRadius * sinA },
          currentPitch,
          currentYaw,
        );
        const dProj = projectCameraPoint(dCam, cx, cy, unitScale, focal);
        dialSamples.push({ x: dProj.x, y: dProj.y, z: dCam.z });
      }

      const sampleEcliptic = (angle: number) => {
        const c = worldToCamera(
          {
            x: DEFAULT_ORRERY_CONFIG.earthOrbitRadius * Math.cos(angle),
            y: 0,
            z: -DEFAULT_ORRERY_CONFIG.earthOrbitRadius * Math.sin(angle),
          },
          currentPitch,
          currentYaw,
        );
        const p = projectCameraPoint(c, cx, cy, unitScale, focal);
        return { x: p.x, y: p.y, z: c.z };
      };

      // Sample Moon's inclined orbit around current Earth position
      const moonOrbitSamples: Array<{ x: number; y: number; z: number }> = [];
      const moonSteps = 72;
      const cosInc = Math.cos(DEFAULT_ORRERY_CONFIG.moonInclination);
      const sinInc = Math.sin(DEFAULT_ORRERY_CONFIG.moonInclination);

      const sampleMoonOrbit = (angle: number) => {
        const lx = DEFAULT_ORRERY_CONFIG.moonOrbitRadius * Math.cos(angle);
        const lzFlat = -DEFAULT_ORRERY_CONFIG.moonOrbitRadius * Math.sin(angle);
        const c = worldToCamera(
          {
            x: state.earthWorld.x + lx,
            y: state.earthWorld.y - lzFlat * sinInc,
            z: state.earthWorld.z + lzFlat * cosInc,
          },
          currentPitch,
          currentYaw,
        );
        const p = projectCameraPoint(c, cx, cy, unitScale, focal);
        return { x: p.x, y: p.y, z: c.z };
      };

      for (let i = 0; i <= moonSteps; i += 1) {
        moonOrbitSamples.push(sampleMoonOrbit((i / moonSteps) * TAU));
      }

      // Faint outer astrolabe calibration ring + 12 zodiacal/month ticks
      ctx.save();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1;
      ctx.globalAlpha = theme.dark ? 0.42 : 0.72;
      ctx.beginPath();
      for (let i = 0; i < dialSamples.length; i += 1) {
        const pt = dialSamples[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      ctx.strokeStyle = theme.mutedForeground;
      for (let m = 0; m < 12; m += 1) {
        const a = (m / 12) * TAU;
        const isCardinal = m % 3 === 0;
        const rInner = dialRadius - (isCardinal ? 5.5 : 3);
        const rOuter = dialRadius + (isCardinal ? 3.5 : 1.8);
        const pIn = projectCameraPoint(
          worldToCamera(
            { x: rInner * Math.cos(a), y: 0, z: -rInner * Math.sin(a) },
            currentPitch,
            currentYaw,
          ),
          cx,
          cy,
          unitScale,
          focal,
        );
        const pOut = projectCameraPoint(
          worldToCamera(
            { x: rOuter * Math.cos(a), y: 0, z: -rOuter * Math.sin(a) },
            currentPitch,
            currentYaw,
          ),
          cx,
          cy,
          unitScale,
          focal,
        );
        ctx.globalAlpha = isCardinal
          ? theme.dark
            ? 0.45
            : 0.52
          : theme.dark
            ? 0.24
            : 0.3;
        ctx.beginPath();
        ctx.moveTo(pIn.x, pIn.y);
        ctx.lineTo(pOut.x, pOut.y);
        ctx.stroke();
      }
      ctx.restore();

      // Back half of Earth's ecliptic orbit & wake (behind the Sun)
      drawOrbitArc(
        ctx,
        eclipticSamples,
        sunCam.z,
        true,
        theme.mutedForeground,
        1.1,
        theme.dark ? 0.28 : 0.34,
      );
      drawOrbitWake(
        ctx,
        sampleEcliptic,
        state.earthOrbitAngle,
        1.15,
        sunCam.z,
        true,
        theme.primary,
        2.1 * unitScale,
        theme.dark ? 0.62 : 0.48,
      );

      // Update procedural 3D sphere sprites for this frame
      renderSunSprite(buffers, state.sunSpinAngle, theme.dark);
      renderEarthSprite(
        buffers,
        state.earthSpinAngle,
        computeLightDirectionToSun(earthCam),
        theme.dark,
      );
      renderMoonSprite(
        buffers,
        state.moonSpinAngle,
        computeLightDirectionToSun(moonCam),
        theme.dark,
      );

      // Helper renderers for each celestial body
      const drawSun = () => {
        const drawR = SUN_RADIUS * sunProj.scale;
        const pulse = 1 + Math.sin(simSeconds * 1.4) * 0.025;

        // Outer soft solar corona glow
        ctx.save();
        const coronaR = drawR * (theme.dark ? 2.65 : 2.15) * pulse;
        const corona = ctx.createRadialGradient(
          sunProj.x,
          sunProj.y,
          drawR * 0.65,
          sunProj.x,
          sunProj.y,
          coronaR,
        );
        if (theme.dark) {
          corona.addColorStop(0, "rgba(255, 214, 102, 0.56)");
          corona.addColorStop(0.32, "rgba(245, 148, 36, 0.24)");
          corona.addColorStop(0.68, "rgba(217, 91, 22, 0.07)");
          corona.addColorStop(1, "rgba(217, 91, 22, 0)");
        } else {
          corona.addColorStop(0, "rgba(245, 166, 35, 0.44)");
          corona.addColorStop(0.38, "rgba(245, 148, 36, 0.16)");
          corona.addColorStop(0.75, "rgba(234, 128, 28, 0.04)");
          corona.addColorStop(1, "rgba(234, 128, 28, 0)");
        }
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(sunProj.x, sunProj.y, coronaR, 0, TAU);
        ctx.fill();

        // Delicate rotating solar corona rays
        ctx.translate(sunProj.x, sunProj.y);
        ctx.rotate(-state.sunSpinAngle * 0.4);
        const rayCount = 12;
        for (let i = 0; i < rayCount; i += 1) {
          const angle = (i / rayCount) * TAU;
          const rayLen =
            drawR * (1.28 + 0.14 * Math.sin(i * 2.3 + simSeconds * 1.1));
          ctx.save();
          ctx.rotate(angle);
          const rayGrad = ctx.createLinearGradient(drawR * 0.9, 0, rayLen, 0);
          rayGrad.addColorStop(
            0,
            theme.dark
              ? "rgba(255, 214, 112, 0.26)"
              : "rgba(232, 138, 24, 0.22)",
          );
          rayGrad.addColorStop(1, "rgba(255, 214, 112, 0)");
          ctx.strokeStyle = rayGrad;
          ctx.lineWidth = (i % 2 === 0 ? 2.2 : 1.2) * unitScale;
          ctx.beginPath();
          ctx.moveTo(drawR * 0.94, 0);
          ctx.lineTo(rayLen, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // 3D spinning Sun sphere sprite
        ctx.drawImage(
          buffers.sunCanvas,
          sunProj.x - drawR,
          sunProj.y - drawR,
          drawR * 2,
          drawR * 2,
        );
      };

      const drawEarth = () => {
        const drawR = EARTH_RADIUS * earthProj.scale;

        // Back half of Moon's inclined orbital track & wake (behind Earth)
        drawOrbitArc(
          ctx,
          moonOrbitSamples,
          earthCam.z,
          true,
          theme.mutedForeground,
          0.9,
          theme.dark ? 0.3 : 0.36,
          [2.5, 3.5],
        );
        drawOrbitWake(
          ctx,
          sampleMoonOrbit,
          state.moonOrbitAngle,
          1.35,
          earthCam.z,
          true,
          theme.mutedForeground,
          1.5 * unitScale,
          theme.dark ? 0.55 : 0.45,
        );

        // Subtle 23.4 deg tilted polar axis indicators
        const axisLen = drawR * 1.38;
        const axisX = Math.sin(DEFAULT_ORRERY_CONFIG.earthObliquity) * axisLen;
        const axisY = Math.cos(DEFAULT_ORRERY_CONFIG.earthObliquity) * axisLen;
        ctx.save();
        ctx.strokeStyle = theme.primary;
        ctx.globalAlpha = theme.dark ? 0.48 : 0.42;
        ctx.lineWidth = 1;
        // South axis tip (behind)
        ctx.beginPath();
        ctx.moveTo(earthProj.x - axisX * 0.72, earthProj.y + axisY * 0.72);
        ctx.lineTo(earthProj.x - axisX, earthProj.y + axisY);
        ctx.stroke();
        ctx.restore();

        // Subtle azure atmospheric halo behind Earth
        ctx.save();
        const atmoR = drawR * 1.26;
        const atmo = ctx.createRadialGradient(
          earthProj.x,
          earthProj.y,
          drawR * 0.82,
          earthProj.x,
          earthProj.y,
          atmoR,
        );
        atmo.addColorStop(
          0,
          theme.dark ? "rgba(86, 168, 255, 0.34)" : "rgba(47, 112, 235, 0.24)",
        );
        atmo.addColorStop(1, "rgba(86, 168, 255, 0)");
        ctx.fillStyle = atmo;
        ctx.beginPath();
        ctx.arc(earthProj.x, earthProj.y, atmoR, 0, TAU);
        ctx.fill();
        ctx.restore();

        // 3D spinning Earth sphere sprite (with real-time day/night terminator)
        ctx.drawImage(
          buffers.earthCanvas,
          earthProj.x - drawR,
          earthProj.y - drawR,
          drawR * 2,
          drawR * 2,
        );

        // North axis tip (in front)
        ctx.save();
        ctx.strokeStyle = theme.primary;
        ctx.globalAlpha = theme.dark ? 0.55 : 0.48;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(earthProj.x + axisX * 0.78, earthProj.y - axisY * 0.78);
        ctx.lineTo(earthProj.x + axisX, earthProj.y - axisY);
        ctx.stroke();
        ctx.restore();

        // Front half of Moon's inclined orbital track & wake (in front of Earth)
        drawOrbitArc(
          ctx,
          moonOrbitSamples,
          earthCam.z,
          false,
          theme.mutedForeground,
          0.95,
          theme.dark ? 0.38 : 0.44,
          [2.5, 3.5],
        );
        drawOrbitWake(
          ctx,
          sampleMoonOrbit,
          state.moonOrbitAngle,
          1.35,
          earthCam.z,
          false,
          theme.mutedForeground,
          1.6 * unitScale,
          theme.dark ? 0.65 : 0.55,
        );
      };

      const drawMoon = () => {
        const drawR = MOON_RADIUS * moonProj.scale;
        ctx.drawImage(
          buffers.moonCanvas,
          moonProj.x - drawR,
          moonProj.y - drawR,
          drawR * 2,
          drawR * 2,
        );
      };

      // Depth-sort all 3 celestial bodies + front ecliptic arc cleanly by camera Z
      const renderQueue: Array<{ z: number; draw: () => void }> = [
        { z: sunCam.z, draw: drawSun },
        {
          // Front ecliptic orbit renders immediately after Sun so front-passing bodies sit over it
          z: sunCam.z + 0.01,
          draw: () => {
            drawOrbitArc(
              ctx,
              eclipticSamples,
              sunCam.z,
              false,
              theme.mutedForeground,
              1.15,
              theme.dark ? 0.36 : 0.42,
            );
            drawOrbitWake(
              ctx,
              sampleEcliptic,
              state.earthOrbitAngle,
              1.15,
              sunCam.z,
              false,
              theme.primary,
              2.2 * unitScale,
              theme.dark ? 0.72 : 0.56,
            );
          },
        },
        { z: earthCam.z, draw: drawEarth },
        { z: moonCam.z, draw: drawMoon },
      ];

      renderQueue.sort((a, b) => a.z - b.z);
      for (const item of renderQueue) {
        item.draw();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  const currentSpeed = SPEED_OPTIONS[speedIndex];

  return (
    <div
      ref={containerRef}
      className="group relative flex size-full items-center justify-center select-none"
    >
      <canvas
        ref={canvasRef}
        onClick={() => setPaused((prev) => !prev)}
        className="size-full cursor-pointer"
        aria-label="Sun, Earth, and Moon orbital and rotational animation"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 focus-within:opacity-100">
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/85 px-1.5 py-1 shadow-sm backdrop-blur-md">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPaused((prev) => !prev)}
            className="h-6 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground"
            aria-label={paused ? "Play animation" : "Pause animation"}
          >
            {paused ? (
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M2.2 1.4 8.6 5 2.2 8.6Z" />
              </svg>
            ) : (
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="2" y="1.6" width="2.2" height="6.8" rx="0.6" />
                <rect x="5.8" y="1.6" width="2.2" height="6.8" rx="0.6" />
              </svg>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length)
            }
            className="h-6 rounded-full px-2.5 text-xs font-medium text-muted-foreground tabular-nums hover:text-foreground"
            aria-label={`Orbital speed ${currentSpeed}x`}
          >
            <DsIcon name="gauge" size="sm" />
            <span>{currentSpeed}×</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
