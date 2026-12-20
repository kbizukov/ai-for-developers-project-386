import { defineConfig } from 'orval'

export default defineConfig({
  calendar: {
    input: {
      target: '../api/openapi.yaml',
    },
    output: {
      mode: 'single',
      target: './src/api/generated/calendar.ts',
      client: 'pinia-colada',
      clean: true,
      prettier: false,
    },
  },
})
