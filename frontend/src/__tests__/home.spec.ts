import { afterEach, describe, expect, it, vi } from 'vitest'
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

function stubApi(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof response>(response)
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
