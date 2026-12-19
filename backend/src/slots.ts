const MSK_OFFSET_MS = 3 * 60 * 60 * 1000
const STEP_MS = 30 * 60 * 1000
const WINDOW_DAYS = 14
const OPEN_HOUR = 10
const CLOSE_HOUR = 18

export interface Slot {
  start: string
  end: string
}

export function computeSlots(durationMinutes: number, now: Date): Slot[] {
  const durationMs = durationMinutes * 60 * 1000
  const msk = new Date(now.getTime() + MSK_OFFSET_MS)
  const year = msk.getUTCFullYear()
  const month = msk.getUTCMonth()
  const day = msk.getUTCDate()
  const slots: Slot[] = []

  for (let offset = 0; offset < WINDOW_DAYS; offset++) {
    const open = Date.UTC(year, month, day + offset, OPEN_HOUR) - MSK_OFFSET_MS
    const close = Date.UTC(year, month, day + offset, CLOSE_HOUR) - MSK_OFFSET_MS

    for (let start = open; start + durationMs <= close; start += STEP_MS) {
      if (start <= now.getTime()) {
        continue
      }
      slots.push({
        start: new Date(start).toISOString(),
        end: new Date(start + durationMs).toISOString(),
      })
    }
  }

  return slots
}
