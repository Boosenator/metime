import type { OrderForm } from "./message"
import type { SceneState } from "./types"

export interface StageOrder {
  form: OrderForm
  scene: SceneState
  sceneUrl: string
  message: string
  propList: string[]
  /** ISO 8601 */
  createdAt: string
}

/** Куди йде замовлення. Direct, Telegram чи CRM підключаються новою реалізацією. */
export interface OrderSink {
  submit(order: StageOrder): Promise<void>
}

/** Демо: замовлення лишається на сторінці. Не шле в мережу, не зберігає й не логує, бо там контакти людей. */
export const debugSink: OrderSink = {
  async submit() {},
}
