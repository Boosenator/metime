import { availableOptions, getOption, isAvailable } from "./catalog"
import type { GroupId, SceneState } from "./types"

const GROUP_IDS: GroupId[] = ["apparatus", "backdrop", "light", "color", "haze", "prop", "shot"]

/** Чим замінити промені, коли серпанку немає: від найближчого за настроєм. */
const LIGHT_WITHOUT_HAZE: SceneState["light"][] = ["rim", "top", "blinds", "branches"]
const HAZE_FOR_RAYS: SceneState["haze"][] = ["light", "dense"]

/** Поєднання можливе фізично. Наявність опцій у студії перевіряє isValidScene. */
export function isCompatible(state: SceneState): boolean {
  return state.light !== "rays" || state.haze !== "none"
}

export function isValidScene(state: SceneState): boolean {
  return GROUP_IDS.every((group) => isAvailable(group, state[group])) && isCompatible(state)
}

export function differingGroups(a: SceneState, b: SceneState): GroupId[] {
  return GROUP_IDS.filter((group) => a[group] !== b[group])
}

function firstAvailable<G extends GroupId>(group: G, order: SceneState[G][]): SceneState[G] | undefined {
  return order.find((id) => isAvailable(group, id))
}

/** Замінює невідомі й недоступні опції першою доступною, а промені без серпанку доповнює серпанком. */
export function normalizeScene(state: SceneState): SceneState {
  const next: Record<GroupId, string> = { ...state }
  for (const group of GROUP_IDS) {
    if (!isAvailable(group, next[group])) next[group] = availableOptions(group)[0]?.id ?? next[group]
  }
  const scene = next as unknown as SceneState
  if (isCompatible(scene)) return scene
  const haze = firstAvailable("haze", HAZE_FOR_RAYS)
  if (haze) return { ...scene, haze }
  const light = firstAvailable("light", LIGHT_WITHOUT_HAZE)
  return light ? { ...scene, light } : scene
}

/** Явний вибір перемагає, решта груп підлаштовується. notes пояснюють, що змінилося ще. */
export function applyChoice(
  state: SceneState,
  group: GroupId,
  value: string,
): { state: SceneState; notes: string[] } {
  const current = normalizeScene(state)
  if (!isAvailable(group, value)) return { state: current, notes: ["Цього зараз немає в студії"] }

  const next = { ...current, [group]: value } as SceneState
  const notes: string[] = []

  if (!isCompatible(next)) {
    if (group === "haze") {
      const light = firstAvailable("light", LIGHT_WITHOUT_HAZE)
      if (!light) return { state: current, notes: ["Лишили серпанок, без нього променів не видно"] }
      next.light = light
      notes.push(`Без серпанку променів не видно, тому світло тепер: ${getOption("light", light)?.messageLabel}`)
    } else {
      const haze = firstAvailable("haze", HAZE_FOR_RAYS)
      if (!haze) return { state: current, notes: ["Променям потрібен серпанок, а його зараз немає в студії"] }
      next.haze = haze
      notes.push(`Додали ${getOption("haze", haze)?.messageLabel ?? "серпанок"}, без нього променів не видно`)
    }
  }

  if (isCurtainParted(next) && !isCurtainParted(current)) {
    notes.push("Розсунули червону завісу по центру, бо за спиною стоїть лампа")
  }
  return { state: next, notes }
}

/** Лампа променів стоїть за танцівницею, тож червона завіса відкриває для неї центр. */
export function isCurtainParted(state: SceneState): boolean {
  return state.backdrop === "red" && state.light === "rays"
}
