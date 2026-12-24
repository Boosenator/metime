import * as THREE from "three"
import type { SceneState, StageView } from "../types"
import { blackDrape, corrugatedWall, curtainArc, cutoutPanel, hoop, PANEL_H, silkRibbons } from "./geometry"
import {
  BLACK_Z,
  CAMERA_Y,
  CAMERA_Z,
  POLE_Z,
  RAIL_H,
  RAIL_Z,
  RING_R,
  RING_Y,
  ROOM_D,
  ROOM_H,
  ROOM_W,
} from "./layout"
import type { Lamp } from "./lights"

const CUBE = 0.8

/** Куб і панель висять ближче до камери за танцівницю: місце підібране так, щоб фігура лишалась відкритою. */
const PROP_PLACE: Record<SceneState["apparatus"], { cube: [number, number, number]; panel: number }> = {
  pole: { cube: [0.6, 0.55, 0.62], panel: -0.17 },
  ring: { cube: [-0.6, 0.55, -0.62], panel: 0.02 },
  silks: { cube: [0.66, 1.62, 0.5], panel: -0.13 },
  none: { cube: [0.24, 1.84, 0.74], panel: -0.05 },
}

function cylinder(top: number, bottom: number, height: number, segments = 24) {
  return new THREE.CylinderGeometry(top, bottom, height, segments)
}

/** Шліфований метал: вертикальні риски й ледь помітні плями. */
function brushedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  const g = canvas.getContext("2d")!
  g.fillStyle = "#b4b4b4"
  g.fillRect(0, 0, 512, 512)
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 2600; i++) {
    const tone = random() < 0.5 ? 0 : 255
    g.fillStyle = `rgba(${tone},${tone},${tone},${0.03 + random() * 0.06})`
    g.fillRect(random() * 512, random() * 640 - 128, 1 + random(), 60 + random() * 260)
  }
  for (let i = 0; i < 26; i++) {
    const x = random() * 512
    const y = random() * 512
    const r = 40 + random() * 110
    const spot = g.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, `rgba(60,60,60,${0.1 + random() * 0.12})`)
    spot.addColorStop(1, "rgba(60,60,60,0)")
    g.fillStyle = spot
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** Сценічна підлога: м'які плями й сліди взуття, без них пляма світла здається пласкою. */
function scuffedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  const g = canvas.getContext("2d")!
  g.fillStyle = "#c4c4c4"
  g.fillRect(0, 0, 512, 512)
  let seed = 29
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 90; i++) {
    const x = random() * 512
    const y = random() * 512
    const r = 20 + random() * 80
    const tone = random() < 0.6 ? 70 : 235
    const spot = g.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, `rgba(${tone},${tone},${tone},${0.05 + random() * 0.1})`)
    spot.addColorStop(1, `rgba(${tone},${tone},${tone},0)`)
    g.fillStyle = spot
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  g.lineCap = "round"
  for (let i = 0; i < 150; i++) {
    const tone = random() < 0.7 ? 60 : 240
    g.strokeStyle = `rgba(${tone},${tone},${tone},${0.05 + random() * 0.12})`
    g.lineWidth = 0.6 + random() * 1.2
    const angle = random() * Math.PI * 2
    const x = random() * 512
    const y = random() * 512
    g.beginPath()
    g.arc(x, y, 12 + random() * 60, angle, angle + 0.3 + random() * 0.9)
    g.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

/** Тонка тканина світиться, коли лампа позаду неї. */
function translucent(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_physical_pars_fragment>",
      THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );",
        "irradiance += saturate( -dot( geometryNormal, directLight.direction ) ) * .6 * directLight.color;\n\treflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );",
      ),
    )
  }
  return material
}

interface Fixture {
  head: THREE.Group
  lens: THREE.MeshBasicMaterial
  stand: THREE.Group
  pole: THREE.Mesh
}

export class Studio {
  readonly scene = new THREE.Scene()
  readonly spot = new THREE.SpotLight(0xffffff, 1, 16, 1, 0.1, 2)
  private readonly hemisphere = new THREE.HemisphereLight(0xffffff, 0x554a44, 0.1)
  private readonly fill = new THREE.DirectionalLight(0xffffff, 0.1)
  private readonly fixtures: Fixture[] = []
  private readonly cameraModel = new THREE.Group()
  private readonly figure: THREE.Mesh
  private readonly pole = new THREE.Group()
  private readonly black: THREE.Mesh
  private readonly steel: THREE.MeshStandardMaterial
  private readonly metal: THREE.MeshStandardMaterial
  private readonly polished = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.94 })
  private readonly chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.18, metalness: 0.75 })
  private readonly velvet = new THREE.MeshStandardMaterial({ color: 0xa30d1c, roughness: 0.78, side: THREE.DoubleSide })
  private readonly scuffs = scuffedTexture()
  private environment: THREE.WebGLRenderTarget | null = null
  private readonly lazy = new Map<string, THREE.Object3D>()

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const { scene, spot } = this
    scene.background = new THREE.Color(0x000000)

    const floor = this.add(
      new THREE.PlaneGeometry(ROOM_W, ROOM_D),
      new THREE.MeshStandardMaterial({ color: 0x6c625a, roughness: 0.9, map: this.scuffs, roughnessMap: this.scuffs }),
      [0, 0, ROOM_D / 2],
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true

    this.black = this.add(
      blackDrape(),
      new THREE.MeshStandardMaterial({ color: 0x1a1919, roughness: 1, side: THREE.DoubleSide }),
      [0, 0, BLACK_Z],
    )
    this.black.receiveShadow = true

    this.steel = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.45, metalness: 0.5 })
    this.metal = new THREE.MeshStandardMaterial({ color: 0xc4c9d0, roughness: 0.42, metalness: 0.82 })
    this.add(new THREE.BoxGeometry(3.6, 0.12, 0.1), this.steel, [1.45, ROOM_H - 0.06, POLE_Z])
    this.add(new THREE.BoxGeometry(ROOM_W, 0.08, 0.08), this.steel, [0, RAIL_H, RAIL_Z])
    for (const x of [-2.8, 0, 2.8])
      this.add(cylinder(0.015, 0.015, ROOM_H - RAIL_H), this.steel, [x, (ROOM_H + RAIL_H) / 2, RAIL_Z])

    const bar = this.add(cylinder(0.0225, 0.0225, ROOM_H - 0.12, 32), this.chrome, [0, (ROOM_H - 0.12) / 2, 0], this.pole)
    bar.castShadow = true
    this.add(
      cylinder(0.1, 0.12, 0.02, 40),
      new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.7, metalness: 0.2 }),
      [0, 0.01, 0],
      this.pole,
    )
    this.pole.position.z = POLE_Z
    scene.add(this.pole)

    this.figure = this.add(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 }),
      [0, 0, POLE_Z],
    )
    this.figure.castShadow = this.figure.receiveShadow = true

    spot.castShadow = true
    spot.shadow.mapSize.set(1024, 1024)
    spot.shadow.camera.near = 0.12
    spot.shadow.bias = -0.002
    spot.shadow.normalBias = 0.012
    this.fill.position.set(-1.5, 2.5, 7)
    this.fill.target.position.set(0, 1, POLE_Z)
    scene.add(spot, spot.target, this.hemisphere, this.fill, this.fill.target)

    const body = new THREE.MeshStandardMaterial({ color: 0x26231f, roughness: 0.5, metalness: 0.3 })
    for (let i = 0; i < 2; i++) {
      const head = new THREE.Group()
      const can = this.add(cylinder(0.085, 0.1, 0.34), body, [0, 0, -0.19], head)
      can.rotation.x = Math.PI / 2
      const lens = new THREE.MeshBasicMaterial({ color: 0xffffff })
      this.add(new THREE.CircleGeometry(0.06, 32), lens, [0, 0, -0.015], head)
      const stand = new THREE.Group()
      const pole = this.add(cylinder(0.013, 0.013, 1, 12), this.steel, [0, 0, 0], stand)
      this.add(cylinder(0.2, 0.22, 0.02, 32), this.steel, [0, 0.01, 0], stand)
      scene.add(head, stand)
      this.fixtures.push({ head, lens, stand, pole })
    }

    const shell = new THREE.MeshStandardMaterial({ color: 0x8a8179, roughness: 0.5 })
    this.add(new THREE.BoxGeometry(0.12, 0.22, 0.12), shell, [0, CAMERA_Y, 0], this.cameraModel)
    const objective = this.add(cylinder(0.045, 0.045, 0.12), body, [0, CAMERA_Y, -0.11], this.cameraModel)
    objective.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3
      const leg = this.add(
        cylinder(0.012, 0.012, 1.02, 10),
        this.steel,
        [Math.sin(angle) * 0.16, 0.5, Math.cos(angle) * 0.16],
        this.cameraModel,
      )
      leg.rotation.set(-Math.cos(angle) * 0.3, 0, Math.sin(angle) * 0.3)
    }
    this.cameraModel.position.z = CAMERA_Z + 0.1
    scene.add(this.cameraModel)
  }

  private add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    at: [number, number, number],
    parent: THREE.Object3D = this.scene,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    parent.add(mesh)
    return mesh
  }

  /** Частини, потрібні лише окремим сценам, будуються з першим показом. */
  private show(name: string, visible: boolean, build: () => THREE.Object3D): THREE.Object3D | null {
    let part = this.lazy.get(name)
    if (!part) {
      if (!visible) return null
      part = build()
      this.scene.add(part)
      this.lazy.set(name, part)
    }
    part.visible = visible
    return part
  }

  private shadowed(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }

  /** Метал без відбиттів чорний, тому сталі потрібне оточення: темний зал із кількома смугами світла. */
  private prepareMetal() {
    if (this.environment) return
    if (!this.metal.map) {
      const texture = brushedTexture()
      this.metal.map = this.polished.map = texture
      this.metal.roughnessMap = this.polished.roughnessMap = texture
    }
    const room = new THREE.Scene()
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    const materials: THREE.MeshBasicMaterial[] = []
    const strip = (brightness: number, at: [number, number, number], size: [number, number, number]) => {
      const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(brightness) })
      materials.push(material)
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(...at)
      mesh.scale.set(...size)
      room.add(mesh)
    }
    strip(9, [-4, 1.5, 2], [0.2, 5, 0.9])
    strip(5, [4.4, 1, 0.5], [0.2, 4, 1.4])
    strip(6, [0.6, 4, 1], [3.5, 0.2, 0.7])
    strip(2.2, [1.6, 0.4, 5], [0.7, 4, 0.2])
    strip(0.35, [0, -3, 0], [12, 0.2, 12])
    const generator = new THREE.PMREMGenerator(this.renderer)
    this.environment = generator.fromScene(room, 0.02)
    generator.dispose()
    geometry.dispose()
    for (const material of materials) material.dispose()
    for (const material of [this.metal, this.polished, this.chrome]) {
      material.envMap = this.environment.texture
      material.needsUpdate = true
    }
  }

  /** Після відновлення контексту відбиття треба порахувати наново. */
  contextRestored() {
    this.environment = null
    if (this.metal.envMap) this.prepareMetal()
  }

  apply(state: SceneState, view: StageView, lamps: Lamp[], color: THREE.Color, pose: THREE.BufferGeometry) {
    const studio = view === "studio"
    this.figure.geometry = pose

    this.pole.position.x = state.apparatus === "pole" ? 0 : 2.9
    this.show("ring", state.apparatus === "ring", () => {
      const group = new THREE.Group()
      const circle = this.shadowed(hoop(), this.chrome)
      circle.position.y = RING_Y
      const top = RING_Y + RING_R
      const strap = this.shadowed(cylinder(0.011, 0.011, ROOM_H - top, 12), this.steel)
      strap.position.y = (ROOM_H + top) / 2
      group.add(circle, strap)
      group.position.z = POLE_Z
      return group
    })
    this.show("silks", state.apparatus === "silks", () => {
      const group = new THREE.Group()
      const fabric = translucent(
        new THREE.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.62, side: THREE.DoubleSide }),
      )
      for (const geometry of silkRibbons()) group.add(this.shadowed(geometry, fabric))
      group.position.z = POLE_Z
      return group
    })

    // У променях пілон лишається силуетом, тож перший кадр не чекає на відбиття.
    if (studio || state.light !== "rays" || state.backdrop === "metal" || state.prop !== "none") this.prepareMetal()
    this.chrome.envMapIntensity = state.light === "rays" && !studio ? 0 : 0.09
    this.show("wall", state.backdrop === "metal", () => {
      const wall = new THREE.Mesh(corrugatedWall(), this.metal)
      wall.receiveShadow = true
      return wall
    })
    // Метал тьмяно віддає колір лампи, а не світить власним білим.
    this.metal.color.setRGB(0.77, 0.79, 0.82).lerp(color, 0.55)
    this.chrome.color.setRGB(0.72, 0.72, 0.72).lerp(color, 0.4)
    this.polished.color.setRGB(0.085, 0.09, 0.1).lerp(color, 0.025)
    this.metal.envMapIntensity = studio ? 0.4 : 0.13
    this.polished.envMapIntensity = studio ? 2 : 1.1

    const gathered = state.backdrop === "metal"
    this.black.scale.x = gathered ? 0.1 : 1
    this.black.position.x = gathered ? -ROOM_W * 0.45 : 0

    const red = state.backdrop === "red"
    const parted = state.light === "rays"
    const curtain = (name: string, visible: boolean, arcs: [number, number][], folds: number, depth: number) =>
      this.show(name, visible, () => {
        const group = new THREE.Group()
        for (const [from, to] of arcs) {
          const mesh = this.shadowed(curtainArc(from, to, folds, depth), this.velvet)
          mesh.castShadow = false
          group.add(mesh)
        }
        group.position.z = POLE_Z
        return group
      })
    const left = Math.PI + 0.12
    const right = Math.PI * 2 - 0.12
    const middle = Math.PI * 1.5
    curtain("curtain", red && !parted, [[left, right]], 30, 0.062)
    curtain("curtain-open", red && parted, [[left, middle - 0.42], [middle + 0.42, right]], 13, 0.085)

    const place = PROP_PLACE[state.apparatus]
    const cube = this.show("cube", state.prop === "cube", () => {
      const group = new THREE.Group()
      group.add(this.shadowed(new THREE.BoxGeometry(CUBE, CUBE, CUBE), this.polished))
      const edge = 0.035
      const half = CUBE / 2 - edge / 2 + 0.006
      for (const a of [-half, half])
        for (const b of [-half, half]) {
          const long = CUBE + 0.012
          for (const [size, at] of [
            [[long, edge, edge], [0, a, b]],
            [[edge, long, edge], [a, 0, b]],
            [[edge, edge, long], [a, b, 0]],
          ] as [[number, number, number], [number, number, number]][]) {
            const rib = this.shadowed(new THREE.BoxGeometry(...size), this.metal)
            rib.position.set(...at)
            group.add(rib)
          }
        }
      for (const side of [-0.3, 0.3]) {
        const cable = new THREE.Mesh(cylinder(0.006, 0.006, 1, 8), this.steel)
        cable.name = "cable"
        cable.position.x = side
        group.add(cable)
      }
      return group
    })
    if (cube?.visible) {
      const [x, y, turn] = place.cube
      cube.position.set(x, y, RAIL_Z)
      cube.rotation.y = turn
      const length = RAIL_H - y - CUBE / 2
      for (const child of cube.children)
        if (child.name === "cable") {
          child.scale.y = length
          child.position.y = CUBE / 2 + length / 2
        }
    }
    const panel = this.show("panel", state.prop === "panel", () => {
      const group = new THREE.Group()
      group.add(this.shadowed(cutoutPanel(), this.metal))
      for (const side of [-0.6, 0.6]) {
        const cable = new THREE.Mesh(cylinder(0.006, 0.006, RAIL_H - PANEL_H, 8), this.steel)
        cable.position.set(side, (RAIL_H + PANEL_H) / 2, 0.01)
        group.add(cable)
      }
      group.position.z = RAIL_Z
      return group
    })
    if (panel) panel.position.x = place.panel

    const shown = lamps.filter((lamp) => !lamp.hidden)
    this.fixtures.forEach((fixture, i) => {
      const lamp = shown[i]
      fixture.head.visible = Boolean(lamp)
      fixture.stand.visible = Boolean(lamp?.stand)
      if (!lamp) return
      const [x, y, z] = lamp.position
      fixture.head.position.set(x, y, z)
      fixture.head.lookAt(...lamp.target)
      fixture.lens.color.copy(color).multiplyScalar(14)
      fixture.stand.position.set(x, 0, z - (lamp.target[2] > z ? 0.15 : -0.15))
      fixture.pole.scale.y = y
      fixture.pole.position.y = y / 2
    })

    this.hemisphere.intensity = studio ? 1.7 : 0.035
    this.fill.intensity = studio ? 0.8 : 0.07
    this.fill.color.copy(color).lerp(new THREE.Color(1, 1, 1), studio ? 0.8 : 0.4)
    this.cameraModel.visible = studio
  }

  /** Ставить єдиний прожектор на місце лампи; offset зсуває його в межах лінзи, від цього тінь м'яка. */
  aim(lamp: Lamp, gobo: THREE.Texture, color: THREE.Color, gain: number, offset: [number, number]) {
    const { spot } = this
    const position = new THREE.Vector3(...lamp.position)
    const target = new THREE.Vector3(...lamp.target)
    const axis = target.clone().sub(position).normalize()
    const sideways = new THREE.Vector3(axis.z, 0, -axis.x)
    if (sideways.lengthSq() < 0.01) sideways.set(1, 0, 0)
    sideways.normalize()
    const upwards = new THREE.Vector3().crossVectors(axis, sideways)
    spot.position
      .copy(position)
      .addScaledVector(sideways, offset[0] * lamp.size)
      .addScaledVector(upwards, offset[1] * lamp.size)
    spot.target.position.copy(target)
    spot.angle = lamp.angle
    spot.penumbra = lamp.penumbra
    spot.map = gobo
    spot.color.copy(color)
    spot.intensity = lamp.intensity * gain
  }

  dispose() {
    const materials = new Set<THREE.Material>()
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      materials.add(object.material)
    })
    materials.add(this.metal).add(this.polished).add(this.chrome).add(this.velvet)
    for (const material of materials) material.dispose()
    this.metal.map?.dispose()
    this.scuffs.dispose()
    this.environment?.dispose()
    this.spot.dispose()
    this.hemisphere.dispose()
    this.fill.dispose()
  }
}
