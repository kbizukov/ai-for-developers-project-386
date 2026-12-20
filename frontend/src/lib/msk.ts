const TIME_ZONE = 'Europe/Moscow'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
})

const dayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const dayLabelFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function formatDateTime(iso: string) {
  return `${dateTimeFormatter.format(new Date(iso))} МСК`
}

export function formatSlotRange(slot: { start: string; end: string }) {
  return `${timeFormatter.format(new Date(slot.start))}–${timeFormatter.format(new Date(slot.end))} МСК`
}

export function toMskDayKey(date: Date) {
  return dayKeyFormatter.format(date)
}

export function formatDayLabel(day: string) {
  return dayLabelFormatter.format(new Date(`${day}T12:00:00+03:00`))
}
