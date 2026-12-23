import * as THREE from "three"
import { CURTAIN_R, RING_R, ROOM_H, ROOM_W } from "./layout"

/** Сітка з функції поверхні: u вздовж ширини, v знизу вгору. */
function surface(
  columns: number,
  rows: number,
  place: (u: number, v: number, out: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const position = new Float32Array((columns + 1) * (rows + 1) * 3)
  const index: number[] = []
  const point = new THREE.Vector3()
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const at = j * (columns + 1) + i
      place(i / columns, j / rows, point)
      point.toArray(position, at * 3)
      if (i < columns && j < rows) {
        const up = at + columns + 1
        index.push(at, at + 1, up, at + 1, up + 1, up)
      }
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Чорне полотно на всю ширину. */
export function blackDrape(): THREE.BufferGeometry {
  return surface(320, 1, (u, v, out) => {
    out.set((u - 0.5) * ROOM_W, v * (ROOM_H - 0.05), 0.05 * Math.sin(u * 30 * Math.PI * 2) + 0.012 * Math.sin(u * 71))
  })
}

/** Відрізок дуги червоної завіси навколо пілона, кути від осі x проти годинникової. */
export function curtainArc(from: number, to: number, folds: number, depth: number): THREE.BufferGeometry {
  return surface(Math.round(folds * 14), 14, (u, v, out) => {
    // Складки зібрані під карнизом і ширшають донизу.
    const sway = 0.55 * Math.sin(u * 9 + 1.3) + 0.25 * (1 - v) * Math.sin(u * 23)
    const phase = u * folds * Math.PI * 2 + sway
    const fold = Math.sin(phase) + 0.28 * Math.sin(phase * 2 + 0.8) + 0.2 * Math.sin(phase * 0.37 + 2)
    const radius = CURTAIN_R + depth * (1.15 - 0.5 * v) * fold
    const angle = from + (to - from) * u + ((0.22 * depth) / CURTAIN_R) * Math.cos(phase * 2)
    out.set(radius * Math.cos(angle), v * (ROOM_H - 0.05), radius * Math.sin(angle))
  })
}

/** Профлист: трапеції з різкими гранями, тому вершини граней не спільні. */
export function corrugatedWall(): THREE.BufferGeometry {
  const pitch = 0.2
  const depth = 0.045
  const profile: [number, number][] = []
  for (let x = -ROOM_W / 2; x < ROOM_W / 2; x += pitch)
    profile.push([x, 0], [x + pitch * 0.42, 0], [x + pitch * 0.54, depth], [x + pitch * 0.88, depth])
  profile.push([ROOM_W / 2, 0])
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  for (let i = 0; i + 1 < profile.length; i++) {
    const [ax, az] = profile[i]
    const [bx, bz] = profile[i + 1]
    const length = Math.hypot(bx - ax, bz - az)
    for (const [x, y, z] of [
      [ax, 0, az],
      [bx, 0, bz],
      [bx, ROOM_H, bz],
      [ax, 0, az],
      [bx, ROOM_H, bz],
      [ax, ROOM_H, az],
    ]) {
      position.push(x, y, z)
      normal.push(-(bz - az) / length, 0, (bx - ax) / length)
      uv.push(x / 2.4, y / ROOM_H)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  return geometry
}

interface RibbonKnot {
  at: [number, number, number]
  /** Напрям ширини тканини. */
  side: [number, number, number]
  width: number
  pleat: number
}

function ribbon(knots: RibbonKnot[], pleats: number): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(knots.map((knot) => new THREE.Vector3(...knot.at)), false, "centripetal")
  const spans = knots.length - 1
  const center = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const other = new THREE.Vector3()
  const normal = new THREE.Vector3()
  return surface(pleats * 8, spans * 7, (u, v, out) => {
    const span = Math.min(Math.floor(v * spans), spans - 1)
    const t = v * spans - span
    const a = knots[span]
    const b = knots[span + 1]
    path.getPoint(v, center)
    path.getTangent(v, tangent)
    side.set(...a.side).lerp(other.set(...b.side), t)
    side.addScaledVector(tangent, -side.dot(tangent)).normalize()
    normal.crossVectors(tangent, side)
    const width = a.width + (b.width - a.width) * t
    const pleat = a.pleat + (b.pleat - a.pleat) * t
    const wave = Math.sin(u * pleats * Math.PI * 2 + 2.2 * Math.sin(v * 5)) + 0.4 * Math.sin(u * pleats * 3.1 + v * 9)
    out.copy(center).addScaledVector(side, (u - 0.5) * width).addScaledVector(normal, wave * pleat)
  })
}

/** Два полотна: одне обвиває опорну ногу, друге вільно спадає збоку. */
export function silkRibbons(): THREE.BufferGeometry[] {
  const front: [number, number, number] = [0.8, 0, 0.6]
  const wrapped: RibbonKnot[] = [
    { at: [-0.012, ROOM_H, 0], side: [1, 0, 0.2], width: 0.16, pleat: 0.01 },
    { at: [-0.012, 3, 0], side: [1, 0, 0.3], width: 0.1, pleat: 0.012 },
    { at: [-0.01, 2.1, 0], side: front, width: 0.06, pleat: 0.012 },
    { at: [-0.005, 1.93, 0], side: front, width: 0.045, pleat: 0.01 },
    { at: [0.05, 1.68, 0.03], side: front, width: 0.07, pleat: 0.012 },
    { at: [0.12, 1.35, 0.03], side: [0.5, 0.25, 0.8], width: 0.12, pleat: 0.012 },
    { at: [0.125, 1.12, 0.02], side: [0.3, 0.65, 0.7], width: 0.1, pleat: 0.007 },
  ]
  // Обмотка: два оберти навколо стегна й гомілки, тканина лежить уздовж ноги.
  const turns = 2.25
  const loops = 20
  for (let i = 0; i <= loops; i++) {
    const t = i / loops
    const angle = 0.35 + t * turns * Math.PI * 2
    const y = 0.95 - 0.75 * t
    const radius = 0.098 - 0.042 * t
    const x = 0.008 - 0.03 * t
    wrapped.push({
      at: [x + Math.cos(angle) * radius, y, -0.088 + Math.sin(angle) * radius],
      side: [0, 1, 0],
      width: 0.085,
      pleat: 0.004,
    })
  }
  wrapped.push(
    { at: [0.06, 0.12, 0], side: [0.4, 0.6, 0.6], width: 0.12, pleat: 0.01 },
    { at: [0.16, 0.035, 0.12], side: [0.3, 0.1, 0.9], width: 0.24, pleat: 0.018 },
    { at: [0.42, 0.03, 0.26], side: [-0.4, 0, 0.9], width: 0.34, pleat: 0.022 },
    { at: [0.66, 0.025, 0.2], side: [-0.1, 0, 1], width: 0.36, pleat: 0.018 },
  )
  const loose: RibbonKnot[] = [
    { at: [0.014, ROOM_H, 0.01], side: [1, 0, -0.2], width: 0.16, pleat: 0.01 },
    { at: [0.014, 3, 0.01], side: [1, 0, -0.3], width: 0.1, pleat: 0.012 },
    { at: [0.012, 2.1, 0], side: [0.8, 0, -0.6], width: 0.06, pleat: 0.012 },
    { at: [0.012, 1.93, -0.01], side: [0.8, 0, -0.6], width: 0.05, pleat: 0.012 },
    { at: [0.07, 1.66, -0.1], side: [0.9, 0.2, -0.3], width: 0.12, pleat: 0.018 },
    { at: [0.2, 1.25, -0.2], side: [1, 0.25, 0], width: 0.24, pleat: 0.026 },
    { at: [0.34, 0.8, -0.24], side: [1, 0.2, 0.15], width: 0.34, pleat: 0.032 },
    { at: [0.42, 0.35, -0.2], side: [1, 0.1, 0.25], width: 0.42, pleat: 0.036 },
    { at: [0.46, 0.06, -0.14], side: [1, 0, 0.35], width: 0.46, pleat: 0.034 },
    { at: [0.52, 0.03, 0.1], side: [1, 0, -0.1], width: 0.5, pleat: 0.02 },
  ]
  return [ribbon(wrapped, 3), ribbon(loose, 6)]
}

/** Панель на рельсі: арка, крізь яку видно танцівницю, і прорізи довкола. Початок координат внизу по центру арки. */
export const PANEL_H = 2.6
export function cutoutPanel(): THREE.BufferGeometry {
  const half = 0.85
  const arch = 0.4
  const spring = 1.42
  const shape = new THREE.Shape()
  shape.moveTo(-half, 0)
  shape.lineTo(half, 0)
  shape.lineTo(half, PANEL_H)
  shape.lineTo(-half, PANEL_H)
  shape.closePath()
  const door = new THREE.Path()
  door.moveTo(-arch, 0.3)
  door.lineTo(-arch, spring)
  door.absarc(0, spring, arch, Math.PI, 0, true)
  door.lineTo(arch, 0.3)
  door.closePath()
  shape.holes.push(door)
  const slot = (x: number, y: number, length: number, radius: number) => {
    const path = new THREE.Path()
    path.moveTo(x - radius, y - length / 2)
    path.lineTo(x - radius, y + length / 2)
    path.absarc(x, y + length / 2, radius, Math.PI, 0, true)
    path.lineTo(x + radius, y - length / 2)
    path.absarc(x, y - length / 2, radius, 0, Math.PI, true)
    shape.holes.push(path)
  }
  for (const side of [-1, 1])
    for (let column = 0; column < 3; column++)
      for (let row = 0; row < 7; row++) {
        const shift = column % 2 ? 0.14 : 0
        slot(side * (arch + 0.065 + column * 0.1), 0.42 + row * 0.28 + shift, column % 2 ? 0.05 : 0.15, 0.019)
      }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 20 })
}

export function hoop(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(RING_R, 0.0135, 14, 96)
}
