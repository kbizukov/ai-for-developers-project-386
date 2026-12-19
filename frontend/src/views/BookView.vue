<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime } from '@/lib/msk'

const route = useRoute()

const start = computed(() =>
  typeof route.query.start === 'string' ? formatDateTime(route.query.start) : null,
)
</script>

<template>
  <main class="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-6">
    <Card>
      <CardHeader>
        <CardTitle>Запись на звонок</CardTitle>
        <CardDescription> Форма записи появится на следующем этапе. </CardDescription>
      </CardHeader>
      <CardContent v-if="start">
        <p class="capitalize">Выбранное время: {{ start }}</p>
      </CardContent>
    </Card>

    <Button as-child variant="outline" class="self-start">
      <RouterLink to="/">Назад к типам встреч</RouterLink>
    </Button>
  </main>
</template>
