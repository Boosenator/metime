import type { SceneState } from "../types"

/** Розміри студії в метрах. Вісь z іде від задньої стіни до камери. */
export const ROOM_W = 6.5
export const ROOM_D = 7.2
export const ROOM_H = 4
export const POLE_Z = 2.85
export const RAIL_Z = 4.55
export const RAIL_H = 3.4
export const CURTAIN_R = 2.1
export const BLACK_Z = 0.35
export const CAMERA_Z = POLE_Z + 3.4
export const CAMERA_Y = 1.05
export const RING_Y = 1.5
export const RING_R = 0.45

interface Framing {
  fov: number
  lookX: number
  lookY: number
}

const FULL_LENS = 54.4

/** Ближчий план знімає довший об'єктив з тієї самої точки: перед камерою висить рельса. */
export const FRAMING: Record<SceneState["apparatus"], Record<SceneState["shot"], Framing>> = {
  pole: { full: { fov: FULL_LENS, lookX: -0.09, lookY: 1.28 }, close: { fov: 35, lookX: -0.22, lookY: 1.34 } },
  ring: { full: { fov: FULL_LENS, lookX: 0, lookY: 1.36 }, close: { fov: 34, lookX: 0, lookY: 1.42 } },
  silks: { full: { fov: FULL_LENS, lookX: -0.06, lookY: 1.28 }, close: { fov: 34, lookX: -0.16, lookY: 1.42 } },
  none: { full: { fov: FULL_LENS, lookX: 0, lookY: 1.16 }, close: { fov: 35, lookX: 0, lookY: 0.98 } },
}
