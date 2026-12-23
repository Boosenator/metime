import * as THREE from "three"

export type GoboId = "sun" | "slats" | "branches" | "open"

const SIZE = 1024

function seeded(seed: number) {
  let value = seed
  return () => (value = (value * 16807) % 2147483647) / 2147483647
}

/** Вузькі прорізи по колу з майже рівним кроком: віяло променів. */
function drawSun(g: CanvasRenderingContext2D) {
  const rays = 34
  const c = SIZE / 2
  for (let i = 0; i < rays; i++) {
    const angle = ((i + 0.5) / rays) * Math.PI * 2
    const half = (Math.PI / rays) * (0.42 + 0.16 * Math.sin(i * 2.4))
    g.beginPath()
    g.moveTo(c + Math.cos(angle - half) * 30, c + Math.sin(angle - half) * 30)
    g.arc(c, c, 500, angle - half, angle + half)
    g.lineTo(c + Math.cos(angle + half) * 30, c + Math.sin(angle + half) * 30)
    g.fill()
  }
}

function drawSlats(g: CanvasRenderingContext2D) {
  const step = SIZE / 24
  for (let i = 1; i < 23; i++) g.fillRect(70, i * step + step * 0.24, SIZE - 140, step * 0.52)
}

/** Чорні гілки на світлому: стовбури ростуть з країв маски, листя сідає на тонкі пагони. */
function drawBranches(g: CanvasRenderingContext2D) {
  const random = seeded(23)
  g.beginPath()
  g.arc(SIZE / 2, SIZE / 2, 500, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = g.strokeStyle = "#000"
  g.lineCap = "round"
  const leaf = (x: number, y: number, angle: number, length: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(length * 0.45, -length * 0.3, length, 0)
    g.quadraticCurveTo(length * 0.45, length * 0.3, 0, 0)
    g.fill()
    g.restore()
  }
  const grow = (x: number, y: number, angle: number, length: number, width: number) => {
    const steps = 7
    for (let i = 0; i < steps; i++) {
      angle += (random() - 0.5) * 0.34
      const nx = x + (Math.cos(angle) * length) / steps
      const ny = y + (Math.sin(angle) * length) / steps
      g.lineWidth = width * (1 - (i / steps) * 0.55)
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(nx, ny)
      g.stroke()
      x = nx
      y = ny
      const side = random() < 0.5 ? -1 : 1
      if (width > 5 && i > 0 && random() < 0.62) grow(x, y, angle + side * (0.45 + random() * 0.5), length * 0.62, width * 0.5)
      if (width < 12 && random() < 0.8) leaf(x, y, angle + side * (0.5 + random() * 0.6), 34 + random() * 40)
    }
  }
  grow(-20, 860, -0.62, 1020, 30)
  grow(1050, 520, 3.6, 760, 22)
  grow(420, 1060, -1.25, 620, 17)
}

const painters: Record<GoboId, (g: CanvasRenderingContext2D) => void> = {
  sun: drawSun,
  slats: drawSlats,
  branches: drawBranches,
  open: (g) => g.fillRect(0, 0, SIZE, SIZE),
}

export class GoboLibrary {
  private readonly textures = new Map<GoboId, THREE.CanvasTexture>()

  get(id: GoboId): THREE.CanvasTexture {
    let texture = this.textures.get(id)
    if (!texture) {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = SIZE
      const g = canvas.getContext("2d")!
      g.fillStyle = "#000"
      g.fillRect(0, 0, SIZE, SIZE)
      g.fillStyle = "#fff"
      painters[id](g)
      texture = new THREE.CanvasTexture(canvas)
      texture.generateMipmaps = false
      texture.minFilter = THREE.LinearFilter
      this.textures.set(id, texture)
    }
    return texture
  }

  dispose() {
    for (const texture of this.textures.values()) texture.dispose()
    this.textures.clear()
  }
}
