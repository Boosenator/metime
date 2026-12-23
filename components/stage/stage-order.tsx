"use client"

import { useEffect, useRef, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { TIME_SLOTS, buildOrderMessage, buildPropList, validateOrder } from "@/lib/stage/message"
import type { OrderErrors, OrderForm } from "@/lib/stage/message"
import { debugSink } from "@/lib/stage/order-sink"
import type { OrderSink, StageOrder } from "@/lib/stage/order-sink"
import { differingGroups } from "@/lib/stage/rules"
import type { SceneState } from "@/lib/stage/types"
import { encodeScene } from "@/lib/stage/url-state"

const SUBJECT_MAX = 80
const FIELD_ORDER: (keyof OrderForm)[] = ["date", "time", "subject", "contact", "comment"]
const EMPTY_FORM: OrderForm = { date: "", time: "", subject: "", contact: "", comment: "" }

const sink: OrderSink = debugSink

const fieldId = (name: keyof OrderForm) => `stage-order-${name}`

function sameForm(a: OrderForm, b: OrderForm) {
  return FIELD_ORDER.every((name) => a[name] === b[name])
}

function Field({
  name,
  label,
  error,
  hint,
  children,
}: {
  name: keyof OrderForm
  label: string
  error?: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={fieldId(name)} className="text-[15px] text-cream">
          {label}
        </label>
        {hint}
      </div>
      {children}
      {error && (
        <p id={`${fieldId(name)}-error`} className="mt-2 border-l-2 border-wine pl-3 text-[15px] leading-snug text-cream">
          {error}
        </p>
      )}
    </div>
  )
}

export function StageOrderForm({ scene, today }: { scene: SceneState; today: string }) {
  const [form, setForm] = useState<OrderForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<OrderErrors>({})
  const [order, setOrder] = useState<StageOrder | null>(null)

  const update = (name: keyof OrderForm, value: string) => {
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const compose = async () => {
    const nextErrors = validateOrder(form)
    setErrors(nextErrors)
    const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name])
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid))?.focus()
      return
    }

    const sceneUrl = `${window.location.origin}${window.location.pathname}?s=${encodeURIComponent(encodeScene(scene))}`
    const next: StageOrder = {
      form,
      scene,
      sceneUrl,
      message: buildOrderMessage(form, scene, sceneUrl),
      propList: buildPropList(scene),
      createdAt: new Date().toISOString(),
    }
    await sink.submit(next)
    setOrder(next)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void compose()
  }

  const control = (name: keyof OrderForm) => ({
    id: fieldId(name),
    value: form[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${fieldId(name)}-error` : undefined,
    className: `mt-1 block min-h-12 w-full scroll-my-24 min-w-0 appearance-none rounded-none border-0 border-b bg-transparent py-2.5 text-left text-base text-cream [color-scheme:dark] placeholder:text-gray-mid ${errors[name] ? "border-wine" : "border-gray-mid hover:border-cream"}`,
  })

  const stale = order !== null && (differingGroups(order.scene, scene).length > 0 || !sameForm(order.form, form))

  return (
    <>
      {/* Поля навмисно без name: форма, надіслана до гідрації, не винесе дані в адресу. */}
      <form noValidate onSubmit={handleSubmit} aria-labelledby="stage-order-title">
        <h2 id="stage-order-title" className="font-serif text-3xl font-light text-cream lg:text-4xl">
          Коли знімаємо?
        </h2>
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8">
          <Field name="date" label="Дата" error={errors.date}>
            <input
              {...control("date")}
              type="date"
              min={today}
              required
              onChange={(event) => update("date", event.target.value)}
            />
          </Field>
          <Field name="time" label="Час" error={errors.time}>
            <div className="relative">
              <select {...control("time")} required onChange={(event) => update("time", event.target.value)}>
                <option value="" className="bg-dark-card">
                  Оберіть
                </option>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot} className="bg-dark-card">
                    {slot}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-light" aria-hidden />
            </div>
          </Field>
          <div className="col-span-2">
            <Field
              name="subject"
              label="Що знімаємо"
              error={errors.subject}
              hint={
                <span className="text-[13px] tabular-nums text-gray-light">
                  <span className="sr-only">Введено символів: </span>
                  {form.subject.length} / {SUBJECT_MAX}
                </span>
              }
            >
              <input
                {...control("subject")}
                type="text"
                maxLength={SUBJECT_MAX}
                required
                placeholder="Соло на пілоні"
                onChange={(event) => update("subject", event.target.value)}
              />
            </Field>
          </div>
          <div className="col-span-2">
            <Field name="contact" label="Instagram або телефон, за бажанням" error={errors.contact}>
              <input
                {...control("contact")}
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => update("contact", event.target.value)}
              />
            </Field>
          </div>
          <div className="col-span-2">
            <Field name="comment" label="Коментар, за бажанням" error={errors.comment}>
              <textarea
                {...control("comment")}
                rows={3}
                onChange={(event) => update("comment", event.target.value)}
              />
            </Field>
          </div>
        </div>
        <button
          type="submit"
          className="mt-10 min-h-14 w-full bg-wine px-8 text-base text-cream transition-colors duration-300 hover:bg-wine-dark sm:w-auto sm:px-12"
        >
          Скласти замовлення
        </button>
      </form>

      {order && <OrderResult order={order} stale={stale} onRefresh={() => void compose()} />}
    </>
  )
}

function OrderResult({ order, stale, onRefresh }: { order: StageOrder; stale: boolean; onRefresh: () => void }) {
  const rootRef = useRef<HTMLElement>(null)
  const messageRef = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState<"idle" | "done" | "manual">("idle")

  useEffect(() => {
    setCopied("idle")
    const root = rootRef.current
    if (!root) return
    root.focus({ preventScroll: true })
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    root.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" })
  }, [order])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.message)
      setCopied("done")
      return
    } catch {
      // Вбудований браузер Instagram і сторінки без HTTPS не дають Clipboard API.
    }
    const selection = window.getSelection()
    if (!selection || !messageRef.current) return
    selection.selectAllChildren(messageRef.current)
    if (document.execCommand("copy")) {
      selection.removeAllRanges()
      setCopied("done")
    } else {
      setCopied("manual")
    }
  }

  return (
    <section
      ref={rootRef}
      tabIndex={-1}
      aria-labelledby="stage-result-title"
      className="mt-16 scroll-mt-6 border-t border-wine pt-8 !outline-none"
    >
      <p className="text-[15px] text-gray-light">Демо: менеджеру ще не надсилається</p>
      <h2 id="stage-result-title" className="mt-2 font-serif text-3xl font-light text-cream lg:text-4xl">
        Ваше повідомлення
      </h2>

      <div role="status">
        {stale && (
          <p className="mt-5 border-l-2 border-wine pl-3 text-[15px] leading-relaxed text-cream">
            Ви змінили сцену або форму. Тут ще попередній варіант.
          </p>
        )}
      </div>

      <pre
        ref={messageRef}
        className={`mt-6 whitespace-pre-wrap break-words bg-dark-card p-5 font-sans text-base leading-relaxed text-cream transition-opacity duration-300 lg:p-7 ${stale ? "opacity-50" : ""}`}
      >
        {order.message}
      </pre>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          onClick={stale ? onRefresh : copy}
          className="min-h-12 border border-wine px-8 text-[15px] text-cream transition-colors duration-300 hover:bg-wine"
        >
          {stale ? "Оновити повідомлення" : "Скопіювати"}
        </button>
        <span role="status" className="text-[15px] text-cream">
          {!stale && copied === "done" && "Скопійовано"}
          {!stale && copied === "manual" && "Текст виділено, скопіюйте його вручну"}
        </span>
      </div>

      <div className={stale ? "opacity-50" : ""}>
        <h3 className="mt-12 font-serif text-2xl font-light text-cream">Що підготує менеджер</h3>
        <ul className="mt-4">
          {order.propList.map((item) => (
            <li key={item} className="border-t border-white/10 py-3 text-[15px] leading-relaxed text-gray-light">
              {item}
            </li>
          ))}
        </ul>
        <details className="border-t border-white/10">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between text-[15px] text-gray-light hover:text-cream">
            Замовлення у JSON
            <ChevronDown className="h-4 w-4" aria-hidden />
          </summary>
          <pre className="overflow-x-auto pb-4 font-mono text-[13px] leading-relaxed text-gray-light">
            {JSON.stringify(order, null, 2)}
          </pre>
        </details>
      </div>
    </section>
  )
}
