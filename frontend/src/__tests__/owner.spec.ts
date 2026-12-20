import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import OwnerView from '../views/OwnerView.vue'
import router from '../router'

const meetingType = {
  id: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
  title: 'Консультация',
  description: 'Короткий разговор о задаче',
  durationMinutes: 45,
  createdAt: '2026-12-01T00:00:00.000Z',
}

function stubApi(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
  bookings: () => Response | Promise<Response> = () => jsonResponse([]),
) {
  const fetchMock = vi.fn<typeof handler>((url, init) =>
    url === '/api/owner/bookings' ? bookings() : handler(url, init),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function mountOwner() {
  return mount(OwnerView, {
    global: { plugins: [createPinia(), PiniaColada, router] },
  })
}

async function fillForm(
  wrapper: ReturnType<typeof mountOwner>,
  values: { title: string; description: string; duration: string },
) {
  await wrapper.get('#title').setValue(values.title)
  await wrapper.get('#description').setValue(values.description)
  await wrapper.get('#duration').setValue(values.duration)
}

describe('owner page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads meeting types from the API', async () => {
    const fetchMock = stubApi(() => jsonResponse([meetingType]))

    mountOwner()
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/meeting-types', expect.anything())
  })

  it('shows a loading state while meeting types are pending', async () => {
    stubApi(() => new Promise<Response>(() => {}))

    const wrapper = mountOwner()
    await flushPromises()

    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Типов встреч пока нет')
  })

  it('shows the empty state when there are no meeting types', async () => {
    stubApi(() => jsonResponse([]))

    const wrapper = mountOwner()
    await flushPromises()

    expect(wrapper.text()).toContain('Типов встреч пока нет')
  })

  it('shows an error message in Russian when the list request fails', async () => {
    stubApi(() => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500))

    const wrapper = mountOwner()
    await flushPromises()

    expect(wrapper.text()).toContain('Не удалось загрузить типы встреч')
  })

  it('lists meeting types with title, description and duration', async () => {
    stubApi(() => jsonResponse([meetingType]))

    const wrapper = mountOwner()
    await flushPromises()

    expect(wrapper.text()).toContain('Консультация')
    expect(wrapper.text()).toContain('Короткий разговор о задаче')
    expect(wrapper.text()).toContain('45 мин')
  })

  it('does not send the form when the title is empty', async () => {
    const fetchMock = stubApi(() => jsonResponse([]))

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: '', description: '', duration: '45' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/meeting-types',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(wrapper.text()).toContain('Название: от 1 до 100 символов')
  })

  it('does not send the form when the title is only spaces', async () => {
    const fetchMock = stubApi(() => jsonResponse([]))

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: '   ', description: '', duration: '45' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/meeting-types',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(wrapper.text()).toContain('Название: от 1 до 100 символов')
  })

  it('rejects a description longer than 500 characters', async () => {
    stubApi(() => jsonResponse([]))

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: 'Консультация', description: 'а'.repeat(501), duration: '45' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Описание: не более 500 символов')
  })

  it.each(['10', '255', '50', '45.5'])('rejects duration %s minutes', async (duration) => {
    const fetchMock = stubApi(() => jsonResponse([]))

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: 'Консультация', description: '', duration })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/meeting-types',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(wrapper.text()).toContain('Длительность: от 15 до 240 минут, кратно 15')
  })

  it('creates a meeting type and shows it in the list', async () => {
    const created = { ...meetingType, title: 'Разбор задачи', durationMinutes: 60 }
    let items: unknown[] = []
    const fetchMock = stubApi((_url, init) => {
      if (init?.method === 'POST') {
        items = [created]
        return jsonResponse(created, 201)
      }
      return jsonResponse(items)
    })

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: 'Разбор задачи', description: '', duration: '60' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/meeting-types',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Разбор задачи', description: '', durationMinutes: 60 }),
      }),
    )
    expect(wrapper.text()).toContain('Разбор задачи')
    expect(wrapper.text()).toContain('60 мин')
  })

  describe('upcoming bookings', () => {
    const upcomingBooking = {
      meetingType: { id: meetingType.id, title: 'Консультация', durationMinutes: 45 },
      start: '2026-12-19T07:00:00.000Z',
      end: '2026-12-19T07:45:00.000Z',
      guestName: 'Иван Петров',
      guestEmail: 'ivan@example.com',
    }

    it('requests upcoming bookings from the API', async () => {
      const fetchMock = stubApi(
        () => jsonResponse([]),
        () => jsonResponse([]),
      )

      mountOwner()
      await flushPromises()

      expect(fetchMock).toHaveBeenCalledWith('/api/owner/bookings', expect.anything())
    })

    it('shows a loading state while upcoming bookings are pending', async () => {
      stubApi(
        () => jsonResponse([]),
        () => new Promise<Response>(() => {}),
      )

      const wrapper = mountOwner()
      await flushPromises()

      expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true)
      expect(wrapper.text()).not.toContain('Предстоящих записей пока нет')
    })

    it('shows the empty state when there are no upcoming bookings', async () => {
      stubApi(
        () => jsonResponse([]),
        () => jsonResponse([]),
      )

      const wrapper = mountOwner()
      await flushPromises()

      expect(wrapper.text()).toContain('Предстоящих записей пока нет')
    })

    it('shows an error message in Russian when the bookings request fails', async () => {
      stubApi(
        () => jsonResponse([]),
        () => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500),
      )

      const wrapper = mountOwner()
      await flushPromises()

      expect(wrapper.text()).toContain('Не удалось загрузить предстоящие записи')
    })

    it('lists each booking with meeting type, time in Moscow, guest name and email', async () => {
      stubApi(
        () => jsonResponse([meetingType]),
        () => jsonResponse([upcomingBooking]),
      )

      const wrapper = mountOwner()
      await flushPromises()

      expect(wrapper.text()).toContain('Консультация')
      expect(wrapper.text()).toContain('45 мин')
      expect(wrapper.text()).toContain('10:00 МСК')
      expect(wrapper.text()).toContain('Иван Петров')
      expect(wrapper.text()).toContain('ivan@example.com')
    })
  })

  it('shows a Russian error when the server refuses the creation', async () => {
    stubApi((_url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500)
      }
      return jsonResponse([])
    })

    const wrapper = mountOwner()
    await flushPromises()
    await fillForm(wrapper, { title: 'Консультация', description: '', duration: '45' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Не удалось создать тип встречи')
  })
})
