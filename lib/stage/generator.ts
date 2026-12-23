import { availableOptions, isAvailable } from "./catalog"
import { DEFAULT_PRESET } from "./presets"
import { differingGroups, isCompatible, normalizeScene } from "./rules"
import type { GroupId, SceneState } from "./types"

type Weights = { [G in GroupId]: Partial<Record<SceneState[G], number>> }

interface Idea {
  titles: string[]
  weight: number
  /** Чого немає в списку, того ідея не дозволяє. */
  options: Weights
}

interface Candidate {
  state: SceneState
  weight: number
}

interface Pool {
  titles: string[]
  weight: number
  candidates: Candidate[]
}

const GROUP_IDS: GroupId[] = ["apparatus", "backdrop", "light", "color", "haze", "prop", "shot"]
const RAIL_PROP_CHANCE = 0.25
const REMEMBERED_SCENES = 5
const MIN_DIFFERENCE = 2

const IDEAS: Idea[] = [
  {
    titles: ["Силует у променях", "Світло з-за спини"],
    weight: 5,
    options: {
      apparatus: { pole: 4, ring: 2, silks: 3 },
      backdrop: { black: 1 },
      light: { rays: 1 },
      color: { amber: 5, white: 2, red: 2, blue: 1 },
      haze: { light: 4, dense: 1 },
      prop: { none: 1 },
      shot: { full: 4, close: 1 },
    },
  },
  {
    titles: ["Холодна сталь", "Метал і контур"],
    weight: 3,
    options: {
      apparatus: { pole: 4, ring: 1, none: 2 },
      backdrop: { metal: 1 },
      light: { rim: 4, top: 1 },
      color: { white: 4, blue: 3 },
      haze: { light: 4, none: 1 },
      prop: { none: 1 },
      shot: { full: 4, close: 1 },
    },
  },
  {
    titles: ["Маленький театр", "Завіса закрита"],
    weight: 3,
    options: {
      apparatus: { pole: 4, ring: 1, silks: 1, none: 2 },
      backdrop: { red: 1 },
      light: { top: 4, rim: 1 },
      color: { amber: 5, white: 2, red: 1 },
      haze: { light: 4, none: 1 },
      prop: { none: 1 },
      shot: { full: 4, close: 1 },
    },
  },
  {
    titles: ["Завіса відкрита", "Промені крізь завісу"],
    weight: 2,
    options: {
      apparatus: { pole: 3, ring: 1, silks: 1 },
      backdrop: { red: 1 },
      light: { rays: 1 },
      color: { amber: 4, white: 1, red: 1 },
      haze: { light: 4, dense: 1 },
      prop: { none: 1 },
      shot: { full: 1 },
    },
  },
  {
    titles: ["Тіні гілок", "Нічний сад"],
    weight: 3,
    options: {
      apparatus: { pole: 3, ring: 1, silks: 1, none: 3 },
      backdrop: { black: 3, metal: 1 },
      light: { branches: 1 },
      color: { white: 4, amber: 2, blue: 1 },
      haze: { none: 4, light: 1 },
      prop: { none: 1 },
      shot: { full: 3, close: 2 },
    },
  },
  {
    titles: ["Світло крізь жалюзі", "Смуги світла"],
    weight: 3,
    options: {
      apparatus: { pole: 3, ring: 1, none: 2 },
      backdrop: { black: 3, metal: 2 },
      light: { blinds: 1 },
      color: { white: 3, amber: 4 },
      haze: { light: 3, none: 1 },
      prop: { none: 1 },
      shot: { full: 3, close: 2 },
    },
  },
  {
    titles: ["Один промінь", "Коло світла"],
    weight: 3,
    options: {
      apparatus: { pole: 2, ring: 2, silks: 2, none: 4 },
      backdrop: { black: 1 },
      light: { top: 1 },
      color: { white: 4, amber: 2, red: 1 },
      haze: { light: 4, dense: 1 },
      prop: { none: 1 },
      shot: { full: 4, close: 1 },
    },
  },
  {
    titles: ["Тонкий контур", "Лише обриси"],
    weight: 3,
    options: {
      apparatus: { pole: 2, ring: 3, silks: 3 },
      backdrop: { black: 1 },
      light: { rim: 1 },
      color: { blue: 4, white: 3, red: 1 },
      haze: { dense: 2, light: 2 },
      prop: { none: 1 },
      shot: { full: 4, close: 1 },
    },
  },
  {
    titles: ["Танець із кубом", "Сталевий куб"],
    weight: 3,
    options: {
      apparatus: { none: 1 },
      backdrop: { black: 3, metal: 1 },
      light: { blinds: 3, top: 2, rim: 1 },
      color: { white: 4, amber: 2, blue: 1 },
      haze: { light: 1 },
      prop: { cube: 1 },
      shot: { full: 1 },
    },
  },
  {
    titles: ["Крізь вирізи", "За панеллю"],
    weight: 2,
    options: {
      apparatus: { pole: 3, none: 1 },
      backdrop: { black: 1 },
      light: { rays: 3, rim: 2 },
      color: { amber: 3, white: 2, red: 1 },
      haze: { light: 3, dense: 1 },
      prop: { panel: 1 },
      shot: { full: 1 },
    },
  },
]

/** Назви для сцен поза ідеями, коли закріплене не вміщується в жодну. */
const TITLES_BY_LIGHT: Record<SceneState["light"], string> = {
  rays: "У променях",
  top: "Під променем",
  rim: "Контур",
  blinds: "Смуги світла",
  branches: "Тіні гілок",
}

/** mulberry32: малий відтворюваний генератор, якого досить для вибору сцен. */
function createRandom(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickWeighted<T extends { weight: number }>(items: T[], random: () => number): T {
  let rest = random() * items.reduce((sum, item) => sum + item.weight, 0)
  for (const item of items) {
    rest -= item.weight
    if (rest < 0) return item
  }
  return items[items.length - 1]
}

/** Усі дозволені сцени з таблиці ваг, що вміщують закріплені групи. */
function enumerate(options: Weights, locks: Partial<SceneState>): Candidate[] {
  let partials: { state: Partial<SceneState>; weight: number }[] = [{ state: {}, weight: 1 }]
  for (const group of GROUP_IDS) {
    const locked = locks[group]
    const entries = Object.entries(options[group]).filter(
      ([id]) => isAvailable(group, id) && (locked === undefined || locked === id),
    )
    partials = partials.flatMap(({ state, weight }) =>
      entries.map(([id, value]) => ({ state: { ...state, [group]: id }, weight: weight * value })),
    )
  }
  const forcedClash = locks.backdrop === "red" && locks.color === "blue"
  return (partials as Candidate[]).filter(
    ({ state }) => isCompatible(state) && (forcedClash || state.backdrop !== "red" || state.color !== "blue"),
  )
}

function everyOption(): Weights {
  return Object.fromEntries(
    GROUP_IDS.map((group) => [group, Object.fromEntries(availableOptions(group).map((option) => [option.id, 1]))]),
  ) as Weights
}

/** Закріплене, чого вже немає в студії, не тримаємо: сцена має лишатися здійсненною. */
function usableLocks(locks: Partial<SceneState>): Partial<SceneState> {
  return Object.fromEntries(
    Object.entries(locks).filter(([group, id]) => id !== undefined && isAvailable(group as GroupId, id)),
  )
}

/**
 * Чиста функція: однакові аргументи дають однакову сцену. seed: ціле число.
 *
 * Закріплене і здійсненність не послаблюються ніколи. Решта поступається в такому порядку:
 * частота реквізиту на рельсі, межі ідей, пам'ять про останні п'ять сцен (5, 4 … 1),
 * відмінність від поточної (2, 1, 0 груп).
 */
export function generateScene(input: {
  seed: number
  history: SceneState[]
  locks: Partial<SceneState>
}): { state: SceneState; title: string } {
  const random = createRandom(input.seed)
  const locks = usableLocks(input.locks)
  const recent = input.history.slice(-REMEMBERED_SCENES).reverse()
  const current = recent[0]
  const wantsRailProp = random() < RAIL_PROP_CHANCE

  const ideas: Pool[] = IDEAS.map((idea) => ({ ...idea, candidates: enumerate(idea.options, locks) }))
  // Повний перебір потрібен рідко: лише коли закріплене не вміщується в ідеї.
  let freePools: Pool[] | undefined
  const free = () => (freePools ??= [{ titles: [], weight: 1, candidates: enumerate(everyOption(), locks) }])

  const choose = (pools: Pool[], accepts: (state: SceneState) => boolean) => {
    const open = pools
      .map((pool) => ({ ...pool, candidates: pool.candidates.filter(({ state }) => accepts(state)) }))
      .filter((pool) => pool.candidates.length > 0)
    if (open.length === 0) return null
    const pool = pickWeighted(open, random)
    const { state } = pickWeighted(pool.candidates, random)
    const title = pool.titles[Math.floor(random() * pool.titles.length)] ?? TITLES_BY_LIGHT[state.light]
    return { state, title }
  }

  const matchesRailDraw = (state: SceneState) => (state.prop !== "none") === wantsRailProp

  for (let difference = current ? MIN_DIFFERENCE : 0; difference >= 0; difference--) {
    // Без відмінності від поточної пам'ять уже не має сенсу: поточна сама в ній.
    for (let memory = difference > 0 ? recent.length : 0; memory >= Math.min(difference, 1); memory--) {
      const remembered = recent.slice(0, memory)
      const isFresh = (state: SceneState) =>
        (!current || differingGroups(state, current).length >= difference) &&
        remembered.every((scene) => differingGroups(state, scene).length > 0)
      const result =
        choose(ideas, (state) => matchesRailDraw(state) && isFresh(state)) ??
        choose(ideas, isFresh) ??
        choose(free(), (state) => matchesRailDraw(state) && isFresh(state)) ??
        choose(free(), isFresh)
      if (result) return result
    }
  }

  // Сюди веде лише суперечливе закріплення, наприклад промені без серпанку.
  const state = normalizeScene({ ...DEFAULT_PRESET.state, ...locks })
  return { state, title: TITLES_BY_LIGHT[state.light] }
}
