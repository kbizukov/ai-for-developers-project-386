const TIME_ZONE = 'Europe/Moscow'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(iso: string) {
  return `${dateTimeFormatter.format(new Date(iso))} МСК`
}
