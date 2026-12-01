import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ShaderMount,
  getShaderColorFromString,
  type PaperShaderElement,
} from '@paper-design/shaders-react'

/**
 * 融合 paper-design/shaders 的 MeshGradient 流动色彩源码 + 自写涟漪高度场折射。
 * 点击产生真实水波：波纹从落点扩散，法线偏移采样 UV 形成折射，并叠加高光。
 * 参考：github.com/paper-design/shaders (MeshGradient)、liquid-ripple 的高度场/折射算法。
 */
const fragmentShader = `#version 300 es
precision highp float;

uniform float u_time;
uniform vec4 u_colors[10];
uniform float u_colorsCount;
uniform float u_distortion;
uniform float u_swirl;
uniform float u_grainMixer;
uniform float u_grainOverlay;

// 涟漪：每个 = (归一化x, 归一化y, 起始时钟, 强度)
uniform vec4 u_ripples[8];
uniform vec2 u_resolution;

in vec2 v_objectUV;
out vec4 fragColor;

#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846

vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}
float hash21(vec2 p) {
  p = fract(p * vec2(0.3183099, 0.3678794)) + 0.1;
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}
float valueNoise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec2 getPosition(int i, float t) {
  float a = float(i) * .37;
  float b = .6 + fract(float(i) / 3.) * .9;
  float c = .8 + fract(float(i + 1.) / 4.);
  return .5 + .5 * vec2(sin(t * b + a), cos(t * c + a * 1.5));
}

// 涟漪高度场，同时输出法线
float rippleField(vec2 uv, out vec2 normal) {
  float h = 0.0;
  normal = vec2(0.0);
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  for (int i = 0; i < 8; i++) {
    vec4 r = u_ripples[i];
    if (r.w <= 0.0) continue;
    float age = u_time - r.z;
    if (age < 0.0 || age > 5.0) continue;
    vec2 d = uv - r.xy;
    d.x *= aspect;
    float dist = length(d);
    float radius = age * 0.38;                 // 扩散半径
    float phase = (dist - radius) * 42.0;      // 波数
    float envelope = exp(-dist * 2.6) * exp(-age * 0.9);
    float ring = smoothstep(radius + 0.20, radius - 0.03, dist);
    float amp = sin(phase) * envelope * ring * r.w;
    h += amp;
    if (dist > 1e-4) {
      normal += (d / dist) * cos(phase) * envelope * ring * r.w;
    }
  }
  return h;
}

void main() {
  vec2 baseUV = v_objectUV + .5;

  vec2 rippleNormal;
  float rippleH = rippleField(baseUV, rippleNormal);
  // 折射：用法线偏移采样坐标；高度对亮度产生轻微调制
  vec2 uv = baseUV + rippleNormal * 0.028 + vec2(rippleH) * 0.006;
  vec2 grainUV = uv * 1000.;

  float mixerGrain = 0.;
  if (u_grainMixer > 0.) {
    mixerGrain = .4 * u_grainMixer * (valueNoise(grainUV) - .5);
  }

  const float firstFrameOffset = 41.5;
  float t = .5 * (u_time + firstFrameOffset);

  float radius = smoothstep(0., 1., length(uv - .5));
  float center = 1. - radius;
  for (float i = 1.; i <= 2.; i++) {
    uv.x += u_distortion * center / i * sin(t + i * .4 * smoothstep(.0, 1., uv.y)) * cos(.2 * t + i * 2.4 * smoothstep(.0, 1., uv.y));
    uv.y += u_distortion * center / i * cos(t + i * 2. * smoothstep(.0, 1., uv.x));
  }

  // 整体缓慢涌动，像水面呼吸
  uv.x += 0.010 * sin(t * 0.65 + uv.y * 7.0);
  uv.y += 0.008 * cos(t * 0.55 + uv.x * 6.0);

  vec2 uvRotated = uv - vec2(.5);
  float angle = 3. * u_swirl * radius;
  uvRotated = rotate(uvRotated, -angle) + vec2(.5);

  vec3 color = vec3(0.);
  float opacity = 0.;
  float totalWeight = 0.;
  for (int i = 0; i < 10; i++) {
    if (i >= int(u_colorsCount)) break;
    vec2 pos = getPosition(i, t) + mixerGrain;
    vec3 colorFraction = u_colors[i].rgb * u_colors[i].a;
    float opacityFraction = u_colors[i].a;
    float dist = length(uvRotated - pos);
    dist = pow(dist, 3.5);
    float weight = 1. / (dist + 1e-3);
    color += colorFraction * weight;
    opacity += opacityFraction * weight;
    totalWeight += weight;
  }
  color /= max(1e-4, totalWeight);
  opacity /= max(1e-4, totalWeight);

  // 涟漪高光与焦散感
  float spec = max(0.0, dot(normalize(vec3(rippleNormal, 1.0)), normalize(vec3(0.35, -0.55, 0.9))));
  spec = pow(spec, 16.0);
  float edge = clamp(length(rippleNormal), 0.0, 1.5);
  color += vec3(1.0, 0.99, 1.0) * (spec * 0.6 + edge * 0.14);

  if (u_grainOverlay > 0.) {
    float grainOverlay = valueNoise(rotate(grainUV, 1.) + vec2(3.));
    grainOverlay = mix(grainOverlay, valueNoise(rotate(grainUV, 2.) + vec2(-1.)), .5);
    float grainOverlayV = pow(grainOverlay, 1.3) * 2. - 1.;
    vec3 grainOverlayColor = vec3(step(0., grainOverlayV));
    float s = pow(u_grainOverlay * abs(grainOverlayV), .8);
    color = mix(color, grainOverlayColor, .15 * s);
  }
  opacity = clamp(opacity, 0., 1.);
  fragColor = vec4(color, opacity);
}
`

export interface LivingWaterHandle {
  drop: (clientX: number, clientY: number) => void
}

interface Ripple {
  x: number
  y: number
  time: number
  strength: number
}

const COLORS = ['#f6b8cf', '#a9c4fd', '#8fe6d2', '#f7d79b', '#cdb0f2', '#a7d9f7']
const MAX_RIPPLES = 8
const SPEED = 0.18

interface Props {
  onReady?: (handle: LivingWaterHandle) => void
}

export default function LivingWater({ onReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const shaderRef = useRef<PaperShaderElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [ripples, setRipples] = useState<Ripple[]>(() =>
    Array.from({ length: MAX_RIPPLES }, () => ({ x: 0, y: 0, time: -100, strength: 0 })),
  )

  // 显式把宿主尺寸交给 ShaderMount，避免 canvas 停留在默认 300×150
  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const currentClock = useCallback(() => {
    const mount = shaderRef.current?.paperShaderMount
    return mount ? mount.getCurrentFrame() * 1e-3 : 0
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const clock = currentClock()
      setRipples((prev) => {
        let changed = false
        const next = prev.map((r) => {
          if (r.strength > 0 && clock - r.time > 5) {
            changed = true
            return { ...r, strength: 0 }
          }
          return r
        })
        return changed ? next : prev
      })
    }, 700)
    return () => window.clearInterval(timer)
  }, [currentClock])

  useEffect(() => {
    onReady?.({
      drop(clientX, clientY) {
        const el = hostRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const x = (clientX - rect.left) / rect.width
        const y = 1 - (clientY - rect.top) / rect.height // UV 原点在左下
        const clock = currentClock()
        setRipples((prev) => {
          // 找强度最低/最旧的槽位覆盖
          let idx = 0
          let worst = Infinity
          prev.forEach((r, i) => {
            const score = r.strength * 10 + r.time
            if (score < worst) {
              worst = score
              idx = i
            }
          })
          const next = [...prev]
          next[idx] = { x, y, time: clock, strength: 1 }
          return next
        })
      },
    })
  }, [onReady, currentClock])

  const colors = COLORS.map((c) => getShaderColorFromString(c))
  const rippleUniform = ripples.map((r) => [r.x, r.y, r.time, r.strength])

  return (
    <div ref={hostRef} className="living-water" style={{ position: 'absolute', inset: 0 }}>
      <ShaderMount
        ref={shaderRef}
        width={size.w || '100%'}
        height={size.h || '100%'}
        fragmentShader={fragmentShader}
        uniforms={{
          u_colors: colors,
          u_colorsCount: COLORS.length,
          u_distortion: 0.95,
          u_swirl: 0.5,
          u_grainMixer: 0.3,
          u_grainOverlay: 0.1,
          u_ripples: rippleUniform,
        }}
        style={{ width: '100%', height: '100%' }}
        speed={SPEED}
      />
    </div>
  )
}
