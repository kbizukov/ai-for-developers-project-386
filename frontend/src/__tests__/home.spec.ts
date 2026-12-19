import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import HomeView from '../views/HomeView.vue'
import router from '../router'
import { formatTime } from '../lib/msk'

const meetingType = {
  id: 'consultation',
  title: 'Консультация',
  description: 'Короткий разговор о задаче',
  durationMinutes: 45,
  createdAt: '2026-12-01T00:00:00.000Z',
}

function stubApi(meetingTypes: unknown[], slots: unknown[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (url.endsWith('/slots') ? slots : meetingTypes),
    })),
  )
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

  it('shows the empty state when there are no meeting types', async () => {
    stubApi([])

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Типов встреч пока нет')
  })

  it('lists meeting types with their duration', async () => {
    stubApi([meetingType])

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Консультация')
    expect(wrapper.text()).toContain('Короткий разговор о задаче')
    expect(wrapper.text()).toContain('45 мин')
  })

  it('shows free slots by day and marks days without slots', async () => {
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
    stubApi([meetingType], [{ start, end: start }])

    const wrapper = mountHome()
    await flushPromises()
    await wrapper.find('button[aria-pressed]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(formatTime(start))
    expect(wrapper.text()).toContain('Свободных слотов нет')
  })
})
