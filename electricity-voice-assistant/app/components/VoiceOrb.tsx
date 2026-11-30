"use client";

import { useEffect, useRef } from "react";

export type VoiceOrbState =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "error";

type VoiceOrbProps = {
  state: VoiceOrbState;
  /** Normalized 0..1 voice energy from mic / playback */
  audioLevel?: number;
};

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform float u_audio;
uniform float u_mode; // 0 idle, 1 connecting, 2 listening, 3 speaking, 4 error
uniform vec2 u_res;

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
  vec2 uv = (v_uv - 0.5) * 2.0;
  uv.x *= u_res.x / max(u_res.y, 1.0);

  float audio = clamp(u_audio, 0.0, 1.0);
  float breath = 0.015 + 0.04 * sin(u_time * 1.4);
  float pulse =
    u_mode < 0.5 ? breath :
    u_mode < 1.5 ? 0.04 + 0.05 * sin(u_time * 3.2) :
    u_mode < 2.5 ? 0.03 + 0.12 * audio + 0.04 * sin(u_time * 5.0) :
    u_mode < 3.5 ? 0.05 + 0.22 * audio + 0.05 * sin(u_time * 7.5) :
                   0.04 + 0.06 * sin(u_time * 4.0);

  float radius = 0.62 + pulse;
  float dist = length(uv);

  // Domain-warped filaments for a particle / energy look
  float warpSpeed =
    u_mode < 0.5 ? 0.15 :
    u_mode < 1.5 ? 0.35 :
    u_mode < 2.5 ? 0.55 + audio * 0.8 :
    u_mode < 3.5 ? 0.9 + audio * 1.4 :
                   0.5;

  vec2 p = uv * (1.35 - audio * 0.25);
  float n1 = fbm(p * 2.2 + vec2(u_time * warpSpeed, -u_time * 0.2));
  float n2 = fbm(p * 3.4 - vec2(u_time * 0.25, u_time * warpSpeed * 0.7));
  float field = fbm(p * 2.8 + vec2(n1, n2) * (0.85 + audio * 0.7));

  float shell = smoothstep(radius + 0.08, radius - 0.02, dist);
  float core = smoothstep(radius * 0.55, 0.0, dist);
  float rim = smoothstep(radius + 0.02, radius - 0.01, dist)
            * (1.0 - smoothstep(radius - 0.08, radius - 0.22, dist));

  float particles = pow(field, 2.2) * shell;
  particles += pow(max(field - 0.45, 0.0), 3.0) * shell * (1.2 + audio);

  // Speckle layer
  float speck = step(0.82 - audio * 0.15, hash(floor(uv * 90.0 + u_time * 2.0)));
  particles += speck * shell * 0.35 * (0.4 + audio);

  vec3 cyan = vec3(0.2, 0.85, 1.0);
  vec3 blue = vec3(0.15, 0.4, 0.95);
  vec3 white = vec3(0.85, 0.95, 1.0);
  vec3 err = vec3(0.95, 0.35, 0.35);

  vec3 baseCol = mix(blue, cyan, field);
  if (u_mode > 3.5) baseCol = mix(err, vec3(1.0, 0.55, 0.45), field);
  if (u_mode > 2.5 && u_mode < 3.5) baseCol = mix(baseCol, white, 0.25 + audio * 0.35);

  float alpha = clamp(particles * 1.35 + rim * 0.55 + core * 0.12, 0.0, 1.0);
  alpha *= smoothstep(1.15, 0.55, dist);

  // Soft outer glow
  float glow = exp(-dist * dist * (2.8 - audio * 1.2)) * (0.22 + audio * 0.35);
  if (u_mode > 3.5) glow *= 0.9;
  vec3 col = baseCol * (0.55 + particles * 1.4) + white * rim * (0.35 + audio * 0.4);
  col += baseCol * glow;

  // Soft vignette circle crop
  float crop = smoothstep(1.05, 0.92, dist);
  outColor = vec4(col, alpha * crop + glow * crop * 0.65);
}`;

const VERT_WEBGL1 = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_WEBGL1 = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_audio;
uniform float u_mode;
uniform vec2 u_res;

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
  vec2 uv = (v_uv - 0.5) * 2.0;
  uv.x *= u_res.x / max(u_res.y, 1.0);
  float audio = clamp(u_audio, 0.0, 1.0);
  float breath = 0.015 + 0.04 * sin(u_time * 1.4);
  float pulse =
    u_mode < 0.5 ? breath :
    u_mode < 1.5 ? 0.04 + 0.05 * sin(u_time * 3.2) :
    u_mode < 2.5 ? 0.03 + 0.12 * audio + 0.04 * sin(u_time * 5.0) :
    u_mode < 3.5 ? 0.05 + 0.22 * audio + 0.05 * sin(u_time * 7.5) :
                   0.04 + 0.06 * sin(u_time * 4.0);
  float radius = 0.62 + pulse;
  float dist = length(uv);
  float warpSpeed =
    u_mode < 0.5 ? 0.15 :
    u_mode < 1.5 ? 0.35 :
    u_mode < 2.5 ? 0.55 + audio * 0.8 :
    u_mode < 3.5 ? 0.9 + audio * 1.4 :
                   0.5;
  vec2 p = uv * (1.35 - audio * 0.25);
  float n1 = fbm(p * 2.2 + vec2(u_time * warpSpeed, -u_time * 0.2));
  float n2 = fbm(p * 3.4 - vec2(u_time * 0.25, u_time * warpSpeed * 0.7));
  float field = fbm(p * 2.8 + vec2(n1, n2) * (0.85 + audio * 0.7));
  float shell = smoothstep(radius + 0.08, radius - 0.02, dist);
  float core = smoothstep(radius * 0.55, 0.0, dist);
  float rim = smoothstep(radius + 0.02, radius - 0.01, dist)
            * (1.0 - smoothstep(radius - 0.08, radius - 0.22, dist));
  float particles = pow(field, 2.2) * shell;
  particles += pow(max(field - 0.45, 0.0), 3.0) * shell * (1.2 + audio);
  float speck = step(0.82 - audio * 0.15, hash(floor(uv * 90.0 + u_time * 2.0)));
  particles += speck * shell * 0.35 * (0.4 + audio);
  vec3 cyan = vec3(0.2, 0.85, 1.0);
  vec3 blue = vec3(0.15, 0.4, 0.95);
  vec3 white = vec3(0.85, 0.95, 1.0);
  vec3 err = vec3(0.95, 0.35, 0.35);
  vec3 baseCol = mix(blue, cyan, field);
  if (u_mode > 3.5) baseCol = mix(err, vec3(1.0, 0.55, 0.45), field);
  if (u_mode > 2.5 && u_mode < 3.5) baseCol = mix(baseCol, white, 0.25 + audio * 0.35);
  float alpha = clamp(particles * 1.35 + rim * 0.55 + core * 0.12, 0.0, 1.0);
  alpha *= smoothstep(1.15, 0.55, dist);
  float glow = exp(-dist * dist * (2.8 - audio * 1.2)) * (0.22 + audio * 0.35);
  vec3 col = baseCol * (0.55 + particles * 1.4) + white * rim * (0.35 + audio * 0.4);
  col += baseCol * glow;
  float crop = smoothstep(1.05, 0.92, dist);
  gl_FragColor = vec4(col, alpha * crop + glow * crop * 0.65);
}`;

function modeFromState(state: VoiceOrbState): number {
  switch (state) {
    case "connecting":
      return 1;
    case "listening":
      return 2;
    case "speaking":
      return 3;
    case "error":
      return 4;
    default:
      return 0;
  }
}

function compile(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function VoiceOrb({ state, audioLevel = 0 }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const audioRef = useRef(audioLevel);
  const smoothAudioRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl2 = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });
    const gl1 = !gl2
      ? canvas.getContext("webgl", {
          alpha: true,
          antialias: true,
          premultipliedAlpha: false,
        })
      : null;
    const gl = gl2 ?? gl1;
    if (!gl) return;

    const isWebGL2 = Boolean(gl2);
    const vertSrc = isWebGL2 ? VERT : VERT_WEBGL1;
    const fragSrc = isWebGL2 ? FRAG : FRAG_WEBGL1;

    const vs = compile(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, "u_time");
    const uAudio = gl.getUniformLocation(program, "u_audio");
    const uMode = gl.getUniformLocation(program, "u_mode");
    const uRes = gl.getUniformLocation(program, "u_res");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let frame = 0;
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const css = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(css.width * dpr));
      const h = Math.max(1, Math.floor(css.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now: number) => {
      resize();

      const target = Math.min(1, Math.max(0, audioRef.current));
      // Smooth attack / release so the orb breathes with voice instead of jittering.
      const follow = target > smoothAudioRef.current ? 0.35 : 0.12;
      smoothAudioRef.current += (target - smoothAudioRef.current) * follow;

      // Idle / connecting still get a tiny synthetic shimmer when quiet.
      const mode = modeFromState(stateRef.current);
      let level = smoothAudioRef.current;
      if (level < 0.04) {
        if (mode === 2) level = 0.08 + 0.04 * Math.sin(now * 0.008);
        else if (mode === 3) level = 0.12 + 0.06 * Math.sin(now * 0.01);
        else if (mode === 1) level = 0.06 + 0.03 * Math.sin(now * 0.006);
      }

      const t = reduceMotion ? 0 : (now - start) / 1000;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uAudio, level);
      gl.uniform1f(uMode, mode);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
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
