"use client";

import { useEffect, useRef, type MutableRefObject } from "react";

export type OrbVisualState =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "error";

type VoiceOrbProps = {
  state: OrbVisualState;
  /** Live voice energy 0..1 — read each frame from Sarvam audioLevelCallback */
  voiceLevelRef?: MutableRefObject<number>;
};

const STATE_CODE: Record<OrbVisualState, number> = {
  idle: 0,
  connecting: 1,
  listening: 2,
  speaking: 3,
  error: 4,
};

const VERT = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_level;
uniform float u_state;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  float t = u_time;
  float level = clamp(u_level, 0.0, 1.0);

  float breath = 0.015 * sin(t * 1.3);
  float pulse = breath + level * (0.08 + 0.12 * sin(t * 10.0 + level * 6.0));
  float radius = 0.34 + pulse;

  vec2 p = uv;
  float ang = atan(p.y, p.x);
  float swirl = t * (0.15 + level * 1.4);
  if (u_state > 2.5) swirl *= 1.35;
  if (u_state > 1.5 && u_state < 2.5) swirl *= 1.15;

  float n = fbm(vec2(ang * 1.8 + swirl, length(p) * 3.2 - t * (0.4 + level * 2.2)));
  float warp = (n - 0.5) * (0.045 + level * 0.12);
  float dist = length(p) + warp;

  float shell = smoothstep(radius + 0.045, radius - 0.01, dist);
  float core = smoothstep(radius * 0.72, 0.0, dist);
  float rim = smoothstep(radius + 0.02, radius - 0.01, dist)
            * smoothstep(radius - 0.08, radius - 0.01, dist);

  // Particle-like stipple field inside the sphere
  float dots = 0.0;
  for (float i = 0.0; i < 4.0; i++) {
    float scale = 18.0 + i * 11.0 + level * 10.0;
    vec2 gp = p * scale + vec2(swirl * (0.4 + i * 0.2), -t * (0.2 + i * 0.15));
    vec2 cell = fract(gp) - 0.5;
    float id = hash(floor(gp));
    float d = length(cell);
    float spark = smoothstep(0.22, 0.02, d) * step(0.55 - level * 0.25, id);
    dots += spark * (0.35 + 0.65 * id);
  }
  dots *= shell;

  vec3 cyan = vec3(0.15, 0.78, 0.95);
  vec3 blue = vec3(0.18, 0.42, 0.98);
  vec3 white = vec3(0.85, 0.97, 1.0);
  vec3 err = vec3(0.95, 0.35, 0.38);

  vec3 base = mix(blue, cyan, n);
  if (u_state > 3.5) {
    base = mix(err, vec3(1.0, 0.55, 0.45), n);
  } else if (u_state > 2.5) {
    base = mix(cyan, white, 0.35 + level * 0.45);
  }

  float glow = exp(-3.2 * max(dist - radius * 0.2, 0.0)) * (0.35 + level * 0.55);
  float haze = exp(-1.4 * max(dist - radius, 0.0)) * (0.18 + level * 0.25);

  vec3 col = base * (0.25 + core * 0.55);
  col += cyan * dots * (0.55 + level * 0.9);
  col += white * rim * (0.45 + level * 0.7);
  col += base * glow;
  col += cyan * haze;

  // Soft circular alpha mask
  float alpha = clamp(shell * 0.95 + glow * 0.65 + haze * 0.4 + dots * 0.35, 0.0, 1.0);
  alpha *= smoothstep(0.62, 0.38, length(uv));

  gl_FragColor = vec4(col, alpha);
}
`;

function createShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function VoiceOrb({ state, voiceLevelRef }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const smoothLevelRef = useRef(0);
  const externalLevelRef = useRef(voiceLevelRef);
  externalLevelRef.current = voiceLevelRef;

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const vert = createShader(gl, gl.VERTEX_SHADER, VERT);
    const frag = createShader(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vert || !frag) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uLevel = gl.getUniformLocation(program, "u_level");
    const uState = gl.getUniformLocation(program, "u_state");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let frame = 0;
    let start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const css = canvas.clientWidth || 320;
      canvas.width = Math.floor(css * dpr);
      canvas.height = Math.floor(css * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const visual = stateRef.current;
      const raw = externalLevelRef.current?.current ?? 0;
      const target = Math.min(1, Math.max(0, raw));
      // Fast attack, slower release so the orb breathes with speech.
      const ease = target > smoothLevelRef.current ? 0.35 : 0.08;
      smoothLevelRef.current += (target - smoothLevelRef.current) * ease;

      // Ambient motion when active but quiet.
      let ambient = 0;
      if (visual === "listening") ambient = 0.12;
      else if (visual === "speaking") ambient = 0.18;
      else if (visual === "connecting") ambient = 0.1 + 0.05 * Math.sin(now * 0.006);
      else if (visual === "error") ambient = 0.08;
      else ambient = 0.03;

      const level = Math.max(smoothLevelRef.current, ambient);
      const time = reduceMotion ? 0 : (now - start) * 0.001;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uLevel, level);
      gl.uniform1f(uState, STATE_CODE[visual]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-[min(68vw,280px)] w-[min(68vw,280px)] sm:h-[320px] sm:w-[320px] md:h-[360px] md:w-[360px]"
      role="img"
      aria-label={`Voice assistant orb, ${state}`}
    />
  );
}
