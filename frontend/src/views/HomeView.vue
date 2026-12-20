<script setup lang="ts">
import { computed } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMeetingTypesList } from '@/api/generated/calendar'

const {
  data: meetingTypesResponse,
  error: meetingTypesError,
  isPending: meetingTypesPending,
} = useMeetingTypesList()

const meetingTypes = computed(() => meetingTypesResponse.value?.data)
</script>

<template>
  <main class="mx-auto flex max-w-3xl flex-col gap-8 p-4 sm:p-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-2xl font-semibold">Календарь звонков</h1>
      <p class="text-muted-foreground">Выберите тип встречи, чтобы записаться на звонок.</p>
    </header>

    <section class="flex flex-col gap-3">
      <h2 class="text-lg font-medium">Типы встреч</h2>

      <div v-if="meetingTypesPending" class="grid gap-3 sm:grid-cols-2">
        <Skeleton v-for="n in 2" :key="n" class="h-40 w-full" />
      </div>
      <Alert v-else-if="meetingTypesError" variant="destructive">
        <AlertDescription> Не удалось загрузить типы встреч. Обновите страницу. </AlertDescription>
      </Alert>
      <p v-else-if="!meetingTypes?.length" class="text-muted-foreground">Типов встреч пока нет.</p>

      <ul v-else class="grid gap-3 sm:grid-cols-2">
        <li v-for="type in meetingTypes" :key="type.id">
          <Card class="h-full">
            <CardHeader>
              <CardTitle>{{ type.title }}</CardTitle>
              <CardDescription>{{ type.description }}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">{{ type.durationMinutes }} мин</Badge>
            </CardContent>
          </Card>
        </li>
      </ul>
    </section>
  </main>
</template>
