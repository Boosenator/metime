import type { GroupId, SceneState } from "./types"

export interface StageOption {
  id: string
  /** Назва для дівчини. */
  label: string
  /** Назва для повідомлення; null: у повідомленні не згадуємо. */
  messageLabel: string | null
  /** Що підготувати менеджеру. Те, що залежить від поєднання груп, додає buildPropList. */
  props: string[]
  /** false: опції немає в інтерфейсі, пресетах, посиланнях і генераторі. */
  available: boolean
}

export interface StageGroup {
  id: GroupId
  title: string
  options: StageOption[]
}

const POLE_ASIDE = "пілон відвести вбік, звільнити робочу точку"

/** Порядок груп тут дорівнює порядку в інтерфейсі та в повідомленні. */
export const GROUPS: StageGroup[] = [
  {
    id: "apparatus",
    title: "Снаряд",
    options: [
      {
        id: "pole",
        label: "Пілон",
        messageLabel: "пілон",
        props: ["пілон поставити на робочу точку, 2,85 м від задньої стіни"],
        available: true,
      },
      {
        id: "ring",
        label: "Кільце",
        messageLabel: "кільце",
        props: [POLE_ASIDE, "кільце винести й підвісити над робочою точкою"],
        available: true,
      },
      {
        id: "silks",
        label: "Полотна",
        messageLabel: "полотна",
        props: [POLE_ASIDE, "полотна винести й підвісити над робочою точкою"],
        available: true,
      },
      {
        id: "none",
        label: "Без снаряда",
        messageLabel: "без снаряда (heels, партер)",
        props: [POLE_ASIDE],
        available: true,
      },
    ],
  },
  {
    id: "backdrop",
    title: "Тло",
    options: [
      {
        id: "black",
        label: "Чорне полотно",
        messageLabel: "чорне полотно",
        props: ["чорне полотно закрити на всю ширину", "червону завісу прибрати з кадру"],
        available: true,
      },
      {
        id: "metal",
        label: "Металева стіна",
        messageLabel: "металева стіна",
        props: ["чорне полотно розсунути, відкрити металеву стіну", "червону завісу прибрати з кадру"],
        available: true,
      },
      {
        id: "red",
        label: "Червона завіса",
        messageLabel: "червона завіса",
        props: ["чорне полотно закрити позаду червоної завіси"],
        available: true,
      },
    ],
  },
  {
    id: "light",
    title: "Світло",
    options: [
      {
        id: "rays",
        label: "Промені з-за спини",
        messageLabel: "промені з-за спини",
        props: [
          "лампу з маскою на вузькі промені поставити за 1,5 м позаду робочої точки, на одній лінії з камерою",
          "стійка лампи на краю вільного кола, прибрати перед широкими обертами",
        ],
        available: true,
      },
      {
        id: "top",
        label: "Промінь зверху",
        messageLabel: "промінь зверху",
        props: ["лампу з вузьким променем закріпити під стелею над робочою точкою"],
        available: true,
      },
      {
        id: "rim",
        label: "Контур ззаду",
        messageLabel: "контур ззаду",
        props: [
          "дві лампи поставити позаду робочої точки, ліворуч і праворуч: 1,5 м назад, 2,5 м убік, висота 2,2 м, поза кадром",
        ],
        available: true,
      },
      {
        id: "blinds",
        label: "Смуги-жалюзі",
        messageLabel: "смуги-жалюзі",
        props: [
          "лампу з маскою-жалюзі поставити спереду ліворуч, якщо дивитися з камери: 2,3 м від робочої точки до камери, 2,5 м убік, висота 2,6 м, поза кадром",
        ],
        available: true,
      },
      {
        id: "branches",
        label: "Тіні гілок",
        messageLabel: "тіні гілок",
        props: [
          "лампу з маскою-гілками поставити спереду праворуч, якщо дивитися з камери: 2,7 м від робочої точки до камери, 2,4 м убік, висота 3,1 м, поза кадром",
        ],
        available: true,
      },
    ],
  },
  {
    id: "color",
    title: "Колір світла",
    options: [
      { id: "amber", label: "Бурштин", messageLabel: "бурштинове світло", props: ["світло тепле, бурштинове"], available: true },
      { id: "white", label: "Холодний білий", messageLabel: "холодне біле світло", props: ["світло холодне біле, без кольорового фільтра"], available: true },
      { id: "red", label: "Червоний", messageLabel: "червоне світло", props: ["на лампу червоний фільтр"], available: true },
      { id: "blue", label: "Синій", messageLabel: "синє світло", props: ["на лампу синій фільтр"], available: true },
    ],
  },
  {
    id: "haze",
    title: "Серпанок",
    options: [
      { id: "none", label: "Без серпанку", messageLabel: null, props: [], available: true },
      { id: "light", label: "Легкий", messageLabel: "легкий серпанок", props: ["генератор серпанку винести, дати легкий серпанок"], available: true },
      { id: "dense", label: "Густий", messageLabel: "густий серпанок", props: ["генератор серпанку винести, дати густий серпанок"], available: true },
    ],
  },
  {
    id: "prop",
    title: "Реквізит на рельсі",
    options: [
      { id: "none", label: "Нічого", messageLabel: null, props: [], available: true },
      { id: "cube", label: "Сталевий куб", messageLabel: "сталевий куб", props: ["сталевий куб вивести по рельсі в кадр"], available: true },
      { id: "panel", label: "Панель з вирізами", messageLabel: "панель з вирізами", props: ["панель з вирізами вивести по рельсі в кадр"], available: true },
    ],
  },
  {
    id: "shot",
    title: "План",
    options: [
      { id: "full", label: "На повний зріст", messageLabel: "план на повний зріст", props: ["камера вертикально, план на повний зріст"], available: true },
      { id: "close", label: "Ближче", messageLabel: "ближчий план", props: ["камера вертикально, ближчий план"], available: true },
    ],
  },
]

interface ColorForms {
  /** «… промінь» */
  masculine: string
  /** «… промені» */
  plural: string
  /** «тіні у … світлі» */
  locative: string
}

const COLOR_FORMS: Record<SceneState["color"], ColorForms> = {
  amber: { masculine: "бурштиновий", plural: "бурштинові", locative: "бурштиновому" },
  white: { masculine: "холодний білий", plural: "холодні білі", locative: "холодному білому" },
  red: { masculine: "червоний", plural: "червоні", locative: "червоному" },
  blue: { masculine: "синій", plural: "сині", locative: "синьому" },
}

/** Як колір узгоджується з назвою світла. Тіні самі не мають кольору, тому для них «у … світлі». */
const LIGHT_AGREEMENT: Record<SceneState["light"], keyof ColorForms> = {
  rays: "plural",
  top: "masculine",
  rim: "masculine",
  blinds: "plural",
  branches: "locative",
}

export function getOption(group: GroupId, id: string): StageOption | undefined {
  return GROUPS.find((item) => item.id === group)?.options.find((option) => option.id === id)
}

export function availableOptions(group: GroupId): StageOption[] {
  return GROUPS.find((item) => item.id === group)?.options.filter((option) => option.available) ?? []
}

export function isAvailable(group: GroupId, id: string): boolean {
  return getOption(group, id)?.available === true
}

/** Світло й колір однією фразою: «бурштинові промені з-за спини». */
export function lightPhrase(light: SceneState["light"], color: SceneState["color"]): string | null {
  const name = getOption("light", light)?.messageLabel
  if (!name) return null
  const form = LIGHT_AGREEMENT[light]
  const adjective = COLOR_FORMS[color][form]
  return form === "locative" ? `${name} у ${adjective} світлі` : `${adjective} ${name}`
}
