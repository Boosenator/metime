"use client"

import { useEffect, useRef, useState } from "react"
import { Undo2 } from "lucide-react"
import { GROUPS, getOption } from "@/lib/stage/catalog"
import { generateScene } from "@/lib/stage/generator"
import { PRESETS } from "@/lib/stage/presets"
import { applyChoice, differingGroups } from "@/lib/stage/rules"
import type { GroupId, SceneState, StageView } from "@/lib/stage/types"
import { encodeScene } from "@/lib/stage/url-state"
import { StageCanvas } from "./stage-canvas"
import { OptionGroups, PresetStrip } from "./stage-choices"
import { StageOrderForm } from "./stage-order"
import styles from "./stage.module.css"

interface Shot {
  scene: SceneState
  title: string
}

const UNDO_LIMIT = 30
const NOTE_MS = 6000
const VIEWS: { id: StageView; label: string }[] = [
  { id: "frame", label: "Кадр" },
  { id: "studio", label: "Студія" },
]

function titleFor(scene: SceneState) {
  const preset = PRESETS.find((item) => differingGroups(scene, item.state).length === 0)
  return preset?.title ?? "Ваша сцена"
}

function describe(scene: SceneState) {
  const parts = GROUPS.flatMap(({ id }) => getOption(id, scene[id])?.messageLabel ?? [])
  return `Сцена: ${parts.join(", ")}`
}

export function StageBuilder({ initialScene, today }: { initialScene: SceneState; today: string }) {
  const [current, setCurrent] = useState<Shot>(() => ({ scene: initialScene, title: titleFor(initialScene) }))
  const [past, setPast] = useState<Shot[]>([])
  const [locked, setLocked] = useState<GroupId[]>([])
  const [view, setView] = useState<StageView>("frame")
  const [notes, setNotes] = useState<string[]>([])
  const sceneRef = useRef<HTMLElement>(null)
  const { scene, title } = current

  useEffect(() => {
    if (notes.length === 0) return
    const timer = window.setTimeout(() => setNotes([]), NOTE_MS)
    return () => window.clearTimeout(timer)
  }, [notes])

  useEffect(() => {
    const url = new URL(window.location.href)
    const encoded = encodeScene(scene)
    if (url.searchParams.get("s") === encoded) return
    // Порожню адресу на стартовій сцені не чіпаємо.
    if (scene === initialScene) return
    url.searchParams.set("s", encoded)
    window.history.replaceState(null, "", url)
  }, [scene, initialScene])

  useEffect(() => {
    const element = sceneRef.current
    if (!element) return
    let raf = 0
    const measure = () => {
      raf = 0
      const stuckTop = parseFloat(getComputedStyle(element).top)
      const top = Math.max(element.getBoundingClientRect().top, stuckTop)
      const frameHeight = element.firstElementChild?.clientHeight ?? 1
      element.style.setProperty("--stage-scale", String(Math.min(1, 1 + top / frameHeight)))
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  const show = (next: Shot, nextNotes: string[] = []) => {
    setNotes(nextNotes)
    if (differingGroups(scene, next.scene).length === 0) return
    setPast((items) => [...items, current].slice(-UNDO_LIMIT))
    setCurrent(next)
  }

  const handleOption = (group: GroupId, value: string) => {
    const result = applyChoice(scene, group, value)
    show({ scene: result.state, title: titleFor(result.state) }, result.notes)
  }

  const handleSurprise = () => {
    const locks = Object.fromEntries(locked.map((group) => [group, scene[group]])) as Partial<SceneState>
    const next = generateScene({
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      history: [...past.map((shot) => shot.scene), scene],
      locks,
    })
    const unchanged = differingGroups(scene, next.state).length === 0
    show(
      { scene: next.state, title: next.title },
      unchanged ? ["Майже все закріплено. Відкрийте замочок, і сцена зміниться."] : [],
    )
  }

  const handleUndo = () => {
    const previous = past[past.length - 1]
    if (!previous) return
    setNotes([])
    setCurrent(previous)
    setPast(past.slice(0, -1))
  }

  const handleView = (next: StageView) => {
    setView(next)
    if (next === "frame") {
      setNotes([])
      return
    }
    const hasMouse = window.matchMedia("(hover: hover)").matches
    setNotes([`Потягніть сцену${hasMouse ? " або натискайте стрілки" : ""}, щоб обійти студію`])
  }

  const toggleLock = (group: GroupId) => {
    setLocked((items) => (items.includes(group) ? items.filter((item) => item !== group) : [...items, group]))
  }

  return (
    <div className={`${styles.page} min-h-svh bg-dark pb-24`}>
      <div className="site-container relative">
        <header
          className="flex min-h-14 items-center lg:min-h-[84px]"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <a href="/" className="flex min-h-11 flex-col justify-center leading-none">
            <span className="font-serif text-2xl font-semibold tracking-wide text-cream lg:text-3xl">MeTime</span>
            <span className="text-[9px] uppercase tracking-[0.35em] text-gray-mid lg:text-[10px]">studio</span>
          </a>
        </header>

        <main className={styles.layout}>
          <div className={styles.build}>
            <section ref={sceneRef} aria-label="Ваша сцена" className={`${styles.scene} -mx-6 lg:mx-0`}>
              <div className={styles.viewport}>
                <StageCanvas scene={scene} view={view} description={describe(scene)} />

                <div className={`${styles.overlay} flex items-start justify-between px-3 lg:px-2`}>
                  <div role="group" aria-label="Вигляд" className="pointer-events-auto flex flex-col">
                    {VIEWS.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={view === id}
                        onClick={() => handleView(id)}
                        className={`flex min-h-11 items-center px-3 text-[15px] [text-shadow:0_0_2px_#000,0_0_8px_#000] ${view === id ? "text-cream" : "text-gray-light hover:text-cream"}`}
                      >
                        <span className={`border-b-2 pb-0.5 ${view === id ? "border-wine" : "border-transparent"}`}>
                          {label}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-disabled={past.length === 0}
                    onClick={handleUndo}
                    className={`pointer-events-auto flex min-h-11 items-center gap-2 px-3 text-[15px] transition-opacity duration-300 [text-shadow:0_0_2px_#000,0_0_8px_#000] ${past.length === 0 ? "cursor-default text-gray-light opacity-50" : "text-cream"}`}
                  >
                    <Undo2 className="-mt-1 h-4 w-4" aria-hidden />
                    <span className="border-b-2 border-transparent pb-0.5">Скасувати</span>
                  </button>
                </div>

                <div aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-0">
                  {notes.length > 0 && (
                    <div className="border-l-2 border-wine bg-dark/90 px-4 py-3 text-[15px] leading-snug text-cream">
                      {notes.map((note) => (
                        <p key={note}>{note}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className={`${styles.bar} flex items-center justify-between gap-4 px-6 lg:px-0`}>
                <p aria-live="polite" className="min-w-0 font-serif text-[1.75rem] font-light leading-none text-cream">
                  {title}
                </p>
                <button
                  type="button"
                  onClick={handleSurprise}
                  className="min-h-12 shrink-0 border border-wine px-5 text-[15px] text-cream transition-colors duration-300 hover:bg-wine"
                >
                  Здивуй мене
                </button>
              </div>
            </section>

            <div className={styles.choices}>
              <h1 className="absolute right-6 top-0 flex h-14 items-center font-serif text-xl font-light text-cream lg:static lg:mb-10 lg:block lg:h-auto lg:text-6xl lg:leading-tight xl:text-7xl">
                Зберіть свою сцену
              </h1>
              <PresetStrip scene={scene} onChoose={(preset) => show({ scene: preset.state, title: preset.title })} />
              <OptionGroups scene={scene} locked={locked} onChoose={handleOption} onToggleLock={toggleLock} />
            </div>
          </div>

          <div className={`${styles.order} border-t border-white/10 pt-14 lg:pt-20`}>
            <StageOrderForm scene={scene} today={today} />
          </div>
        </main>
      </div>
    </div>
  )
}
