/** Повний опис сцени: по одному варіанту з кожної групи. */
export interface SceneState {
  apparatus: "pole" | "ring" | "silks" | "none"
  backdrop: "black" | "metal" | "red"
  light: "rays" | "top" | "rim" | "blinds" | "branches"
  color: "amber" | "white" | "red" | "blue"
  haze: "none" | "light" | "dense"
  prop: "none" | "cube" | "panel"
  shot: "full" | "close"
}

export type GroupId = keyof SceneState

/** «frame»: вигляд через камеру 9:16, «studio»: загальний план, який можна обертати. */
export type StageView = "frame" | "studio"

export interface StageEngineOptions {
  canvas: HTMLCanvasElement
  state: SceneState
  view: StageView
  /** true: зміни сцени без анімації. */
  reducedMotion: boolean
  /** Контекст WebGL втрачено без відновлення: сцену треба замінити поясненням. */
  onLost?: () => void
  /** Потрібний для сцени файл не завантажився: полотно не відповідає обраному. */
  onLoadFailed?: () => void
}

/** Рушій сцени без React. Малює лише коли щось змінилося; розмір полотна відстежує сам. */
export interface StageEngine {
  setState(state: SceneState): void
  setView(view: StageView): void
  /** Крок обертання загального плану з клавіатури, радіани. У режимі «frame» нічого не робить. */
  orbitBy(azimuth: number, polar: number): void
  /** Кадр камери у повній якості, незалежно від поточного вигляду. */
  renderStill(state: SceneState, width: number, height: number): Promise<Blob>
  dispose(): void
}

/** Кидає createStageEngine, коли браузер не має WebGL 2. */
export class StageUnsupportedError extends Error {
  constructor() {
    super("WebGL 2 is not available")
    this.name = "StageUnsupportedError"
  }
}
