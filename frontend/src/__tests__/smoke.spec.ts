import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import App from '../App.vue'
import router from '../router'

describe('smoke', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the home page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { headers: { 'content-type': 'application/json' } })),
    )
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, {
      global: { plugins: [createPinia(), PiniaColada, router] },
    })

    expect(wrapper.text()).toContain('Календарь звонков')
  })
})
