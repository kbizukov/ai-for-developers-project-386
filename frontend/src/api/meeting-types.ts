export interface MeetingType {
  id: string
  title: string
  description: string
  durationMinutes: number
  createdAt: string
}

export interface Slot {
  start: string
  end: string
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }

  return (await response.json()) as T
}

export function fetchMeetingTypes() {
  return getJson<MeetingType[]>('/api/meeting-types')
}

export function fetchSlots(meetingTypeId: string) {
  return getJson<Slot[]>(`/api/meeting-types/${encodeURIComponent(meetingTypeId)}/slots`)
}
