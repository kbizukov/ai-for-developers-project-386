import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import HomeView from '../views/HomeView.vue'
import router from '../router'

const meetingType = {
  id: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
  title: 'Консультация',
  description: 'Короткий разговор о задаче',
  durationMinutes: 45,
  createdAt: '2026-12-01T00:00:00.000Z',
}

function stubApi(handler: (url: string) => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof handler>(handler)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function mountHome() {
  return mount(HomeView, {
    global: { plugins: [createPinia(), PiniaColada, router] },
  })
}

describe('home page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads meeting types from the API', async () => {
    const fetchMock = stubApi(() => jsonResponse([meetingType]))

    mountHome()
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/meeting-types', expect.anything())
  })

  it('shows a loading state while meeting types are pending', async () => {
    stubApi(() => new Promise<Response>(() => {}))

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Типов встреч пока нет')
  })

  it('shows the empty state when there are no meeting types', async () => {
    stubApi(() => jsonResponse([]))

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Типов встреч пока нет')
  })

  it('shows an error message in Russian when the request fails', async () => {
    stubApi(() => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500))

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Не удалось загрузить типы встреч')
  })

  it('lists meeting types with title, description and duration', async () => {
    stubApi(() => jsonResponse([meetingType]))

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Консультация')
    expect(wrapper.text()).toContain('Короткий разговор о задаче')
    expect(wrapper.text()).toContain('45 мин')
  })
})

describe('home page calendar', () => {
  const slotsUrl = `/api/meeting-types/${meetingType.id}/slots`
  const bookingWindowUrl = '/api/booking-window'
  const bookingWindow = {
    days: [
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ],
  }
  const firstSlot = { start: '2026-12-19T07:00:00.000Z', end: '2026-12-19T07:45:00.000Z' }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function stubMeetingTypesAnd(
    slots: () => Response | Promise<Response>,
    windowResponse: () => Response | Promise<Response> = () => jsonResponse(bookingWindow),
  ) {
    return stubApi((url) => {
      if (url === slotsUrl) return slots()
      if (url === bookingWindowUrl) return windowResponse()
      return jsonResponse([meetingType])
    })
  }

  async function selectMeetingType(wrapper: ReturnType<typeof mountHome>) {
    await flushPromises()
    const select = wrapper.findAll('button').find((button) => button.text() === 'Выбрать')
    await select?.trigger('click')
    await flushPromises()
  }

  it('loads free slots of the selected meeting type from the API', async () => {
    const fetchMock = stubMeetingTypesAnd(() => jsonResponse([firstSlot]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(fetchMock).toHaveBeenCalledWith(slotsUrl, expect.anything())
  })

  it('loads the booking window from the API', async () => {
    const fetchMock = stubMeetingTypesAnd(() => jsonResponse([firstSlot]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(fetchMock).toHaveBeenCalledWith(bookingWindowUrl, expect.anything())
  })

  it('shows 14 calendar days from the booking window response', async () => {
    stubMeetingTypesAnd(() => jsonResponse([firstSlot]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.findAll('h3')).toHaveLength(14)
    expect(wrapper.findAll('h3').at(0)?.text()).toContain('19')
  })

  it('renders exactly the days the server returns', async () => {
    stubMeetingTypesAnd(
      () => jsonResponse([firstSlot]),
      () => jsonResponse({ days: ['2026-12-19', '2026-12-20', '2026-12-21'] }),
    )

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.findAll('h3')).toHaveLength(3)
  })

  it('shows a loading state while the booking window is pending', async () => {
    stubMeetingTypesAnd(
      () => jsonResponse([firstSlot]),
      () => new Promise<Response>(() => {}),
    )

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true)
    expect(wrapper.findAll('h3')).toHaveLength(0)
  })

  it('shows an error message in Russian when the booking window fails to load', async () => {
    stubMeetingTypesAnd(
      () => jsonResponse([firstSlot]),
      () => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500),
    )

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.text()).toContain('Не удалось загрузить календарь')
    expect(wrapper.findAll('h3')).toHaveLength(0)
  })

  it('shows each slot with its start and end time and the МСК label', async () => {
    stubMeetingTypesAnd(() => jsonResponse([firstSlot]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.text()).toContain('10:00–10:45 МСК')
  })

  it('shows the empty state for a day without free slots', async () => {
    stubMeetingTypesAnd(() => jsonResponse([firstSlot]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.findAll('p').filter((p) => p.text() === 'Свободных слотов нет')).toHaveLength(13)
  })

  it('shows one general empty state instead of 14 day rows when the window has no free slots', async () => {
    stubMeetingTypesAnd(() => jsonResponse([]))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.text()).toContain('Свободных слотов на ближайшие 14 дней нет')
    expect(wrapper.findAll('p').filter((p) => p.text() === 'Свободных слотов нет')).toHaveLength(0)
    expect(wrapper.findAll('h3')).toHaveLength(0)
  })

  it('shows a loading state while slots are pending', async () => {
    stubMeetingTypesAnd(() => new Promise<Response>(() => {}))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Свободных слотов нет')
  })

  it('shows an error message in Russian when slots fail to load', async () => {
    stubMeetingTypesAnd(() => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500))

    const wrapper = mountHome()
    await selectMeetingType(wrapper)

    expect(wrapper.text()).toContain('Не удалось загрузить слоты')
  })

  it('opens the calendar of the meeting type from the query with a conflict notice', async () => {
    stubMeetingTypesAnd(() => jsonResponse([firstSlot]))
    await router.push({ path: '/', query: { meetingTypeId: meetingType.id, conflict: '1' } })

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Свободное время: Консультация')
    expect(wrapper.text()).toContain(
      'Этот слот уже занят. Календарь обновлён, выберите другое время.',
    )
    expect(wrapper.text()).toContain('10:00–10:45 МСК')
  })

  it('opens the booking page with the chosen slot when a slot is clicked', async () => {
    stubMeetingTypesAnd(() => jsonResponse([firstSlot]))
    await router.push('/')

    const wrapper = mountHome()
    await selectMeetingType(wrapper)
    const slot = wrapper.findAll('button').find((button) => button.text().includes('10:00–10:45'))
    await slot?.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('book')
    expect(router.currentRoute.value.query).toEqual({
      meetingTypeId: meetingType.id,
      start: firstSlot.start,
    })
  })
})
