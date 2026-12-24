import type { SceneState } from "../types"
import type { GoboId } from "./gobos"
import { POLE_Z, ROOM_H } from "./layout"

type Vec3 = [number, number, number]

/** Точка на осі від камери, де тіло закриває лампу за спиною: стегна кожної пози. */
const COVER: Record<SceneState["apparatus"], [number, number]> = {
  pole: [-0.14, 1.09],
  ring: [-0.13, 1.14],
  silks: [-0.07, 1.08],
  none: [0.06, 0.76],
}

/** Одна лампа постановки. Кадр накопичується проходами, кожен прохід світить однією лампою. */
export interface Lamp {
  position: Vec3
  target: Vec3
  /** Половина кута конуса, радіани. */
  angle: number
  penumbra: number
  gobo: GoboId
  intensity: number
  /** Радіус лінзи, метри: що більший, то м'якша тінь. */
  size: number
  /** Внесок у промені в серпанку. */
  volume: number
  /** Стійка для лампи в загальному плані; null: лампа висить. */
  stand: boolean
  /** Допоміжне світло на тло: корпус не показуємо. */
  hidden?: boolean
}

export const LIGHT_COLORS: Record<SceneState["color"], Vec3> = {
  amber: [1, 0.47, 0.15],
  white: [0.74, 0.87, 1],
  red: [1, 0.045, 0.03],
  blue: [0.07, 0.24, 1],
}

/** Око сприймає насичені кольори темнішими, тож вони отримують більше світла. */
export const COLOR_GAIN: Record<SceneState["color"], number> = { amber: 1, white: 0.85, red: 1.5, blue: 1.7 }

export const HAZE_DENSITY: Record<SceneState["haze"], number> = { none: 0, light: 1, dense: 2.3 }

function keyLamps(state: SceneState): Lamp[] {
  switch (state.light) {
    case "rays": {
      const [x, y] = COVER[state.apparatus]
      return [
        {
          position: [x, y, POLE_Z - 1.5],
          target: [x * 0.4, y - 0.1, POLE_Z + 1.5],
          angle: 0.93,
          penumbra: 0.12,
          gobo: "sun",
          intensity: 17,
          size: 0.004,
          volume: 1,
          stand: true,
        },
      ]
    }
    case "top":
      return [
        {
          position: [0, ROOM_H - 0.2, POLE_Z - 0.25],
          target: [0, 0, POLE_Z + 0.05],
          angle: 0.27,
          penumbra: 0.35,
          gobo: "open",
          intensity: 75,
          size: 0.05,
          volume: 1.7,
          stand: false,
        },
      ]
    case "rim": {
      // Півколо закритої завіси вужче за відстань до бічних ламп, тому там вони стоять усередині.
      const [x, back, intensity] = state.backdrop === "red" ? [1.5, 1.2, 26] : [2.5, 1.5, 60]
      return [-1, 1].map((side) => ({
        position: [side * x, 2.2, POLE_Z - back] as Vec3,
        target: [0, 1.5, POLE_Z] as Vec3,
        angle: 0.42,
        penumbra: 0.6,
        gobo: "open" as const,
        intensity,
        size: 0.05,
        volume: 0.5,
        stand: true,
      }))
    }
    case "blinds":
      return [
        {
          position: [-2.5, 2.6, POLE_Z + 2.3],
          target: [0.1, 1.04, POLE_Z],
          angle: 0.7,
          penumbra: 0.15,
          gobo: "slats",
          intensity: 62,
          size: 0.012,
          volume: 0.6,
          stand: true,
        },
      ]
    case "branches":
      return [
        {
          position: [2.4, 3.1, POLE_Z + 2.7],
          target: [-0.1, 0.95, POLE_Z - 0.2],
          angle: 0.5,
          penumbra: 0.35,
          gobo: "branches",
          intensity: 75,
          size: 0.03,
          volume: 0.5,
          stand: true,
        },
      ]
  }
}

export function lampsFor(state: SceneState): Lamp[] {
  const lamps = keyLamps(state)
  if (state.backdrop === "metal")
    lamps.push({
      position: [-2.4, 3.5, 1.1],
      target: [0.5, 1.5, 0],
      angle: 0.95,
      penumbra: 0.9,
      gobo: "open",
      intensity: 13,
      size: 0.1,
      volume: 0,
      stand: false,
      hidden: true,
    })
  if (state.backdrop === "red")
    lamps.push({
      position: [0, ROOM_H - 0.1, POLE_Z - 0.75],
      target: [0, 1.2, POLE_Z - 2.1],
      angle: 1.1,
      penumbra: 0.9,
      gobo: "open",
      intensity: 8,
      size: 0.1,
      volume: 0,
      stand: false,
      hidden: true,
    })
  return lamps
}
