import * as THREE from "three"

const FULLSCREEN = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`

/**
 * Серпанок: кроки вздовж погляду з маскою лампи й тінню від тіла. Карта тіней r160 тримає глибину
 * запакованою в RGBA. Один виклик додає один прохід до середнього: rgb сцени окремо від світла в серпанку (a).
 */
const MARCH = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tScene, tDepth, tShadow, tGobo, tPrevious;
uniform highp sampler3D tNoise;
uniform mat4 inverseView, view, lampMatrix;
uniform vec3 eye, lamp, axis, color, low;
uniform float steps, volume, density, aspect, weight, seed, lensGlow;

vec3 worldAt(vec2 uv, float depth) {
  vec4 p = inverseView * vec4(vec3(uv, depth) * 2. - 1., 1.);
  return p.xyz / p.w;
}

void main() {
  vec3 surface = min(texture2D(tScene, vUv).rgb, vec3(24.));
  float depth = texture2D(tDepth, vUv).r;
  float sum = 0.;
  // У густому серпанку світло розсіюється повторно й заповнює проміжки між променями.
  float mist = clamp((density - 1.) * .14, 0., .25);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + seed * .61803399);

  if (volume > 0.) {
    vec3 ray = worldAt(vUv, depth) - eye;
    float len = min(length(ray), 24.);
    ray = normalize(ray);
    vec3 a = (low - eye) / ray, b = (vec3(3.25, 4., 7.2) - eye) / ray;
    vec3 near = min(a, b), far = max(a, b);
    float t0 = max(0., max(near.x, max(near.y, near.z)));
    float t1 = min(len, min(far.x, min(far.y, far.z)));
    if (t1 > t0) {
      // Рівнокутова вибірка навколо лампи: більше кроків там, де світло найяскравіше.
      float tc = dot(lamp - eye, ray), h = max(length(eye + ray * tc - lamp), .02);
      float from = atan((t0 - tc) / h), to = atan((t1 - tc) / h);
      for (float i = 0.; i < 160.; i++) {
        if (i >= steps) break;
        float t = tc + h * tan(mix(from, to, (i + jitter) / steps));
        vec3 p = eye + ray * t, q = p - lamp;
        vec4 projected = lampMatrix * vec4(p, 1.);
        if (projected.w <= .05) continue;
        vec3 u = projected.xyz / projected.w;
        vec2 edge = u.xy - .5;
        float r = dot(edge, edge) * 4.;
        if (r > 1.) continue;
        float mask = texture2D(tGobo, u.xy).r * smoothstep(1., .8, r);
        if (mask > .01 && u.z >= 0.) mask *= step(u.z - .0006, unpackRGBAToDepth(texture2D(tShadow, u.xy)));
        mask = max(mask, mist);
        if (mask < .01) continue;
        float forward = .35 + .65 * pow(.5 + .5 * dot(normalize(q), -ray), 3.);
        float cloud = texture(tNoise, p * vec3(.32, .5, .32)).r * .65 + texture(tNoise, p * vec3(.85, 1.3, .85) + .37).r * .35;
        float drift = mix(1., .25 + 1.5 * cloud, clamp(density * .36, 0., .8));
        sum += mask * forward * drift * exp(-.55 * length(q));
      }
      sum *= (to - from) / (steps * h) * volume;
    }
  }

  // Відблиск, якщо лампу видно в об'єктив.
  if (lensGlow > 0.) {
    vec4 clip = view * vec4(lamp, 1.);
    vec2 center = clip.xy / clip.w * .5 + .5;
    float seen = 0.;
    for (int i = 0; i < 16; i++) {
      float k = float(i) * 2.4;
      vec2 offset = vec2(cos(k), sin(k) * aspect) * sqrt(float(i) / 16.) * .09 / clip.w;
      seen += step(clip.z / clip.w * .5 + .5 - .0004, texture2D(tDepth, center + offset).r) / 16.;
    }
    vec2 d = (vUv - center) * vec2(aspect, 1.);
    if (clip.w > 0.) surface += color * lensGlow * seen * max(0., dot(axis, normalize(eye - lamp))) * .0016 / (dot(d, d) + .0012);
  }

  gl_FragColor = mix(texture2D(tPrevious, vUv), vec4(surface, sum), weight);
}`

/** Збирає кадр: сцена плюс серпанок, перехід від попереднього вигляду, плівкова крива. */
const PRESENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tFrame, tFrom;
uniform vec3 color;
uniform float density, exposure, blend;
uniform bool raw;

vec3 aces(vec3 x) {
  return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.);
}

void main() {
  vec4 frame = texture2D(tFrame, vUv);
  float s = frame.a * sqrt(max(density, 1.));
  vec3 light = frame.rgb + color * (s * s / (s + .28)) * density;
  light *= exposure;
  if (blend < 1.) light = mix(texture2D(tFrom, vUv).rgb, light, blend);
  if (raw) {
    gl_FragColor = vec4(light, 1.);
    return;
  }
  vec3 c = aces(light);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  gl_FragColor = vec4(c + (grain - .5) / 255., 1.);
}`

function floatTarget(width: number, height: number, depth = false) {
  return new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    depthBuffer: depth,
    depthTexture: depth ? new THREE.DepthTexture(width, height, THREE.UnsignedIntType) : undefined,
  })
}

/** Буфери одного полотна. Для знімка беремо окремі, щоб не чіпати живий кадр. */
export class FrameBuffers {
  readonly scene: THREE.WebGLRenderTarget
  private accumulated: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  passes = 0

  constructor(
    public width: number,
    public height: number,
  ) {
    this.scene = floatTarget(width, height, true)
    this.accumulated = [floatTarget(width, height), floatTarget(width, height)]
  }

  get frame() {
    return this.accumulated[0]
  }

  get spare() {
    return this.accumulated[1]
  }

  swap() {
    this.accumulated.reverse()
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.scene.setSize(width, height)
    for (const target of this.accumulated) target.setSize(width, height)
    this.passes = 0
  }

  dispose() {
    this.scene.depthTexture?.dispose()
    this.scene.dispose()
    for (const target of this.accumulated) target.dispose()
  }
}

export interface PassInput {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  spot: THREE.SpotLight
  gobo: THREE.Texture
  steps: number
  volume: number
  density: number
  lensGlow: number
  low: THREE.Vector3
}

export interface PresentInput {
  color: THREE.Color
  density: number
  exposure: number
}

function noiseVolume(): THREE.Data3DTexture {
  const size = 32
  let seed = 5
  const data = new Uint8Array(size ** 3)
  for (let i = 0; i < data.length; i++) data[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647) * 255
  // Два розмиття роблять із шуму м'які хмари, ще зациклені по краях.
  const wrap = (v: number) => (v + size) % size
  for (let pass = 0; pass < 2; pass++) {
    const source = data.slice()
    for (let z = 0; z < size; z++)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const at = (i: number, j: number, k: number) => source[wrap(i) + size * (wrap(j) + size * wrap(k))]
          const around =
            at(x - 1, y, z) + at(x + 1, y, z) + at(x, y - 1, z) + at(x, y + 1, z) + at(x, y, z - 1) + at(x, y, z + 1)
          const value = (at(x, y, z) * 2 + around) / 8
          data[x + size * (y + size * z)] = Math.min(255, Math.max(0, 128 + (value - 128) * 1.9))
        }
  }
  const texture = new THREE.Data3DTexture(data, size, size, size)
  texture.format = THREE.RedFormat
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

export class Pipeline {
  private readonly noise = noiseVolume()
  private readonly march = new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN,
    fragmentShader: MARCH,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tDepth: { value: null },
      tShadow: { value: null },
      tGobo: { value: null },
      tPrevious: { value: null },
      tNoise: { value: this.noise },
      inverseView: { value: new THREE.Matrix4() },
      view: { value: new THREE.Matrix4() },
      lampMatrix: { value: new THREE.Matrix4() },
      eye: { value: new THREE.Vector3() },
      lamp: { value: new THREE.Vector3() },
      axis: { value: new THREE.Vector3() },
      low: { value: new THREE.Vector3() },
      color: { value: new THREE.Color() },
      steps: { value: 24 },
      volume: { value: 1 },
      density: { value: 1 },
      aspect: { value: 1 },
      weight: { value: 1 },
      seed: { value: 0 },
      lensGlow: { value: 0 },
    },
  })
  private readonly output = new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN,
    fragmentShader: PRESENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tFrame: { value: null },
      tFrom: { value: null },
      color: { value: new THREE.Color() },
      density: { value: 1 },
      exposure: { value: 1 },
      blend: { value: 1 },
      raw: { value: false },
    },
  })
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.march)
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false
  }

  /** Один прохід: сцена з поточною лампою, серпанок і додавання до середнього. */
  accumulate(buffers: FrameBuffers, input: PassInput) {
    const { renderer } = this
    const { camera, spot } = input
    renderer.setRenderTarget(buffers.scene)
    renderer.render(input.scene, camera)

    const u = this.march.uniforms
    u.tScene.value = buffers.scene.texture
    u.tDepth.value = buffers.scene.depthTexture
    u.tShadow.value = spot.shadow.map?.texture ?? null
    u.tGobo.value = input.gobo
    u.tPrevious.value = buffers.frame.texture
    u.lampMatrix.value.copy(spot.shadow.matrix)
    u.view.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    u.inverseView.value.copy(u.view.value).invert()
    u.eye.value.copy(camera.position)
    u.lamp.value.copy(spot.position)
    u.axis.value.copy(spot.target.position).sub(spot.position).normalize()
    u.low.value.copy(input.low)
    u.color.value.copy(spot.color)
    u.steps.value = input.steps
    u.volume.value = input.density > 0 ? input.volume : 0
    u.density.value = input.density
    u.aspect.value = buffers.width / buffers.height
    u.weight.value = 1 / (buffers.passes + 1)
    u.seed.value = buffers.passes
    u.lensGlow.value = input.lensGlow
    this.quad.material = this.march
    renderer.setRenderTarget(buffers.spare)
    renderer.render(this.quad, this.flat)
    renderer.setRenderTarget(null)
    buffers.swap()
    buffers.passes++
  }

  /** target null: на полотно. raw: лінійне світло без кривої, щоб від нього почати наступний перехід. */
  present(
    buffers: FrameBuffers,
    from: THREE.WebGLRenderTarget | null,
    blend: number,
    input: PresentInput,
    target: THREE.WebGLRenderTarget | null = null,
    raw = false,
  ) {
    const u = this.output.uniforms
    u.tFrame.value = buffers.frame.texture
    u.tFrom.value = from?.texture ?? null
    u.color.value.copy(input.color)
    u.density.value = input.density
    u.exposure.value = input.exposure
    u.blend.value = from ? blend : 1
    u.raw.value = raw
    this.quad.material = this.output
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.quad, this.flat)
    this.renderer.setRenderTarget(null)
  }

  createSnapshot(width: number, height: number) {
    return floatTarget(width, height)
  }

  dispose() {
    this.noise.dispose()
    this.march.dispose()
    this.output.dispose()
    this.quad.geometry.dispose()
  }
}
