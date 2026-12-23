import * as THREE from "three"
import { StageUnsupportedError, type SceneState, type StageEngine, type StageEngineOptions, type StageView } from "../types"
import { PoseLibrary } from "./figure"
import { GoboLibrary } from "./gobos"
import { CAMERA_Y, CAMERA_Z, FRAMING, POLE_Z } from "./layout"
import { COLOR_GAIN, HAZE_DENSITY, LIGHT_COLORS, lampsFor, type Lamp } from "./lights"
import { FrameBuffers, Pipeline, type PresentInput } from "./pipeline"
import { Studio } from "./studio"

const FADE_MS = 500
const FULL_PASSES = 24
const STILL_PASSES = 48
const RESTORE_WAIT_MS = 4000
const FRAME_ASPECT = 9 / 16

interface Look {
  state: SceneState
  view: StageView
  lamps: Lamp[]
  color: THREE.Color
  gain: number
  present: PresentInput
}

function lookFor(state: SceneState, view: StageView): Look {
  const color = new THREE.Color(...LIGHT_COLORS[state.color])
  return {
    state,
    view,
    lamps: lampsFor(state),
    color,
    gain: COLOR_GAIN[state.color],
    present: {
      color: color.clone().multiplyScalar(COLOR_GAIN[state.color]),
      density: HAZE_DENSITY[state.haze],
      exposure: view === "studio" ? 0.9 : 1.15,
    },
  }
}

/** Рівномірні точки в крузі та в пікселі: кожен наступний прохід заповнює прогалину. */
function diskPoint(i: number): [number, number] {
  const radius = Math.sqrt((i * 0.7548777 + 0.5) % 1)
  const angle = i * 2.3999632
  return [Math.cos(angle) * radius, Math.sin(angle) * radius]
}

class Engine implements StageEngine {
  private readonly renderer: THREE.WebGLRenderer
  private readonly pipeline: Pipeline
  private readonly studio: Studio
  private readonly gobos = new GoboLibrary()
  private readonly poses = new PoseLibrary()
  private readonly frameCamera = new THREE.PerspectiveCamera(54.4, FRAME_ASPECT, 0.05, 40)
  private readonly roomCamera = new THREE.PerspectiveCamera(38, 1, 0.05, 60)
  private readonly low = new THREE.Vector3()
  private readonly observer: ResizeObserver
  private readonly canvas: HTMLCanvasElement
  private readonly pixelLimit: number

  private buffers: FrameBuffers | null = null
  private from: THREE.WebGLRenderTarget | null = null
  private spareSnapshot: THREE.WebGLRenderTarget | null = null
  private wanted: Look
  private shown: Look | null = null
  private fadeStart = 0
  private fading = false
  private frameRequest = 0
  private orbiting = false
  private azimuth = 0.5
  private polar = 1.27
  private pointer: { id: number; x: number; y: number } | null = null
  private lostTimer: ReturnType<typeof setTimeout> | undefined
  private lost = false
  private disposed = false

  constructor(private readonly options: StageEngineOptions) {
    const { canvas } = options
    this.canvas = canvas
    const context = canvas.getContext("webgl2", {
      antialias: false,
      alpha: true,
      depth: false,
      powerPreference: "high-performance",
    })
    if (!context) throw new StageUnsupportedError()
    this.renderer = new THREE.WebGLRenderer({ canvas, context })
    this.renderer.setPixelRatio(1)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.pipeline = new Pipeline(this.renderer)
    this.studio = new Studio(this.renderer)
    this.pixelLimit = window.matchMedia("(pointer: coarse)").matches ? 1_000_000 : 1_900_000
    this.wanted = lookFor(options.state, options.view)

    canvas.addEventListener("webglcontextlost", this.handleLost)
    canvas.addEventListener("webglcontextrestored", this.handleRestored)
    canvas.addEventListener("pointerdown", this.handleDown)
    canvas.addEventListener("pointermove", this.handleMove)
    canvas.addEventListener("pointerup", this.handleUp)
    canvas.addEventListener("pointercancel", this.handleUp)
    this.observer = new ResizeObserver(this.handleResize)
    this.observer.observe(canvas)
    this.applyGestures()
    this.change(this.wanted)
  }

  setState(state: SceneState) {
    if (this.disposed) return
    this.change(lookFor(state, this.wanted.view))
  }

  setView(view: StageView) {
    if (this.disposed || view === this.wanted.view) return
    this.change(lookFor(this.wanted.state, view))
    this.applyGestures()
  }

  orbitBy(azimuth: number, polar: number) {
    if (this.disposed || this.wanted.view !== "studio") return
    this.azimuth = THREE.MathUtils.clamp(this.azimuth + azimuth, -1.35, 1.35)
    this.polar = THREE.MathUtils.clamp(this.polar + polar, 0.12, 1.5)
    if (this.shown?.view !== "studio") return
    this.orbiting = true
    this.request()
  }

  async renderStill(state: SceneState, width: number, height: number): Promise<Blob> {
    await this.poses.load(state.apparatus)
    if (this.disposed || this.lost) throw new Error("Stage engine is not available")
    const look = lookFor(state, "frame")
    const buffers = new FrameBuffers(width, height)
    const result = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false })
    const pixels = new Uint8Array(width * height * 4)
    try {
      this.arrange(look)
      for (let i = 0; i < STILL_PASSES; i++) this.pass(buffers, look, 32)
      this.pipeline.present(buffers, null, 1, look.present, result)
      this.renderer.readRenderTargetPixels(result, 0, 0, width, height, pixels)
    } finally {
      buffers.dispose()
      result.dispose()
      if (this.shown) this.arrange(this.shown)
    }
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const image = new ImageData(width, height)
    // WebGL рахує рядки знизу.
    for (let y = 0; y < height; y++)
      image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4)
    canvas.getContext("2d")!.putImageData(image, 0, 0)
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the frame"))), "image/webp", 0.86)
    })
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frameRequest)
    clearTimeout(this.lostTimer)
    this.observer.disconnect()
    const { canvas } = this
    canvas.removeEventListener("webglcontextlost", this.handleLost)
    canvas.removeEventListener("webglcontextrestored", this.handleRestored)
    canvas.removeEventListener("pointerdown", this.handleDown)
    canvas.removeEventListener("pointermove", this.handleMove)
    canvas.removeEventListener("pointerup", this.handleUp)
    canvas.removeEventListener("pointercancel", this.handleUp)
    this.poses.dispose()
    this.gobos.dispose()
    this.studio.dispose()
    this.pipeline.dispose()
    this.buffers?.dispose()
    this.from?.dispose()
    this.spareSnapshot?.dispose()
    this.renderer.dispose()
    if (!this.lost) this.renderer.forceContextLoss()
  }

  /** Новий вигляд чекає на позу; до того на полотні лишається попередній. */
  private change(look: Look) {
    this.wanted = look
    this.poses.load(look.state.apparatus).then(
      () => {
        if (!this.disposed && this.wanted === look) this.request()
      },
      () => {
        // Поза не завантажилась: лишаємо попередню сцену, наступний вибір спробує знову.
      },
    )
  }

  private request() {
    if (!this.frameRequest && !this.lost && !this.disposed) this.frameRequest = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frameRequest = 0
    const { buffers } = this
    if (!buffers) return
    if (this.shown !== this.wanted && this.poses.get(this.wanted.state.apparatus)) this.startLook(buffers, now)
    const look = this.shown
    if (!look) return

    const cycle = look.lamps.length
    const goal = Math.ceil(FULL_PASSES / cycle) * cycle
    if (this.orbiting) {
      buffers.passes = 0
      this.placeRoomCamera()
      for (let i = 0; i < cycle; i++) this.pass(buffers, look, 14)
      this.orbiting = false
    } else if (!this.fading && buffers.passes < goal) {
      for (let i = 0; i < cycle; i++) this.pass(buffers, look, 26)
    }

    let blend = 1
    if (this.fading) {
      const t = Math.min(1, (now - this.fadeStart) / FADE_MS)
      blend = t * t * (3 - 2 * t)
      if (t === 1) this.fading = false
    }
    this.pipeline.present(buffers, this.fading ? this.from : null, blend, look.present)
    if (this.fading || buffers.passes < goal) this.request()
  }

  /** Починає новий вигляд від того, що зараз на екрані, навіть посеред переходу. */
  private startLook(buffers: FrameBuffers, now: number) {
    const previous = this.shown
    if (previous && !this.options.reducedMotion && buffers.passes > 0) {
      const snapshot = this.spareSnapshot ?? this.pipeline.createSnapshot(buffers.width, buffers.height)
      const t = Math.min(1, (now - this.fadeStart) / FADE_MS)
      this.pipeline.present(buffers, this.fading ? this.from : null, t * t * (3 - 2 * t), previous.present, snapshot, true)
      this.spareSnapshot = this.from
      this.from = snapshot
      this.fading = true
      this.fadeStart = now
    } else {
      this.fading = false
    }
    this.shown = this.wanted
    this.arrange(this.shown)
    buffers.passes = 0
    const cycles = Math.ceil(4 / this.shown.lamps.length)
    for (let i = 0; i < cycles * this.shown.lamps.length; i++) this.pass(buffers, this.shown, 26)
  }

  private arrange(look: Look) {
    const pose = this.poses.get(look.state.apparatus)
    if (!pose) throw new Error("Pose is not loaded")
    this.studio.apply(look.state, look.view, look.lamps, look.color, pose)
    this.low.set(-3.25, 0, look.state.backdrop === "metal" ? 0.05 : 0.42)
    if (look.view === "studio") this.placeRoomCamera()
    else {
      const { fov, lookX, lookY } = FRAMING[look.state.apparatus][look.state.shot]
      this.frameCamera.userData.fov = fov
      this.frameCamera.position.set(0, CAMERA_Y, CAMERA_Z)
      this.frameCamera.lookAt(lookX, lookY, POLE_Z)
    }
  }

  private placeRoomCamera() {
    const aspect = this.buffers ? this.buffers.width / this.buffers.height : 1
    // Студія ширша за вертикальний кадр, тому у вузькому полотні відходимо далі.
    const distance = 10 * Math.max(1, 1.12 / aspect)
    const target = new THREE.Vector3(0.25, 1.25, 3.3)
    this.roomCamera.position
      .setFromSphericalCoords(distance, this.polar, this.azimuth)
      .add(target)
    this.roomCamera.lookAt(target)
  }

  private pass(buffers: FrameBuffers, look: Look, steps: number) {
    const { width, height, passes } = buffers
    const lamp = look.lamps[passes % look.lamps.length]
    const round = Math.floor(passes / look.lamps.length)
    const camera = look.view === "studio" ? this.roomCamera : this.frameCamera
    camera.aspect = width / height
    if (look.view === "frame") {
      // Кадр 9:16 завжди вміщується цілком: у вужчому полотні додаємо висоти, у ширшому ширини.
      const half = Math.tan(THREE.MathUtils.degToRad(camera.userData.fov / 2))
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half * Math.max(1, FRAME_ASPECT / camera.aspect)))
    }
    camera.setViewOffset(
      width,
      height,
      ((round * 0.7548777 + 0.5) % 1) - 0.5,
      ((round * 0.5698403 + 0.5) % 1) - 0.5,
      width,
      height,
    )
    camera.updateMatrixWorld()
    const gobo = this.gobos.get(lamp.gobo)
    this.studio.aim(lamp, gobo, look.color, look.gain * look.lamps.length, round ? diskPoint(round) : [0, 0])
    this.pipeline.accumulate(buffers, {
      scene: this.studio.scene,
      camera,
      spot: this.studio.spot,
      gobo,
      steps,
      volume: lamp.volume * look.lamps.length,
      density: look.present.density,
      lensGlow: lamp.hidden ? 0 : look.lamps.length * 1.2,
      low: this.low,
    })
  }

  private readonly handleResize = () => {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const scale = Math.min(ratio, Math.sqrt(this.pixelLimit / (clientWidth * clientHeight)))
    const width = Math.max(2, Math.round(clientWidth * scale))
    const height = Math.max(2, Math.round(clientHeight * scale))
    if (this.buffers?.width === width && this.buffers.height === height) return
    this.renderer.setSize(width, height, false)
    if (this.buffers) this.buffers.resize(width, height)
    else this.buffers = new FrameBuffers(width, height)
    this.from?.dispose()
    this.spareSnapshot?.dispose()
    this.from = this.spareSnapshot = null
    this.fading = false
    if (this.shown?.view === "studio") this.placeRoomCamera()
    this.request()
    // Зміна розміру стирає полотно: малюємо в цьому ж кадрі, без блимання.
    if (this.shown) {
      cancelAnimationFrame(this.frameRequest)
      this.tick(performance.now())
    }
  }

  private applyGestures() {
    const studio = this.wanted.view === "studio"
    this.canvas.style.touchAction = studio ? "pan-y" : ""
    this.canvas.style.cursor = studio ? "grab" : ""
    if (!studio) this.pointer = null
  }

  private readonly handleDown = (event: PointerEvent) => {
    if (this.wanted.view !== "studio" || this.pointer || event.button !== 0) return
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
    this.canvas.setPointerCapture(event.pointerId)
    this.canvas.style.cursor = "grabbing"
  }

  private readonly handleMove = (event: PointerEvent) => {
    if (this.pointer?.id !== event.pointerId) return
    const dx = event.clientX - this.pointer.x
    const dy = event.clientY - this.pointer.y
    this.pointer.x = event.clientX
    this.pointer.y = event.clientY
    this.orbitBy(-dx * 0.006, -dy * 0.005)
  }

  private readonly handleUp = (event: PointerEvent) => {
    if (this.pointer?.id !== event.pointerId) return
    this.pointer = null
    this.canvas.style.cursor = "grab"
  }

  private readonly handleLost = (event: Event) => {
    event.preventDefault()
    this.lost = true
    cancelAnimationFrame(this.frameRequest)
    this.frameRequest = 0
    this.lostTimer = setTimeout(() => this.options.onLost?.(), RESTORE_WAIT_MS)
  }

  private readonly handleRestored = () => {
    clearTimeout(this.lostTimer)
    this.lost = false
    this.studio.contextRestored()
    this.fading = false
    if (this.shown) this.arrange(this.shown)
    if (this.buffers) this.buffers.passes = 0
    this.request()
  }
}

/** Кидає StageUnsupportedError, коли WebGL 2 недоступний. Після dispose() полотно вдруге не використати. */
export function createStageEngine(options: StageEngineOptions): StageEngine {
  return new Engine(options)
}
