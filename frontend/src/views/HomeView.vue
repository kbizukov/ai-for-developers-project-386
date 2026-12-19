<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@pinia/colada'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchMeetingTypes, fetchSlots, type Slot } from '@/api/meeting-types'
import { formatTime, getWindowDays, toDayKey } from '@/lib/msk'

const router = useRouter()
const selectedId = ref<string | null>(null)

const {
  data: meetingTypes,
  error: meetingTypesError,
  isPending: meetingTypesPending,
} = useQuery({
  key: ['meeting-types'],
  query: fetchMeetingTypes,
})

const {
  data: slots,
  error: slotsError,
  isPending: slotsPending,
} = useQuery({
  key: () => ['meeting-types', selectedId.value, 'slots'],
  query: () => fetchSlots(selectedId.value ?? ''),
  enabled: () => selectedId.value !== null,
})

const selectedType = computed(() =>
  meetingTypes.value?.find((item) => item.id === selectedId.value),
)

const days = computed(() => {
  const slotsByDay = new Map<string, Slot[]>()

  for (const slot of slots.value ?? []) {
    const key = toDayKey(new Date(slot.start))
    slotsByDay.set(key, [...(slotsByDay.get(key) ?? []), slot])
  }

  return getWindowDays(new Date()).map((day) => ({
    ...day,
    slots: slotsByDay.get(day.key) ?? [],
  }))
})

function selectSlot(slot: Slot) {
  if (!selectedId.value) {
    return
  }

  router.push({
    name: 'book',
    query: { meetingTypeId: selectedId.value, start: slot.start },
  })
}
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
          <Card class="h-full" :class="{ 'ring-2 ring-primary': type.id === selectedId }">
            <CardHeader>
              <CardTitle>{{ type.title }}</CardTitle>
              <CardDescription>{{ type.description }}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">{{ type.durationMinutes }} мин</Badge>
            </CardContent>
            <CardFooter>
              <Button
                class="w-full"
                :variant="type.id === selectedId ? 'default' : 'outline'"
                :aria-pressed="type.id === selectedId"
                @click="selectedId = type.id"
              >
                {{ type.id === selectedId ? 'Выбрано' : 'Выбрать' }}
              </Button>
            </CardFooter>
          </Card>
        </li>
      </ul>
    </section>

    <section v-if="selectedType" aria-live="polite">
      <Card>
        <CardHeader>
          <CardTitle>Свободное время: {{ selectedType.title }}</CardTitle>
          <CardDescription> Время указано по Москве (МСК). Ближайшие 14 дней. </CardDescription>
        </CardHeader>
        <CardContent>
          <div v-if="slotsPending" class="flex flex-col gap-3">
            <Skeleton v-for="n in 3" :key="n" class="h-12 w-full" />
          </div>
          <Alert v-else-if="slotsError" variant="destructive">
            <AlertDescription> Не удалось загрузить слоты. Попробуйте позже. </AlertDescription>
          </Alert>

          <ol v-else class="flex flex-col">
            <li v-for="(day, index) in days" :key="day.key">
              <Separator v-if="index > 0" class="my-4" />
              <h3 class="mb-2 font-medium capitalize">{{ day.label }}</h3>

              <div v-if="day.slots.length" class="flex flex-wrap gap-2">
                <Button
                  v-for="slot in day.slots"
                  :key="slot.start"
                  variant="outline"
                  size="sm"
                  @click="selectSlot(slot)"
                >
                  {{ formatTime(slot.start) }}
                </Button>
              </div>
              <p v-else class="text-sm text-muted-foreground">Свободных слотов нет</p>
            </li>
          </ol>
        </CardContent>
      </Card>
    </section>
  </main>
</template>
