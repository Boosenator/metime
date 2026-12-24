import { GROUPS, getOption, lightPhrase } from "./catalog"
import { isCurtainParted } from "./rules"
import type { SceneState } from "./types"

export interface OrderForm {
  /** YYYY-MM-DD */
  date: string
  /** HH:MM */
  time: string
  subject: string
  contact: string
  comment: string
}

export type OrderErrors = Partial<Record<keyof OrderForm, string>>

const SUBJECT_MAX = 80
const FIRST_SLOT = 9 * 60
const LAST_SLOT = 21 * 60
const SLOT_STEP = 30

/** 09:00 … 21:00 кожні 30 хвилин. */
export const TIME_SLOTS: string[] = Array.from({ length: (LAST_SLOT - FIRST_SLOT) / SLOT_STEP + 1 }, (_, index) => {
  const minutes = FIRST_SLOT + index * SLOT_STEP
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
})

// Стара назва поясу: «Europe/Kyiv» кидає RangeError у браузерах зі старішою базою часових поясів.
const kyivClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Kiev",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

function kyivNow(now: Date): { date: string; time: string } {
  const parts = Object.fromEntries(kyivClock.formatToParts(now).map((part) => [part.type, part.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

/** Сьогоднішня дата в Києві, YYYY-MM-DD, незалежно від поясу пристрою. */
export function kyivToday(now: Date = new Date()): string {
  return kyivNow(now).date
}

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function singleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

/** Назва стоїть у «ялинках», тож власні «ялинки» всередині стають „лапками“, а зовнішня пара зайва. */
function cleanSubject(text: string): string {
  const line = singleLine(text)
  const inner = /^«([^«»]*)»$/.exec(line)?.[1].trim() ?? line
  return inner.replace(/«/g, "„").replace(/»/g, "“")
}

function cleanComment(text: string): string {
  return text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
}

export function validateOrder(form: OrderForm, now: Date = new Date()): OrderErrors {
  const errors: OrderErrors = {}
  const today = kyivNow(now)

  if (!form.date) errors.date = "Оберіть дату зйомки"
  else if (!isRealDate(form.date)) errors.date = "Такої дати немає в календарі"
  else if (form.date < today.date) errors.date = "Ця дата вже минула, оберіть іншу"

  if (!form.time) errors.time = "Оберіть час"
  else if (!TIME_SLOTS.includes(form.time)) errors.time = "Знімаємо з 09:00 до 21:00, оберіть час зі списку"
  else if (form.date === today.date && form.time <= today.time) {
    errors.time = "Цей час сьогодні вже минув, оберіть пізніший або інший день"
  }

  const subject = cleanSubject(form.subject)
  if (!subject) errors.subject = "Напишіть, що знімаємо"
  else if (Array.from(subject).length > SUBJECT_MAX) errors.subject = `Скоротіть, будь ласка, до ${SUBJECT_MAX} символів`

  return errors
}

function sceneLines(scene: SceneState): string[] {
  return GROUPS.flatMap(({ id }) => {
    // Колір уже звучить у фразі про світло.
    if (id === "color") return []
    const line = id === "light" ? lightPhrase(scene.light, scene.color) : getOption(id, scene[id])?.messageLabel
    return line ? [line] : []
  })
}

/** Текст для менеджера. Форма має бути перевірена validateOrder. */
export function buildOrderMessage(form: OrderForm, scene: SceneState, sceneUrl: string): string {
  const [year, month, day] = form.date.split("-")
  const comment = cleanComment(form.comment)
  const contact = singleLine(form.contact)
  return [
    `Вітаю, хочу замовити на ${day}.${month}.${year} ${form.time.replace(":", ".")} зйомку «${cleanSubject(form.subject)}».`,
    "",
    "Очікую на сцені:",
    ...sceneLines(scene).map((line) => `• ${line}`),
    "",
    ...(comment ? [`Коментар: ${comment}`] : []),
    ...(contact ? [`Контакт: ${contact}`] : []),
    `Сцена: ${sceneUrl}`,
  ].join("\n")
}

/** Закрита завіса має радіус 2,1 м і затулила б лампи на їхньому звичному місці. */
const RIM_INSIDE_CURTAIN =
  "дві лампи поставити позаду робочої точки, всередині червоної завіси, ліворуч і праворуч: 1,2 м назад, 1,5 м убік, висота 2,2 м, поза кадром"

/** Що менеджеру винести, закрити чи розсунути і де поставити лампу. */
export function buildPropList(scene: SceneState): string[] {
  return GROUPS.flatMap(({ id }) => {
    if (id === "light" && scene.light === "rim" && scene.backdrop === "red") return [RIM_INSIDE_CURTAIN]
    const props = getOption(id, scene[id])?.props ?? []
    if (id === "light" && scene.light === "rays") {
      // У партері корпус нижче, тож і лампа, схована за ним, стоїть нижче.
      return [...props, `висота лампи ${scene.apparatus === "none" ? "0,75" : "1"} м, щоб її закривав корпус`]
    }
    if (id !== "backdrop" || scene.backdrop !== "red") return props
    const curtain = isCurtainParted(scene)
      ? "червону завісу розсунути по центру, щоб за лампою лишалося чорне полотно"
      : "червону завісу закрити півколом позаду робочої точки"
    return [...props, curtain]
  })
}
