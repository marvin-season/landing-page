export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

export interface OrreryConfig {
  earthOrbitRadius: number;
  moonOrbitRadius: number;
  moonInclination: number;
  earthObliquity: number;
  focalLength: number;
  sunSpinPeriod: number;
  earthOrbitPeriod: number;
  earthSpinPeriod: number;
  moonOrbitPeriod: number;
}

export interface OrreryState {
  sunSpinAngle: number;
  earthOrbitAngle: number;
  earthSpinAngle: number;
  moonOrbitAngle: number;
  moonSpinAngle: number;
  sunWorld: Vec3;
  earthWorld: Vec3;
  moonWorld: Vec3;
}

export interface SphereLutEntry {
  pixelIndex: number;
  nx: number;
  ny: number;
  nz: number;
  u0: number;
  vRow: number;
  alpha: number;
}

export interface SphereLut {
  size: number;
  texWidth: number;
  texHeight: number;
  entries: SphereLutEntry[];
}

export interface TextureRgb {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface EarthTextures {
  surface: TextureRgb;
  clouds: Uint8ClampedArray;
  cityLights: Uint8ClampedArray;
}

const TAU = Math.PI * 2;

export const DEFAULT_ORRERY_CONFIG: OrreryConfig = {
  earthOrbitRadius: 115,
  moonOrbitRadius: 37,
  // Slightly exaggerated inclination (~14 deg) for clear 3D visual separation
  moonInclination: (14 * Math.PI) / 180,
  // Real Earth axial obliquity: 23.4 deg
  earthObliquity: (23.4 * Math.PI) / 180,
  focalLength: 640,
  sunSpinPeriod: 20,
  earthOrbitPeriod: 28,
  earthSpinPeriod: 3.8,
  moonOrbitPeriod: 6.8,
};

// Initial photogenic angles (also used as static frame for reduced-motion)
export const INITIAL_PHASES = {
  sunSpin: 0.45,
  earthOrbit: -0.62,
  earthSpin: 1.05,
  moonOrbit: 2.38,
};

export function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-8) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Compute world-space heliocentric coordinates & spin angles at time `t` (seconds).
 * Coordinate convention: +X right, +Y ecliptic north, +Z toward viewer.
 * All revolutions & rotations are counter-clockwise when viewed from +Y (North).
 */
export function computeOrreryState(
  elapsedSeconds: number,
  config: OrreryConfig = DEFAULT_ORRERY_CONFIG,
): OrreryState {
  const sunSpinAngle =
    INITIAL_PHASES.sunSpin + (elapsedSeconds / config.sunSpinPeriod) * TAU;
  const earthOrbitAngle =
    INITIAL_PHASES.earthOrbit +
    (elapsedSeconds / config.earthOrbitPeriod) * TAU;
  const earthSpinAngle =
    INITIAL_PHASES.earthSpin + (elapsedSeconds / config.earthSpinPeriod) * TAU;
  const moonOrbitAngle =
    INITIAL_PHASES.moonOrbit + (elapsedSeconds / config.moonOrbitPeriod) * TAU;

  // Tidally locked Moon: near side (lon_tex = 0) always faces Earth.
  // Vector Moon -> Earth has longitude atan2(-cos(theta), sin(theta)) = theta - pi/2.
  const moonSpinAngle = moonOrbitAngle - Math.PI / 2;

  const sunWorld: Vec3 = { x: 0, y: 0, z: 0 };

  const earthWorld: Vec3 = {
    x: config.earthOrbitRadius * Math.cos(earthOrbitAngle),
    y: 0,
    z: -config.earthOrbitRadius * Math.sin(earthOrbitAngle),
  };

  // Moon orbits Earth on an inclined plane (nodal line along X-axis)
  const localMoonX = config.moonOrbitRadius * Math.cos(moonOrbitAngle);
  const localMoonZFlat = -config.moonOrbitRadius * Math.sin(moonOrbitAngle);
  const moonWorld: Vec3 = {
    x: earthWorld.x + localMoonX,
    y: earthWorld.y - localMoonZFlat * Math.sin(config.moonInclination),
    z: earthWorld.z + localMoonZFlat * Math.cos(config.moonInclination),
  };

  return {
    sunSpinAngle,
    earthOrbitAngle,
    earthSpinAngle,
    moonOrbitAngle,
    moonSpinAngle,
    sunWorld,
    earthWorld,
    moonWorld,
  };
}

/**
 * Transform a world-space point into camera coordinates (yaw around Y, then pitch around X).
 * Positive pitch raises the camera above the ecliptic looking down at the origin.
 */
export function worldToCamera(p: Vec3, pitch: number, yaw: number): Vec3 {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = p.x * cosY + p.z * sinY;
  const y1 = p.y;
  const z1 = -p.x * sinY + p.z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    x: x1,
    y: y1 * cosP - z1 * sinP,
    z: y1 * sinP + z1 * cosP,
  };
}

export function projectCameraPoint(
  cam: Vec3,
  cx: number,
  cy: number,
  unitScale: number,
  focalLength: number,
): ProjectedPoint {
  const perspective = focalLength / (focalLength - cam.z);
  const scale = perspective * unitScale;
  return {
    x: cx + cam.x * scale,
    y: cy - cam.y * scale,
    z: cam.z,
    scale,
  };
}

/**
 * Compute camera-space unit vector pointing from a body toward the Sun (origin).
 */
export function computeLightDirectionToSun(bodyCamPos: Vec3): Vec3 {
  return normalizeVec3({
    x: -bodyCamPos.x,
    y: -bodyCamPos.y,
    z: -bodyCamPos.z,
  });
}

/**
 * Precompute a unit-sphere pixel lookup table for fast, seam-free 3D sphere rendering.
 * Accounts for camera viewing pitch and the body's axial obliquity.
 */
export function buildSphereLut(
  size: number,
  texWidth: number,
  texHeight: number,
  obliquityRad: number,
  viewPitchRad: number,
): SphereLut {
  const entries: SphereLutEntry[] = [];
  const half = size / 2;
  const radius = half - 1.25;
  const cosP = Math.cos(viewPitchRad);
  const sinP = Math.sin(viewPitchRad);
  const cosO = Math.cos(obliquityRad);
  const sinO = Math.sin(obliquityRad);

  for (let py = 0; py < size; py += 1) {
    const nyRaw = -(py + 0.5 - half) / radius;
    for (let px = 0; px < size; px += 1) {
      const nxRaw = (px + 0.5 - half) / radius;
      const r2 = nxRaw * nxRaw + nyRaw * nyRaw;
      const dist = Math.sqrt(r2);
      const edgePx = (1 - dist) * radius;
      if (edgePx <= -0.5) continue;

      const alpha = Math.max(0, Math.min(1, edgePx + 0.5));
      const clampedR2 = Math.min(r2, 1);
      const nz = Math.sqrt(Math.max(0, 1 - clampedR2));
      const invNorm = dist > 1 ? 1 / dist : 1;
      const nx = nxRaw * invNorm;
      const ny = nyRaw * invNorm;

      // Undo camera pitch (-viewPitchRad around X) into ecliptic world frame
      const wx = nx;
      const wy = ny * cosP + nz * sinP;
      const wz = -ny * sinP + nz * cosP;

      // Undo axial obliquity (roll around Z) into planet body frame (+ty = north pole)
      const tx = wx * cosO + wy * sinO;
      const ty = -wx * sinO + wy * cosO;
      const tz = wz;

      const lat = Math.asin(Math.max(-1, Math.min(1, ty)));
      const lon = Math.atan2(tx, tz);

      const u0 = ((lon / TAU + 0.5) * texWidth + texWidth) % texWidth;
      const vNorm = Math.max(0, Math.min(0.9999, 0.5 - lat / Math.PI));
      const vRow = Math.floor(vNorm * texHeight) * texWidth;

      entries.push({
        pixelIndex: (py * size + px) * 4,
        nx,
        ny,
        nz,
        u0,
        vRow,
        alpha,
      });
    }
  }

  return { size, texWidth, texHeight, entries };
}

// Smooth deterministic 3D value noise for seamless spherical procedural textures
function hash3(ix: number, iy: number, iz: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  return lerp(
    lerp(lerp(c000, c100, fx), lerp(c010, c110, fx), fy),
    lerp(lerp(c001, c101, fx), lerp(c011, c111, fx), fy),
    fz,
  );
}

function fbm3(x: number, y: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function sphereCoords(u: number, v: number): Vec3 {
  const lon = (u - 0.5) * TAU;
  const lat = (0.5 - v) * Math.PI;
  const cosLat = Math.cos(lat);
  return {
    x: Math.sin(lon) * cosLat,
    y: Math.sin(lat),
    z: Math.cos(lon) * cosLat,
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Generate a seamless 3D-mapped solar photosphere texture with plasma granulation,
 * active faculae bands, and distinct sunspot groups so solar self-rotation is unmistakable.
 */
export function generateSunTexture(width = 256, height = 128): TextureRgb {
  const data = new Uint8ClampedArray(width * height * 3);

  // Subtle active solar magnetic regions (smaller, organically warped by granulation)
  const sunspots = [
    { lon: -1.9, lat: 0.26, r: 0.11, facula: 0.24 },
    { lon: -1.72, lat: 0.21, r: 0.07, facula: 0.17 },
    { lon: 0.35, lat: -0.24, r: 0.12, facula: 0.26 },
    { lon: 0.54, lat: -0.28, r: 0.07, facula: 0.18 },
    { lon: 2.15, lat: 0.3, r: 0.1, facula: 0.22 },
    { lon: -0.48, lat: 0.16, r: 0.08, facula: 0.19 },
  ];

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const lat = (0.5 - v) * Math.PI;
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const lon = (u - 0.5) * TAU;
      const s = sphereCoords(u, v);

      // Convective granulation + broad solar plasma filaments
      const gran = fbm3(s.x * 5.8 + 3.1, s.y * 5.8 - 1.7, s.z * 5.8 + 0.9, 4);
      const swirl = fbm3(
        s.x * 2.6 + gran * 1.1,
        s.y * 3.4,
        s.z * 2.6 - gran * 1.1,
        3,
      );
      let temp = 0.54 + (gran - 0.5) * 0.58 + (swirl - 0.5) * 0.46;

      // Subtle active belt brightening around +-20 deg latitude
      const belt = Math.exp(-((Math.abs(lat) - 0.34) ** 2) / 0.08);
      temp += belt * 0.09;

      for (const spot of sunspots) {
        const dLon = Math.atan2(
          Math.sin(lon - spot.lon),
          Math.cos(lon - spot.lon),
        );
        const dLat = lat - spot.lat;
        // Warp distance with granulation so magnetic regions look organic, never circular
        const warp = (gran - 0.5) * 0.09 + (swirl - 0.5) * 0.06;
        const d = Math.max(0, Math.hypot(dLon * Math.cos(lat), dLat) + warp);
        if (d < spot.facula) {
          if (d < spot.r) {
            const core = 1 - d / spot.r;
            temp -= core * core * 0.42;
          } else {
            const ring =
              Math.sin(((d - spot.r) / (spot.facula - spot.r)) * Math.PI) *
              0.14;
            temp += ring;
          }
        }
      }

      const t = Math.max(0, Math.min(1, temp));
      // Warm incandescent ramp: deep ember -> rich solar orange -> bright amber-gold -> white-gold core
      let r: number;
      let g: number;
      let b: number;
      if (t < 0.35) {
        const k = t / 0.35;
        r = lerp(168, 232, k);
        g = lerp(58, 118, k);
        b = lerp(14, 24, k);
      } else if (t < 0.72) {
        const k = (t - 0.35) / 0.37;
        r = lerp(232, 253, k);
        g = lerp(118, 198, k);
        b = lerp(24, 68, k);
      } else {
        const k = (t - 0.72) / 0.28;
        r = lerp(253, 255, k);
        g = lerp(198, 244, k);
        b = lerp(68, 186, k);
      }

      const idx = (y * width + x) * 3;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
    }
  }

  return { width, height, data };
}

// Stylized continent definitions in (lonDeg, latDeg) polygons for recognizable Earth geography
const CONTINENT_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-166, 65],
    [-140, 70],
    [-95, 72],
    [-64, 62],
    [-55, 50],
    [-68, 43],
    [-77, 34],
    [-82, 25],
    [-97, 26],
    [-92, 16],
    [-82, 9],
    [-88, 14],
    [-105, 20],
    [-117, 32],
    [-125, 48],
    [-148, 60],
  ],
  // Greenland
  [
    [-52, 60],
    [-42, 60],
    [-20, 72],
    [-24, 82],
    [-54, 81],
    [-58, 70],
  ],
  // South America
  [
    [-80, 10],
    [-62, 10],
    [-48, 0],
    [-35, -7],
    [-40, -22],
    [-54, -34],
    [-66, -48],
    [-70, -54],
    [-75, -44],
    [-72, -18],
    [-81, -4],
  ],
  // Eurasia
  [
    [-10, 36],
    [-8, 44],
    [4, 52],
    [10, 58],
    [28, 70],
    [68, 72],
    [110, 74],
    [155, 68],
    [172, 62],
    [152, 54],
    [140, 42],
    [128, 34],
    [121, 24],
    [108, 14],
    [102, 4],
    [96, 16],
    [82, 22],
    [76, 8],
    [68, 24],
    [54, 24],
    [46, 30],
    [35, 36],
    [26, 40],
    [14, 44],
    [4, 43],
  ],
  // UK + Japan + Indonesia islands
  [
    [-6, 50],
    [2, 51],
    [-1, 58],
    [-6, 57],
  ],
  [
    [131, 32],
    [141, 38],
    [145, 44],
    [139, 43],
    [130, 34],
  ],
  [
    [98, 2],
    [116, -2],
    [136, -6],
    [122, -9],
    [104, -6],
  ],
  // Africa
  [
    [-16, 16],
    [-6, 35],
    [10, 37],
    [32, 31],
    [43, 12],
    [51, 11],
    [41, -4],
    [36, -24],
    [20, -35],
    [14, -22],
    [9, -2],
    [8, 5],
    [-8, 5],
    [-17, 13],
  ],
  // Madagascar
  [
    [44, -25],
    [50, -13],
    [48, -25],
  ],
  // Australia
  [
    [114, -22],
    [130, -12],
    [144, -14],
    [153, -28],
    [147, -38],
    [134, -34],
    [115, -34],
  ],
];

function pointInPolygon(
  lonDeg: number,
  latDeg: number,
  poly: Array<[number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersects =
      yi > latDeg !== yj > latDeg &&
      lonDeg < ((xj - xi) * (latDeg - yi)) / (yj - yi + 1e-9) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Generate procedural Earth textures: continents + oceans, swirling clouds, and night city lights.
 */
export function generateEarthTextures(
  width = 256,
  height = 128,
): EarthTextures {
  const surfaceData = new Uint8ClampedArray(width * height * 3);
  const clouds = new Uint8ClampedArray(width * height);
  const cityLights = new Uint8ClampedArray(width * height);

  // Major metropolitan glow hubs (lonDeg, latDeg, spread)
  const cityHubs: Array<[number, number, number]> = [
    [-74, 41, 14], // US East Coast
    [-118, 34, 10], // US West Coast
    [-46, -23, 9], // SE Brazil
    [4, 50, 15], // Western Europe
    [37, 55, 11], // Eastern Europe / Moscow
    [31, 30, 8], // Nile / Cairo
    [77, 25, 14], // India
    [116, 35, 16], // East China
    [138, 36, 9], // Japan / Korea
    [104, 1, 8], // SE Asia
  ];

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const latDeg = (0.5 - v) * 180;
    const absLat = Math.abs(latDeg);
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const lonDeg = (u - 0.5) * 360;
      const s = sphereCoords(u, v);

      // Subtle coastline perturbation so continents look organic, not polygonal
      const coastWarpLon =
        (fbm3(s.x * 4.5 + 1.2, s.y * 4.5, s.z * 4.5 - 2.3, 3) - 0.5) * 9;
      const coastWarpLat =
        (fbm3(s.x * 4.5 - 4.1, s.y * 4.5 + 2.1, s.z * 4.5, 3) - 0.5) * 7;

      const qLon = lonDeg + coastWarpLon;
      const qLat = latDeg + coastWarpLat;

      let isLand = absLat > 78 && latDeg < 0; // Antarctica
      if (!isLand) {
        for (const poly of CONTINENT_POLYGONS) {
          if (pointInPolygon(qLon, qLat, poly)) {
            isLand = true;
            break;
          }
        }
      }

      const biome = fbm3(s.x * 3.8 - 2.1, s.y * 3.8 + 1.4, s.z * 3.8 + 5.2, 4);
      const detail = fbm3(s.x * 9.5, s.y * 9.5, s.z * 9.5, 3);

      let r: number;
      let g: number;
      let b: number;

      if (absLat > 76 - detail * 5) {
        // Polar ice cap
        r = 232;
        g = 240;
        b = 248;
      } else if (isLand) {
        // Arid belts around +-24 deg latitude (Sahara, Arabia, Outback) vs lush forests
        const aridBelt = Math.exp(-((absLat - 24) ** 2) / 140);
        const dryness = Math.max(
          0,
          Math.min(1, aridBelt * 0.95 + (biome - 0.45) * 0.85),
        );
        // Lush forest emerald-olive -> warm savanna ochre
        r = lerp(52, 186, dryness) + (detail - 0.5) * 26;
        g = lerp(128, 162, dryness) + (detail - 0.5) * 24;
        b = lerp(74, 112, dryness) + (detail - 0.5) * 18;
      } else {
        // Rich cobalt-sapphire ocean with subtle depth variation
        const depth = Math.max(0, Math.min(1, biome * 0.7 + detail * 0.3));
        r = lerp(18, 42, depth);
        g = lerp(64, 126, depth);
        b = lerp(152, 206, depth);
      }

      const pIdx = y * width + x;
      const rgbIdx = pIdx * 3;
      surfaceData[rgbIdx] = clampByte(r);
      surfaceData[rgbIdx + 1] = clampByte(g);
      surfaceData[rgbIdx + 2] = clampByte(b);

      // Swirling translucent cloud bands
      const c1 = fbm3(s.x * 3.4 + 7.2, s.y * 5.2 - 3.1, s.z * 3.4 + 1.5, 4);
      const c2 = fbm3(s.x * 7.5 + c1 * 1.4, s.y * 6.5, s.z * 7.5 - c1 * 1.4, 3);
      const cloudVal = Math.max(
        0,
        Math.min(1, (c1 * 0.65 + c2 * 0.35 - 0.5) * 3.1),
      );
      clouds[pIdx] = clampByte(cloudVal * 210);

      // Night city lights (only on land near hubs)
      let city = 0;
      if (isLand && absLat < 64) {
        for (const [hLon, hLat, spread] of cityHubs) {
          const d = Math.hypot(lonDeg - hLon, latDeg - hLat);
          if (d < spread) {
            const falloff = 1 - d / spread;
            const sparkle = hash3(x * 3 + 11, y * 3 + 7, 19);
            if (sparkle > 0.62) {
              city = Math.max(city, falloff * falloff * (sparkle - 0.5) * 2.2);
            }
          }
        }
      }
      cityLights[pIdx] = clampByte(city * 255);
    }
  }

  return {
    surface: { width, height, data: surfaceData },
    clouds,
    cityLights,
  };
}

/**
 * Generate a seamless cratered Moon texture with recognizable near-side lunar maria
 * centered around lon = 0 so tidal locking is visually clear.
 */
export function generateMoonTexture(width = 128, height = 64): TextureRgb {
  const data = new Uint8ClampedArray(width * height * 3);

  // Near-side dark basaltic maria (lonRad, latRad, radius)
  const maria = [
    { lon: -0.35, lat: 0.42, r: 0.42 }, // Mare Imbrium
    { lon: 0.28, lat: 0.34, r: 0.28 }, // Mare Serenitatis
    { lon: 0.48, lat: 0.12, r: 0.3 }, // Mare Tranquillitatis
    { lon: -0.78, lat: 0.08, r: 0.46 }, // Oceanus Procellarum
    { lon: 0.85, lat: 0.24, r: 0.16 }, // Mare Crisium
    { lon: -0.22, lat: -0.28, r: 0.24 }, // Mare Nubium
  ];

  // Crisp impact craters distributed around both sides
  const craters = [
    { lon: -0.18, lat: -0.74, r: 0.16 }, // Tycho
    { lon: -0.34, lat: 0.16, r: 0.13 }, // Copernicus
    { lon: 2.3, lat: 0.25, r: 0.2 }, // Far-side basin
    { lon: -2.4, lat: -0.35, r: 0.24 }, // South Pole-Aitken
    { lon: 1.75, lat: -0.18, r: 0.15 },
    { lon: -1.55, lat: 0.48, r: 0.14 },
  ];

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const lat = (0.5 - v) * Math.PI;
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const lon = (u - 0.5) * TAU;
      const s = sphereCoords(u, v);

      const regolith = fbm3(s.x * 6.4 - 1.5, s.y * 6.4 + 2.2, s.z * 6.4, 4);
      let lum = 0.72 + (regolith - 0.5) * 0.24;

      for (const mare of maria) {
        const dLon = Math.atan2(
          Math.sin(lon - mare.lon),
          Math.cos(lon - mare.lon),
        );
        const d = Math.hypot(dLon * Math.cos(lat), lat - mare.lat);
        if (d < mare.r) {
          const blend = smoothstep(1 - d / mare.r);
          lum -= blend * 0.28;
        }
      }

      for (const crater of craters) {
        const dLon = Math.atan2(
          Math.sin(lon - crater.lon),
          Math.cos(lon - crater.lon),
        );
        const d = Math.hypot(dLon * Math.cos(lat), lat - crater.lat);
        if (d < crater.r * 1.25) {
          if (d < crater.r * 0.78) {
            lum -= 0.12 * (1 - d / (crater.r * 0.78));
          } else {
            const rim = 1 - Math.abs(d - crater.r) / (crater.r * 0.28);
            if (rim > 0) lum += rim * 0.14;
          }
        }
      }

      const shade = Math.max(0.28, Math.min(0.96, lum));
      const idx = (y * width + x) * 3;
      // Subtle warm-silver lunar tint
      data[idx] = clampByte(shade * 238);
      data[idx + 1] = clampByte(shade * 235);
      data[idx + 2] = clampByte(shade * 228);
    }
  }

  return { width, height, data };
}
