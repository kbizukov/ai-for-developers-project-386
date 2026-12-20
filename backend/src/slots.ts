const MSK_OFFSET_MS = 3 * 60 * 60 * 1000
const STEP_MS = 30 * 60 * 1000
const WINDOW_DAYS = 14
const OPEN_HOUR = 10
const CLOSE_HOUR = 18

export interface Slot {
  start: string
  end: string
}

function windowMidnights(now: Date): number[] {
  const msk = new Date(now.getTime() + MSK_OFFSET_MS)
  const year = msk.getUTCFullYear()
  const month = msk.getUTCMonth()
  const day = msk.getUTCDate()

  return Array.from(
    { length: WINDOW_DAYS },
    (_, offset) => Date.UTC(year, month, day + offset) - MSK_OFFSET_MS,
  )
}

export function computeWindowDays(now: Date): string[] {
  return windowMidnights(now).map((midnight) =>
    new Date(midnight + MSK_OFFSET_MS).toISOString().slice(0, 10),
  )
}

export function computeSlots(durationMinutes: number, now: Date): Slot[] {
  const durationMs = durationMinutes * 60 * 1000
  const slots: Slot[] = []

  for (const midnight of windowMidnights(now)) {
    const open = midnight + OPEN_HOUR * 60 * 60 * 1000
    const close = midnight + CLOSE_HOUR * 60 * 60 * 1000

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
