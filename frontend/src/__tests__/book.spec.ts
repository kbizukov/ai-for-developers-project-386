import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import { defineComponent, h } from 'vue'
import BookView from '../views/BookView.vue'
import router from '../router'
import { useMeetingTypesSlots } from '../api/generated/calendar'

const meetingType = {
  id: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
  title: 'Консультация',
  description: 'Короткий разговор о задаче',
  durationMinutes: 45,
  createdAt: '2026-12-01T00:00:00.000Z',
}

const slot = { start: '2026-12-19T07:00:00.000Z', end: '2026-12-19T07:45:00.000Z' }

const booking = {
  id: '0b7d6f3e-4a1c-4e8b-9f2d-7c5a3b1e9d02',
  meetingTypeId: meetingType.id,
  start: slot.start,
  end: slot.end,
  guestName: 'Иван Петров',
  guestEmail: 'ivan@example.com',
  createdAt: '2026-12-19T00:00:00.000Z',
}

const slotsUrl = `/api/meeting-types/${meetingType.id}/slots`

function stubApi(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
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

function bookingPosts(fetchMock: ReturnType<typeof stubApi>) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => url === '/api/bookings' && init?.method === 'POST',
  )
}

const SlotsProbe = defineComponent({
  setup() {
    useMeetingTypesSlots(meetingType.id)
    return () => null
  },
})

function mountBook() {
  return mount(defineComponent({ setup: () => () => h('div', [h(BookView), h(SlotsProbe)]) }), {
    global: { plugins: [createPinia(), PiniaColada, router] },
  })
}

async function openBook(
  query: Record<string, string> = { meetingTypeId: meetingType.id, start: slot.start },
) {
  await router.push({ name: 'book', query })
  await router.isReady()
}

async function fillForm(
  wrapper: ReturnType<typeof mountBook>,
  values: { guestName: string; guestEmail: string },
) {
  await wrapper.get('#guestName').setValue(values.guestName)
  await wrapper.get('#guestEmail').setValue(values.guestEmail)
}

describe('booking page', () => {
  beforeEach(async () => {
    await openBook()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubDefaultApi(
    post: () => Response | Promise<Response> = () => jsonResponse(booking, 201),
  ) {
    return stubApi((url, init) => {
      if (url === '/api/bookings' && init?.method === 'POST') {
        return post()
      }
      if (url === slotsUrl) {
        return jsonResponse([slot])
      }
      return jsonResponse([meetingType])
    })
  }

  it('shows the chosen time in Moscow time with the МСК label', async () => {
    stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()

    expect(wrapper.text()).toContain('10:00 МСК')
  })

  it('does not send the form when the name is empty', async () => {
    const fetchMock = stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: '', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(bookingPosts(fetchMock)).toHaveLength(0)
    expect(wrapper.text()).toContain('Имя: от 1 до 100 символов')
  })

  it('does not send the form when the name is only spaces', async () => {
    const fetchMock = stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: '   ', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(bookingPosts(fetchMock)).toHaveLength(0)
    expect(wrapper.text()).toContain('Имя: от 1 до 100 символов')
  })

  it('rejects a name longer than 100 characters', async () => {
    const fetchMock = stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: 'а'.repeat(101), guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(bookingPosts(fetchMock)).toHaveLength(0)
    expect(wrapper.text()).toContain('Имя: от 1 до 100 символов')
  })

  it.each(['ivan.example.com', 'ivan@', '@example.com', 'ivan example@mail.ru'])(
    'rejects the invalid email %s',
    async (email) => {
      const fetchMock = stubDefaultApi()

      const wrapper = mountBook()
      await flushPromises()
      await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: email })
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(bookingPosts(fetchMock)).toHaveLength(0)
      expect(wrapper.text()).toContain('Укажите корректный email')
    },
  )

  it('sends the chosen slot and guest data to the API', async () => {
    const fetchMock = stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(bookingPosts(fetchMock)).toHaveLength(1)
    expect(bookingPosts(fetchMock)[0]?.[1]).toMatchObject({
      body: JSON.stringify({
        meetingTypeId: meetingType.id,
        start: slot.start,
        guestName: 'Иван Петров',
        guestEmail: 'ivan@example.com',
      }),
    })
  })

  it('shows the confirmation with type, time, name and email after the server confirms', async () => {
    stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Вы записаны')
    expect(wrapper.text()).toContain('Консультация')
    expect(wrapper.text()).toContain('10:00 МСК')
    expect(wrapper.text()).toContain('Иван Петров')
    expect(wrapper.text()).toContain('ivan@example.com')
  })

  it('does not show a confirmation before the server answers', async () => {
    stubDefaultApi(() => new Promise<Response>(() => {}))

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Вы записаны')
  })

  it('shows a Russian error and no confirmation when the booking fails', async () => {
    stubDefaultApi(() => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500))

    const wrapper = mountBook()
    await flushPromises()
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Вы записаны')
    expect(wrapper.text()).toContain('Не удалось записаться')
  })

  it('sends the guest back to the calendar of the same meeting type with a conflict notice after a 409', async () => {
    const fetchMock = stubDefaultApi(() =>
      jsonResponse({ error: { code: 'conflict', message: 'boom' } }, 409),
    )

    const wrapper = mountBook()
    await flushPromises()
    const slotLoadsBefore = fetchMock.mock.calls.filter(([url]) => url === slotsUrl).length
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('home')
    expect(router.currentRoute.value.query).toEqual({
      meetingTypeId: meetingType.id,
      conflict: '1',
    })
    const slotLoadsAfter = fetchMock.mock.calls.filter(([url]) => url === slotsUrl).length
    expect(slotLoadsAfter).toBeGreaterThan(slotLoadsBefore)
  })

  it('reloads the free slots from the server after a successful booking', async () => {
    const fetchMock = stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()
    const slotLoadsBefore = fetchMock.mock.calls.filter(([url]) => url === slotsUrl).length
    await fillForm(wrapper, { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const slotLoadsAfter = fetchMock.mock.calls.filter(([url]) => url === slotsUrl).length
    expect(slotLoadsAfter).toBeGreaterThan(slotLoadsBefore)
  })

  it('does not show the booking form while the meeting type list is still loading', async () => {
    const fetchMock = stubApi((url, init) => {
      if (url === '/api/bookings' && init?.method === 'POST') {
        return jsonResponse(booking, 201)
      }
      if (url === slotsUrl) {
        return jsonResponse([slot])
      }
      return new Promise<Response>(() => {})
    })

    const wrapper = mountBook()
    await flushPromises()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(bookingPosts(fetchMock)).toHaveLength(0)
  })

  it('shows a Russian error instead of the form when the meeting type list fails', async () => {
    stubApi((url) => {
      if (url === slotsUrl) {
        return jsonResponse([slot])
      }
      return jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500)
    })

    const wrapper = mountBook()
    await flushPromises()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('Не удалось загрузить тип встречи')
  })

  it('asks the guest to choose a slot when the query has no slot', async () => {
    await openBook({})
    stubDefaultApi()

    const wrapper = mountBook()
    await flushPromises()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('Слот не выбран')
  })
})
