import * as THREE from "three"
import type { SceneState } from "../types"

type Apparatus = SceneState["apparatus"]

const sources: Record<Apparatus, () => Promise<{ default: string }>> = {
  pole: () => import("./poses/pole"),
  ring: () => import("./poses/ring"),
  silks: () => import("./poses/silks"),
  none: () => import("./poses/floor"),
}

const SKIN = [0.4, 0.33, 0.29]
const SUIT = [0.022, 0.02, 0.021]

/**
 * Формат пози: u32 вершин, u32 трикутників, u32 вершин шкіри, f32 межі (6), нормалі в октаедрі (i8 x2),
 * потім varint: позиції u16 як різниці із zigzag та індекси як відстань від найбільшого вже виданого.
 */
function decodePose(encoded: string): THREE.BufferGeometry {
  const text = atob(encoded)
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  const view = new DataView(bytes.buffer)
  const vertices = view.getUint32(0, true)
  const triangles = view.getUint32(4, true)
  const skinVertices = view.getUint32(8, true)
  const bounds = Array.from({ length: 6 }, (_, i) => view.getFloat32(12 + i * 4, true))

  const normal = new Float32Array(vertices * 3)
  const color = new Float32Array(vertices * 3)
  let at = 36
  for (let i = 0; i < vertices; i++) {
    let x = view.getInt8(at++) / 127
    let y = view.getInt8(at++) / 127
    const z = 1 - Math.abs(x) - Math.abs(y)
    if (z < 0) {
      const flipped = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1)
      y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)
      x = flipped
    }
    const length = Math.hypot(x, y, z)
    normal[i * 3] = x / length
    normal[i * 3 + 1] = y / length
    normal[i * 3 + 2] = z / length
    color.set(i < skinVertices ? SKIN : SUIT, i * 3)
  }

  const next = () => {
    let value = 0
    let shift = 0
    let byte: number
    do {
      byte = bytes[at++]
      value |= (byte & 127) << shift
      shift += 7
    } while (byte > 127)
    return value
  }

  const position = new Float32Array(vertices * 3)
  const last = [0, 0, 0]
  for (let i = 0; i < position.length; i++) {
    const axis = i % 3
    const delta = next()
    last[axis] += (delta >>> 1) ^ -(delta & 1)
    position[i] = bounds[axis] + (last[axis] / 65535) * (bounds[axis + 3] - bounds[axis])
  }

  const index = new Uint16Array(triangles * 3)
  let issued = 0
  for (let i = 0; i < index.length; i++) {
    const back = next()
    index[i] = back === 0 ? issued++ : issued - back
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3))
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3))
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  return geometry
}

/** Пози вантажаться на вимогу, кожна окремим файлом. */
export class PoseLibrary {
  private readonly ready = new Map<Apparatus, THREE.BufferGeometry>()
  private readonly pending = new Map<Apparatus, Promise<void>>()
  private disposed = false

  get(apparatus: Apparatus): THREE.BufferGeometry | undefined {
    return this.ready.get(apparatus)
  }

  load(apparatus: Apparatus): Promise<void> {
    let request = this.pending.get(apparatus)
    if (!request) {
      request = sources[apparatus]().then(
        (module) => {
          if (!this.disposed) this.ready.set(apparatus, decodePose(module.default))
        },
        (error) => {
          // Мережа могла зникнути на мить: наступний вибір спробує ще раз.
          this.pending.delete(apparatus)
          throw error
        },
      )
      this.pending.set(apparatus, request)
    }
    return request
  }

  dispose() {
    this.disposed = true
    for (const geometry of this.ready.values()) geometry.dispose()
    this.ready.clear()
  }
}
