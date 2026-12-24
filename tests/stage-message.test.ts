import { describe, expect, it } from "vitest"
import { lightPhrase } from "../lib/stage/catalog"
import {
  TIME_SLOTS,
  buildOrderMessage,
  buildPropList,
  kyivToday,
  validateOrder,
  type OrderForm,
} from "../lib/stage/message"
import { DEFAULT_PRESET, PRESETS } from "../lib/stage/presets"

const RAYS = DEFAULT_PRESET.state
const URL = "https://metime.in.ua/stage/key?s=1.pole.black.rays.amber.light.none.full"
const NOW = new Date("2027-02-10T10:00:00Z") // 12:00 у Києві

function form(patch: Partial<OrderForm> = {}): OrderForm {
  return { date: "2027-02-14", time: "18:30", subject: "Соло на пілоні", contact: "", comment: "", ...patch }
}

describe("buildOrderMessage", () => {
  it("збігається зі зразком", () => {
    const message = buildOrderMessage(form({ comment: "Буду з подругою", contact: "@dancer" }), RAYS, URL)
    expect(message).toBe(`Вітаю, хочу замовити на 14.02.2027 18.30 зйомку «Соло на пілоні».

Очікую на сцені:
• пілон
• чорне полотно
• бурштинові промені з-за спини
• легкий серпанок
• план на повний зріст

Коментар: Буду з подругою
Контакт: @dancer
Сцена: ${URL}`)
  })

  it("не виводить порожнього: ні полів, ні груп", () => {
    const message = buildOrderMessage(form({ comment: " \n ", contact: "  " }), PRESETS[4].state, URL)
    expect(message).toBe(`Вітаю, хочу замовити на 14.02.2027 18.30 зйомку «Соло на пілоні».

Очікую на сцені:
• пілон
• чорне полотно
• тіні гілок у холодному білому світлі
• план на повний зріст

Сцена: ${URL}`)
  })

  it("називає партер і реквізит", () => {
    const message = buildOrderMessage(form(), PRESETS[5].state, URL)
    expect(message).toContain("• без снаряда (heels, партер)\n")
    expect(message).toContain("• сталевий куб\n")
  })

  it.each([
    ["  Соло\n на   пілоні ", "«Соло на пілоні»"],
    ["«Соло на пілоні»", "«Соло на пілоні»"],
    ["Танець «Вогонь» на пілоні", "«Танець „Вогонь“ на пілоні»"],
    ["«Вогонь» і «Лід»", "«„Вогонь“ і „Лід“»"],
  ])("чистить тему %j", (subject, expected) => {
    expect(buildOrderMessage(form({ subject }), RAYS, URL).split("\n")[0]).toBe(
      `Вітаю, хочу замовити на 14.02.2027 18.30 зйомку ${expected}.`,
    )
  })

  it("узгоджує колір зі світлом", () => {
    expect(lightPhrase("top", "white")).toBe("холодний білий промінь зверху")
    expect(lightPhrase("rays", "red")).toBe("червоні промені з-за спини")
    expect(lightPhrase("rim", "blue")).toBe("синій контур ззаду")
    expect(lightPhrase("blinds", "amber")).toBe("бурштинові смуги-жалюзі")
    expect(lightPhrase("branches", "blue")).toBe("тіні гілок у синьому світлі")
  })
})

describe("buildPropList", () => {
  const safety = "стійка лампи на краю вільного кола, прибрати перед широкими обертами"
  const has = (list: string[], pattern: RegExp) => list.some((line) => pattern.test(line))

  it("попереджає про стійку лише для променів", () => {
    expect(buildPropList(RAYS)).toContain(safety)
    expect(buildPropList(PRESETS[1].state)).not.toContain(safety)
  })

  it("опускає лампу променів для партеру", () => {
    expect(has(buildPropList(RAYS), /висота лампи 1 м/)).toBe(true)
    expect(has(buildPropList({ ...RAYS, apparatus: "none" }), /висота лампи 0,75 м/)).toBe(true)
  })

  it("відводить пілон для інших снарядів", () => {
    expect(has(buildPropList(RAYS), /пілон відвести вбік/)).toBe(false)
    for (const apparatus of ["ring", "silks", "none"] as const) {
      expect(has(buildPropList({ ...RAYS, apparatus }), /пілон відвести вбік/)).toBe(true)
    }
  })

  it("розсуває червону завісу під промені, для іншого світла закриває", () => {
    const parted = buildPropList({ ...RAYS, backdrop: "red" })
    expect(has(parted, /червону завісу розсунути/)).toBe(true)
    expect(has(parted, /червону завісу закрити/)).toBe(false)
    const closed = buildPropList(PRESETS[3].state)
    expect(has(closed, /червону завісу закрити/)).toBe(true)
    expect(has(closed, /червону завісу розсунути/)).toBe(false)
  })
})

describe("контур із червоною завісою", () => {
  it("ставить лампи всередині завіси, для іншого тла лишає звичне місце", () => {
    const lamps = (backdrop: "red" | "black") =>
      buildPropList({ ...RAYS, light: "rim", backdrop }).filter((line) => line.startsWith("дві лампи"))
    expect(lamps("red")).toHaveLength(1)
    expect(lamps("red")[0]).toContain("всередині червоної завіси")
    expect(lamps("black")).toHaveLength(1)
    expect(lamps("black")[0]).not.toContain("завіси")
  })
})

describe("дата й час за Києвом", () => {
  it("день змінюється опівночі в Києві взимку і влітку", () => {
    expect(kyivToday(new Date("2027-02-13T21:59:59Z"))).toBe("2027-02-13")
    expect(kyivToday(new Date("2027-02-13T22:00:00Z"))).toBe("2027-02-14")
    expect(kyivToday(new Date("2027-07-13T20:59:59Z"))).toBe("2027-07-13")
    expect(kyivToday(new Date("2027-07-13T21:00:00Z"))).toBe("2027-07-14")
  })

  it("щойно в Києві настав новий день, учорашня дата вже минула, а ранкові години вільні", () => {
    const midnight = new Date("2027-02-13T22:00:00Z")
    expect(validateOrder(form({ date: "2027-02-13" }), midnight).date).toBeTruthy()
    expect(validateOrder(form({ date: "2027-02-14", time: "09:00" }), midnight)).toEqual({})
  })

  it("пропонує слоти з 09:00 до 21:00", () => {
    expect(TIME_SLOTS).toHaveLength(25)
    expect(TIME_SLOTS.slice(0, 2)).toEqual(["09:00", "09:30"])
    expect(TIME_SLOTS.at(-1)).toBe("21:00")
  })
})

describe("validateOrder", () => {
  it("приймає замовлення без контакту й коментаря", () => {
    expect(validateOrder(form(), NOW)).toEqual({})
  })

  it.each(["", "2027-02-29", "2027-13-01", "14.02.2027", "2027-02-09"])("відхиляє дату %j", (date) => {
    expect(validateOrder(form({ date }), NOW).date).toBeTruthy()
  })

  it.each(["", "08:30", "21:30", "18:15", "9:00"])("відхиляє час %j", (time) => {
    expect(validateOrder(form({ time }), NOW).time).toBeTruthy()
  })

  it("сьогодні приймає лише слоти, що ще не минули", () => {
    expect(validateOrder(form({ date: "2027-02-10", time: "12:00" }), NOW).time).toBeTruthy()
    expect(validateOrder(form({ date: "2027-02-10", time: "12:30" }), NOW)).toEqual({})
  })

  it("вимагає тему до 80 символів", () => {
    expect(validateOrder(form({ subject: " \n " }), NOW).subject).toBeTruthy()
    expect(validateOrder(form({ subject: "«»" }), NOW).subject).toBeTruthy()
    expect(validateOrder(form({ subject: "я".repeat(80) }), NOW)).toEqual({})
    expect(validateOrder(form({ subject: "я".repeat(81) }), NOW).subject).toBeTruthy()
  })
})
