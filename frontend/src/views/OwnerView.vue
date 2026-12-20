<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useQueryCache } from '@pinia/colada'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  getMeetingTypesListQueryKey,
  useMeetingTypesCreate,
  useMeetingTypesList,
  useOwnerBookingsList,
} from '@/api/generated/calendar'
import { formatDateTime } from '@/lib/msk'

const {
  data: meetingTypesResponse,
  error: meetingTypesError,
  isPending: meetingTypesPending,
} = useMeetingTypesList()

const meetingTypes = computed(() => meetingTypesResponse.value?.data)

const {
  data: bookingsResponse,
  error: bookingsError,
  isPending: bookingsPending,
} = useOwnerBookingsList()

const upcomingBookings = computed(() => bookingsResponse.value?.data)

const queryCache = useQueryCache()

const form = reactive({
  title: '',
  description: '',
  duration: '' as string | number,
})

const errors = ref<Partial<Record<keyof typeof form, string>>>({})

const {
  mutate: createMeetingType,
  isLoading: isCreating,
  error: createError,
  reset: resetCreate,
} = useMeetingTypesCreate({
  mutation: {
    onSuccess: () => {
      form.title = ''
      form.description = ''
      form.duration = ''
      queryCache.invalidateQueries({ key: getMeetingTypesListQueryKey() })
    },
  },
})

function validate() {
  const next: typeof errors.value = {}
  const duration = Number(form.duration)
  const title = form.title.trim()

  if (title.length < 1 || title.length > 100) {
    next.title = 'Название: от 1 до 100 символов'
  }
  if (form.description.length > 500) {
    next.description = 'Описание: не более 500 символов'
  }
  if (!Number.isInteger(duration) || duration < 15 || duration > 240 || duration % 15 !== 0) {
    next.duration = 'Длительность: от 15 до 240 минут, кратно 15'
  }

  errors.value = next
  return Object.keys(next).length === 0
}

function submit() {
  resetCreate()
  if (!validate()) {
    return
  }
  createMeetingType({
    createMeetingType: {
      title: form.title.trim(),
      description: form.description,
      durationMinutes: Number(form.duration),
    },
  })
}
</script>

<template>
  <main class="mx-auto flex max-w-5xl flex-col gap-8 p-4 sm:p-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-2xl font-semibold">Владелец календаря</h1>
      <p class="text-muted-foreground">
        Создайте тип встречи, чтобы гости могли на него записаться.
      </p>
    </header>

    <div class="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Новый тип встречи</CardTitle>
        </CardHeader>
        <CardContent>
          <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
            <div class="flex flex-col gap-2">
              <Label for="title">Название</Label>
              <Input id="title" v-model="form.title" :aria-invalid="!!errors.title" />
              <p v-if="errors.title" class="text-sm text-destructive">{{ errors.title }}</p>
            </div>

            <div class="flex flex-col gap-2">
              <Label for="description">Описание</Label>
              <Textarea
                id="description"
                v-model="form.description"
                :aria-invalid="!!errors.description"
              />
              <p v-if="errors.description" class="text-sm text-destructive">
                {{ errors.description }}
              </p>
            </div>

            <div class="flex flex-col gap-2">
              <Label for="duration">Длительность, минут</Label>
              <Input
                id="duration"
                v-model="form.duration"
                type="number"
                inputmode="numeric"
                min="15"
                max="240"
                step="15"
                :aria-invalid="!!errors.duration"
              />
              <p v-if="errors.duration" class="text-sm text-destructive">{{ errors.duration }}</p>
            </div>

            <Alert v-if="createError" variant="destructive">
              <AlertDescription>
                Не удалось создать тип встречи. Проверьте данные и попробуйте ещё раз.
              </AlertDescription>
            </Alert>

            <Button type="submit" class="self-start" :disabled="isCreating">
              {{ isCreating ? 'Создаём…' : 'Создать тип встречи' }}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Типы встреч</CardTitle>
          <CardDescription>Их видят гости на главной странице.</CardDescription>
        </CardHeader>
        <CardContent>
          <div v-if="meetingTypesPending" class="flex flex-col gap-3">
            <Skeleton v-for="n in 2" :key="n" class="h-20 w-full" />
          </div>
          <Alert v-else-if="meetingTypesError" variant="destructive">
            <AlertDescription>
              Не удалось загрузить типы встреч. Обновите страницу.
            </AlertDescription>
          </Alert>
          <p v-else-if="!meetingTypes?.length" class="text-muted-foreground">
            Типов встреч пока нет. Создайте первый тип встречи.
          </p>

          <ul v-else class="flex flex-col gap-3">
            <li
              v-for="type in meetingTypes"
              :key="type.id"
              class="flex flex-col gap-1 rounded-lg border p-3"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-medium">{{ type.title }}</span>
                <Badge variant="secondary">{{ type.durationMinutes }} мин</Badge>
              </div>
              <p v-if="type.description" class="text-sm text-muted-foreground">
                {{ type.description }}
              </p>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>Предстоящие записи</CardTitle>
        <CardDescription>Записи всех типов встреч, ближайшие сверху.</CardDescription>
      </CardHeader>
      <CardContent>
        <div v-if="bookingsPending" class="flex flex-col gap-3">
          <Skeleton v-for="n in 2" :key="n" class="h-20 w-full" />
        </div>
        <Alert v-else-if="bookingsError" variant="destructive">
          <AlertDescription>
            Не удалось загрузить предстоящие записи. Обновите страницу.
          </AlertDescription>
        </Alert>
        <p v-else-if="!upcomingBookings?.length" class="text-muted-foreground">
          Предстоящих записей пока нет.
        </p>

        <ul v-else class="flex flex-col gap-3">
          <li
            v-for="booking in upcomingBookings"
            :key="booking.start"
            class="flex flex-col gap-1 rounded-lg border p-3"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium">{{ booking.meetingType.title }}</span>
              <Badge variant="secondary">{{ booking.meetingType.durationMinutes }} мин</Badge>
            </div>
            <p class="text-sm">{{ formatDateTime(booking.start) }}</p>
            <p class="text-sm text-muted-foreground">
              {{ booking.guestName }}, {{ booking.guestEmail }}
            </p>
          </li>
        </ul>
      </CardContent>
    </Card>
  </main>
</template>
