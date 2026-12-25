export interface JellyOptions {
  /** Influence radius percentage (0-100). Lower for pinching, higher for stretching. */
  range: number;
  /** Elasticity percentage (0-100). Higher values oscillate longer after release. */
  elasticity: number;
}

export const DEFAULT_JELLY_OPTIONS: JellyOptions = {
  range: 50,
  elasticity: 65,
};

export interface JellyMesh {
  width: number;
  height: number;
  cols: number;
  rows: number;
  points: Float32Array;
  indices: Uint16Array;
}

export interface JellyPull {
  x: number;
  y: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  time: number;
}

interface HeldPull extends JellyPull {
  id: number;
}

export type JellyImageSource =
  | HTMLImageElement
  | HTMLCanvasElement
  | ImageBitmap;

export interface JellyEngineCallbacks {
  onFrame?: (now: number, settled: boolean) => void;
  onSound?: (strength: number) => void;
}

export interface JellyEngine {
  setSource: (source: JellyImageSource) => { width: number; height: number };
  setOptions: (options: Partial<JellyOptions>) => void;
  reset: () => void;
  destroy: () => void;
}

interface JellyGpuRenderer {
  upload: (mesh: JellyMesh, source: HTMLCanvasElement) => boolean;
  draw: (mesh: JellyMesh) => HTMLCanvasElement | null;
  destroy: () => void;
}

function clamp(n: number, max: number): number {
  return Math.max(0, Math.min(n, max));
}

function getSourceDimensions(source: JellyImageSource): {
  width: number;
  height: number;
} {
  if ("naturalWidth" in source) {
    return {
      width: source.naturalWidth || source.width,
      height: source.naturalHeight || source.height,
    };
  }
  return { width: source.width, height: source.height };
}

/**
 * Creates a uniform grid mesh where each vertex stores fixed screen coordinates
 * (xy) and mutable source sampling coordinates (zw), all in image pixels.
 */
export function createJellyMesh(width: number, height: number): JellyMesh {
  const step = Math.max(
    width / 240,
    height / 240,
    Math.min(width, height) / 112,
  );
  const cols = Math.max(2, Math.ceil(width / step));
  const rows = Math.max(2, Math.ceil(height / step));
  const points = new Float32Array((cols + 1) * (rows + 1) * 4);
  const indices = new Uint16Array(cols * rows * 6);
  let k = 0;

  for (let y = 0; y <= rows; y += 1) {
    for (let x = 0; x <= cols; x += 1) {
      const i = y * (cols + 1) + x;
      points[4 * i] = (x * width) / cols;
      points[4 * i + 2] = points[4 * i];
      points[4 * i + 1] = (y * height) / rows;
      points[4 * i + 3] = points[4 * i + 1];

      if (x === cols || y === rows) continue;
      const below = i + cols + 1;
      indices[k++] = i;
      indices[k++] = below;
      indices[k++] = i + 1;
      indices[k++] = below;
      indices[k++] = below + 1;
      indices[k++] = i + 1;
    }
  }

  return { width, height, cols, rows, points, indices };
}

/**
 * Traces inverse sampling coordinates in 12 sub-steps along the drag path so
 * long pulls never fold over themselves, with smooth zero-displacement pinning
 * near the image borders.
 */
export function warpJellyMesh(
  mesh: JellyMesh,
  pull: Pick<JellyPull, "x" | "y" | "dx" | "dy">,
  radius: number,
): void {
  const { points, width, height } = mesh;
  const length = Math.hypot(pull.dx, pull.dy);
  if (!length || radius <= 0) return;

  const short = Math.min(width, height);
  const limit = Math.min(radius * 1.15, short * 0.68);
  const extra = Math.max(0, length - limit * 0.55);
  const scale =
    (length - extra + extra / (1 + extra / (limit * 0.45))) / length;
  const dx = pull.dx * scale;
  const dy = pull.dy * scale;
  const endX = pull.x + dx;
  const endY = pull.y + dy;
  const left = Math.min(pull.x, endX) - radius;
  const right = Math.max(pull.x, endX) + radius;
  const top = Math.min(pull.y, endY) - radius;
  const bottom = Math.max(pull.y, endY) + radius;
  const invRadius2 = 1 / (radius * radius);
  const invBorder = 1 / Math.min(short * 0.19, radius * 0.5);
  const steps = 12;
  const sx = dx / steps;
  const sy = dy / steps;

  for (let i = 2; i < points.length; i += 4) {
    let x = points[i];
    let y = points[i + 1];
    if (x < left || x > right || y < top || y > bottom) continue;

    for (let j = 0; j < steps; j += 1) {
      const u = x - endX + sx * j;
      const v = y - endY + sy * j;
      const falloff = 1 - (u * u + v * v) * invRadius2;
      if (falloff <= 0) continue;

      const ex = Math.min(1, Math.min(x, width - x) * invBorder);
      const ey = Math.min(1, Math.min(y, height - y) * invBorder);
      const edge = ex * ex * (3 - 2 * ex) * ey * ey * (3 - 2 * ey);
      const weight = falloff * falloff * falloff * edge;
      x -= sx * weight;
      y -= sy * weight;
    }

    points[i] = x;
    points[i + 1] = y;
  }
}

/**
 * Closed-form underdamped harmonic oscillator step; unconditionally stable
 * across frame drops or background tab pauses.
 */
export function advanceJellyPull(
  pull: JellyPull,
  now: number,
  elasticity: number,
): boolean {
  const dt = Math.max(0, now - pull.time) / 1000;
  pull.time = now;
  const damping = 3.5 + 14 * (1 - elasticity / 100) ** 2;
  const stiffness = 20 ** 2;
  const omega = Math.sqrt(stiffness - damping * damping);
  const decay = Math.exp(-damping * dt);
  const cos = decay * Math.cos(omega * dt);
  const sin = (decay * Math.sin(omega * dt)) / omega;
  const { dx, dy, vx, vy } = pull;

  pull.dx = dx * cos + (vx + damping * dx) * sin;
  pull.dy = dy * cos + (vy + damping * dy) * sin;
  pull.vx = vx * cos - (stiffness * dx + damping * vx) * sin;
  pull.vy = vy * cos - (stiffness * dy + damping * vy) * sin;

  return Math.hypot(pull.dx, pull.dy, pull.vx / 20, pull.vy / 20) > 0.08;
}

function createGpuRenderer(): JellyGpuRenderer | null {
  if (typeof document === "undefined") return null;
  const surface = document.createElement("canvas");
  const gl = surface.getContext("webgl", { antialias: false, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  if (!program) return null;

  const attach = (type: number, code: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };

  attach(
    gl.VERTEX_SHADER,
    `
      attribute vec4 point;
      uniform vec2 size;
      varying highp vec2 uv;
      void main() {
        vec2 p = point.xy / size;
        gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
        uv = point.zw / size;
      }
    `,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `
      precision highp float;
      varying highp vec2 uv;
      uniform sampler2D photo;
      void main() {
        gl_FragColor = texture2D(photo, uv);
      }
    `,
  );

  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL API method, not a React hook.
  gl.useProgram(program);
  const vertexBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  const texture = gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);

  const pointLoc = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(pointLoc);
  gl.vertexAttribPointer(pointLoc, 4, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const sizeLoc = gl.getUniformLocation(program, "size");

  return {
    upload(mesh, source) {
      if (gl.isContextLost()) return false;
      surface.width = mesh.width;
      surface.height = mesh.height;
      gl.viewport(0, 0, mesh.width, mesh.height);
      gl.uniform2f(sizeLoc, mesh.width, mesh.height);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      try {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          source,
        );
      } catch {
        return false;
      }
      return !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
    },
    draw(mesh) {
      if (gl.isContextLost()) return null;
      gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STREAM_DRAW);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
      return surface;
    },
    destroy() {
      if (!gl.isContextLost()) {
        gl.deleteTexture(texture);
        gl.deleteBuffer(vertexBuffer);
        gl.deleteBuffer(indexBuffer);
        gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  };
}

function createCpuRenderer(
  mesh: JellyMesh,
  source: CanvasRenderingContext2D,
  output: CanvasRenderingContext2D,
): () => void {
  const { width, height, cols, rows, points } = mesh;
  const pixels = source.getImageData(0, 0, width, height).data;
  const frame = output.createImageData(width, height);
  const dest = frame.data;
  const stride = 4 * (cols + 1);

  return function draw() {
    dest.set(pixels);
    for (let y = 1; y < height - 1; y += 1) {
      const gy = ((y + 0.5) * rows) / height;
      const row = Math.floor(gy);
      const t = gy - row;
      for (let col = 0; col < cols; col += 1) {
        const i = row * stride + col * 4;
        const j = i + stride;
        const ax = points[i + 2] - points[i];
        const ay = points[i + 3] - points[i + 1];
        const bx = points[i + 6] - points[i + 4];
        const by = points[i + 7] - points[i + 5];
        const leftX = ax * (1 - t) + (points[j + 2] - points[j]) * t;
        const leftY = ay * (1 - t) + (points[j + 3] - points[j + 1]) * t;
        const rightX = bx * (1 - t) + (points[j + 6] - points[j + 4]) * t;
        const rightY = by * (1 - t) + (points[j + 7] - points[j + 5]) * t;
        if (!leftX && !leftY && !rightX && !rightY) continue;

        const start = Math.max(1, Math.ceil((col * width) / cols - 0.5));
        const stop = Math.min(
          width - 1,
          Math.ceil(((col + 1) * width) / cols - 0.5),
        );
        for (let x = start; x < stop; x += 1) {
          const s = ((x + 0.5) * cols) / width - col;
          const u = clamp(x + leftX + (rightX - leftX) * s, width - 1);
          const v = clamp(y + leftY + (rightY - leftY) * s, height - 1);
          const x0 = Math.min(Math.floor(u), width - 2);
          const y0 = Math.min(Math.floor(v), height - 2);
          const fx = u - x0;
          const fy = v - y0;
          const a = 4 * (x0 + y0 * width);
          const b = a + width * 4;
          const wa = pixels[a + 3] * (1 - fx) * (1 - fy);
          const wb = pixels[a + 7] * fx * (1 - fy);
          const wc = pixels[b + 3] * (1 - fx) * fy;
          const wd = pixels[b + 7] * fx * fy;
          const alpha = wa + wb + wc + wd;
          const out = 4 * (x + width * y);
          dest[out + 3] = alpha;
          if (!alpha) continue;
          for (let c = 0; c < 3; c += 1) {
            dest[out + c] =
              (pixels[a + c] * wa +
                pixels[a + 4 + c] * wb +
                pixels[b + c] * wc +
                pixels[b + 4 + c] * wd) /
              alpha;
          }
        }
      }
    }
    output.putImageData(frame, 0, 0);
  };
}

export function createJellyEngine(
  canvas: HTMLCanvasElement,
  callbacks: JellyEngineCallbacks = {},
): JellyEngine {
  const output = canvas.getContext("2d");
  if (!output) {
    throw new Error("2D canvas context unavailable");
  }

  let gpu = createGpuRenderer();
  let drawCpu: (() => void) | null = null;
  let mesh: JellyMesh | null = null;
  let original: CanvasRenderingContext2D | null = null;
  let range = DEFAULT_JELLY_OPTIONS.range;
  let elasticity = DEFAULT_JELLY_OPTIONS.elasticity;
  let held: HeldPull | null = null;
  let rebounds: JellyPull[] = [];
  let frameId: number | null = null;
  let destroyed = false;

  const copy = (image: CanvasImageSource) => {
    output.globalCompositeOperation = "copy";
    output.drawImage(image, 0, 0);
  };

  const schedule = () => {
    if (!destroyed && frameId === null) {
      frameId = requestAnimationFrame(render);
    }
  };

  const render = (now: number) => {
    frameId = null;
    if (destroyed || !mesh || !original) return;

    rebounds = rebounds.filter((pull) =>
      advanceJellyPull(pull, now, elasticity),
    );
    if (!held && rebounds.length === 0) {
      copy(original.canvas);
      callbacks.onFrame?.(now, true);
      return;
    }

    const { width, height, points } = mesh;
    const radius = Math.min(width, height) * (0.16 + range * 0.0064);
    for (let i = 0; i < points.length; i += 4) {
      points[i + 2] = points[i];
      points[i + 3] = points[i + 1];
    }

    if (held) warpJellyMesh(mesh, held, radius);
    for (const pull of rebounds) {
      warpJellyMesh(mesh, pull, radius);
    }

    const surface = gpu?.draw(mesh) ?? null;
    if (surface) {
      copy(surface);
    } else {
      gpu?.destroy();
      gpu = null;
      drawCpu ??= createCpuRenderer(mesh, original, output);
      drawCpu();
    }

    if (rebounds.length > 0 || held?.dx || held?.dy) {
      callbacks.onFrame?.(now, false);
    }
    if (rebounds.length > 0) schedule();
  };

  const releaseCapture = () => {
    if (!held) return;
    const { id } = held;
    held = null;
    if (canvas.hasPointerCapture(id)) {
      canvas.releasePointerCapture(id);
    }
  };

  const stop = () => {
    releaseCapture();
    rebounds = [];
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  };

  const reset = () => {
    stop();
    if (original) copy(original.canvas);
  };

  const setSource = (source: JellyImageSource) => {
    const { width: w, height: h } = getSourceDimensions(source);
    if (!(w > 0 && h > 0)) {
      throw new Error("图片尺寸无效");
    }

    const maxSide = gpu ? 2048 : 1024;
    const maxPixels = gpu ? 2_400_000 : 480_000;
    const scale = Math.min(
      1,
      maxSide / Math.max(w, h),
      Math.sqrt(maxPixels / (w * h)),
    );

    const snapshot = document.createElement("canvas");
    snapshot.width = Math.max(1, Math.round(w * scale));
    snapshot.height = Math.max(1, Math.round(h * scale));
    const ctx = snapshot.getContext("2d");
    if (!ctx) {
      throw new Error("无法创建离屏画布");
    }

    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, snapshot.width, snapshot.height);

    const nextMesh = createJellyMesh(snapshot.width, snapshot.height);
    if (gpu && !gpu.upload(nextMesh, snapshot)) {
      gpu.destroy();
      gpu = null;
    }
    const fallback = gpu ? null : createCpuRenderer(nextMesh, ctx, output);

    stop();
    original = ctx;
    mesh = nextMesh;
    drawCpu = fallback;
    canvas.width = nextMesh.width;
    canvas.height = nextMesh.height;
    copy(snapshot);
    return { width: nextMesh.width, height: nextMesh.height };
  };

  const setOptions = (options: Partial<JellyOptions>) => {
    if (typeof options.range === "number" && Number.isFinite(options.range)) {
      range = clamp(options.range, 100);
    }
    if (
      typeof options.elasticity === "number" &&
      Number.isFinite(options.elasticity)
    ) {
      elasticity = clamp(options.elasticity, 100);
    }
    if (held || rebounds.length > 0) schedule();
  };

  const getPointerPosition = (event: PointerEvent) => {
    if (!mesh) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: clamp(
        ((event.clientX - rect.left) * mesh.width) / rect.width,
        mesh.width,
      ),
      y: clamp(
        ((event.clientY - rect.top) * mesh.height) / rect.height,
        mesh.height,
      ),
    };
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (!mesh || held || event.button !== 0) return;
    const pos = getPointerPosition(event);
    if (!pos) return;
    event.preventDefault();
    event.stopPropagation();
    held = {
      ...pos,
      id: event.pointerId,
      time: performance.now(),
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
    };
    canvas.setPointerCapture(event.pointerId);
    callbacks.onSound?.(0);
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!held || event.pointerId !== held.id) return;
    const pos = getPointerPosition(event);
    if (!pos) return;
    const now = performance.now();
    const dt = Math.max(1, now - held.time);
    const dx = pos.x - held.x;
    const dy = pos.y - held.y;
    const mix = 1 - Math.exp(-dt / 36);
    held.vx += (((dx - held.dx) * 1000) / dt - held.vx) * mix;
    held.vy += (((dy - held.dy) * 1000) / dt - held.vy) * mix;
    held.dx = dx;
    held.dy = dy;
    held.time = now;
    schedule();
  };

  const handleRelease = (event: Event) => {
    if (!held || !mesh) return;
    if (
      "pointerId" in event &&
      typeof (event as PointerEvent).pointerId === "number" &&
      (event as PointerEvent).pointerId !== held.id
    ) {
      return;
    }
    if (event.type === "pointerup") {
      handlePointerMove(event as PointerEvent);
    }

    const pull = held;
    releaseCapture();
    const speed = Math.hypot(pull.vx, pull.vy);
    const maxSpeed = Math.min(mesh.width, mesh.height) * 2.5;
    const inertia =
      event.type === "pointerup" ? Math.min(0.5, maxSpeed / (speed || 1)) : 0;
    pull.vx *= inertia;
    pull.vy *= inertia;
    pull.time = performance.now();

    if (pull.dx || pull.dy || pull.vx || pull.vy) {
      if (event.type === "pointerup") {
        const distance =
          Math.hypot(pull.dx, pull.dy) / Math.min(mesh.width, mesh.height);
        if (distance > 0.005) {
          callbacks.onSound?.(Math.min(1, distance * 3));
        }
      }
      rebounds.unshift(pull);
      if (rebounds.length > 3) rebounds.pop();
    }
    schedule();
  };

  const handleVisibilityChange = () => {
    if (document.hidden) reset();
  };

  canvas.addEventListener("pointerdown", handlePointerDown);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handleRelease);
  window.addEventListener("pointercancel", handleRelease);
  canvas.addEventListener("lostpointercapture", handleRelease);
  window.addEventListener("blur", handleRelease);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    stop();
    canvas.removeEventListener("pointerdown", handlePointerDown);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handleRelease);
    window.removeEventListener("pointercancel", handleRelease);
    canvas.removeEventListener("lostpointercapture", handleRelease);
    window.removeEventListener("blur", handleRelease);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    gpu?.destroy();
    gpu = null;
    drawCpu = null;
    mesh = null;
    original = null;
  };

  return { setSource, setOptions, reset, destroy };
}
