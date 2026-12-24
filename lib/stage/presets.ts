import { isValidScene } from "./rules"
import type { SceneState } from "./types"

export interface StagePreset {
  id: string
  title: string
  state: SceneState
}

export const DEFAULT_PRESET: StagePreset = {
  id: "rays",
  title: "Промені",
  state: { apparatus: "pole", backdrop: "black", light: "rays", color: "amber", haze: "light", prop: "none", shot: "full" },
}

export const PRESETS: StagePreset[] = [
  DEFAULT_PRESET,
  {
    id: "steel",
    title: "Сталь",
    state: { apparatus: "pole", backdrop: "metal", light: "rim", color: "white", haze: "light", prop: "none", shot: "full" },
  },
  {
    id: "blackbox",
    title: "Чорний бокс",
    state: { apparatus: "none", backdrop: "black", light: "top", color: "white", haze: "light", prop: "none", shot: "full" },
  },
  {
    id: "cabaret",
    title: "Кабаре",
    state: { apparatus: "pole", backdrop: "red", light: "top", color: "amber", haze: "light", prop: "none", shot: "full" },
  },
  {
    id: "shadows",
    title: "Тіні",
    state: { apparatus: "pole", backdrop: "black", light: "branches", color: "white", haze: "none", prop: "none", shot: "full" },
  },
  {
    id: "cube",
    title: "Куб",
    state: { apparatus: "none", backdrop: "black", light: "blinds", color: "white", haze: "light", prop: "cube", shot: "full" },
  },
  {
    id: "ring",
    title: "Кільце",
    state: { apparatus: "ring", backdrop: "black", light: "rim", color: "blue", haze: "dense", prop: "none", shot: "full" },
  },
  {
    id: "silks",
    title: "Полотна",
    state: { apparatus: "silks", backdrop: "black", light: "rays", color: "red", haze: "light", prop: "none", shot: "full" },
  },
]

/** Пресети, які студія може зібрати просто зараз. */
export function availablePresets(): StagePreset[] {
  return PRESETS.filter((preset) => isValidScene(preset.state))
}
