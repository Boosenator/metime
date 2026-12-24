import { getOption } from "./catalog"
import { DEFAULT_PRESET } from "./presets"
import { normalizeScene } from "./rules"
import type { GroupId, SceneState } from "./types"

const VERSION = "1"

/** Порядок полів версії 1. Не залежить від порядку груп у каталозі, щоб старі посилання не ламалися. */
const FIELDS: GroupId[] = ["apparatus", "backdrop", "light", "color", "haze", "prop", "shot"]

/** «1.pole.black.rays.amber.light.none.full» */
export function encodeScene(state: SceneState): string {
  return [VERSION, ...FIELDS.map((field) => state[field])].join(".")
}

/** Зіпсоване посилання відкриває «Промені»; опцію, якої вже немає в студії, замінює доступна. */
export function decodeScene(raw: string | string[] | null | undefined): SceneState {
  const value = Array.isArray(raw) ? raw[0] : raw
  const [version, ...ids] = (value ?? "").split(".")
  const known =
    version === VERSION && ids.length === FIELDS.length && FIELDS.every((field, index) => getOption(field, ids[index]))
  if (!known) return normalizeScene(DEFAULT_PRESET.state)
  return normalizeScene(Object.fromEntries(FIELDS.map((field, index) => [field, ids[index]])) as unknown as SceneState)
}
