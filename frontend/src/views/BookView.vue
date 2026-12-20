<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useQueryCache } from '@pinia/colada'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getMeetingTypesSlotsQueryKey,
  useBookingsCreate,
  useMeetingTypesList,
  type Booking,
} from '@/api/generated/calendar'
import { formatDateTime } from '@/lib/msk'

const route = useRoute()
const router = useRouter()
const queryCache = useQueryCache()

const meetingTypeId = computed(() =>
  typeof route.query.meetingTypeId === 'string' ? route.query.meetingTypeId : null,
)
const start = computed(() => (typeof route.query.start === 'string' ? route.query.start : null))

const selectedTime = computed(() => (start.value ? formatDateTime(start.value) : null))

const {
  data: meetingTypesResponse,
  error: meetingTypesError,
  isPending: meetingTypesPending,
} = useMeetingTypesList()

const meetingTypeTitle = computed(
  () => meetingTypesResponse.value?.data.find((item) => item.id === meetingTypeId.value)?.title,
)

const form = reactive({
  guestName: '',
  guestEmail: '',
})

const errors = ref<Partial<Record<keyof typeof form, string>>>({})
const booking = ref<Booking | null>(null)

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isConflict(error: unknown) {
  return (error as { status?: number } | null)?.status === 409
}

const {
  mutate: createBooking,
  isLoading: isBooking,
  error: bookingError,
  reset: resetBooking,
} = useBookingsCreate({
  mutation: {
    onSuccess: (response) => {
      booking.value = response.data
      queryCache.invalidateQueries({
        key: getMeetingTypesSlotsQueryKey(response.data.meetingTypeId),
      })
    },
    onError: (error) => {
      if (isConflict(error) && meetingTypeId.value) {
        queryCache.invalidateQueries({
          key: getMeetingTypesSlotsQueryKey(meetingTypeId.value),
        })
        router.push({
          name: 'home',
          query: { meetingTypeId: meetingTypeId.value, conflict: '1' },
        })
      }
    },
  },
})

function validate() {
  const next: typeof errors.value = {}
  const name = form.guestName.trim()

  if (name.length < 1 || name.length > 100) {
    next.guestName = 'Имя: от 1 до 100 символов'
  }
  if (!EMAIL_PATTERN.test(form.guestEmail.trim())) {
    next.guestEmail = 'Укажите корректный email'
  }

  errors.value = next
  return Object.keys(next).length === 0
}

function submit() {
  resetBooking()
  if (!validate() || !meetingTypeId.value || !start.value) {
    return
  }
  createBooking({
    createBooking: {
      meetingTypeId: meetingTypeId.value,
      start: start.value,
      guestName: form.guestName.trim(),
      guestEmail: form.guestEmail.trim(),
    },
  })
}
</script>

<template>
  <main class="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-2xl font-semibold">Запись на звонок</h1>
    </header>

    <Card v-if="!meetingTypeId || !selectedTime">
      <CardHeader>
        <CardTitle>Слот не выбран</CardTitle>
        <CardDescription>Вернитесь к календарю и выберите свободное время.</CardDescription>
      </CardHeader>
    </Card>

    <Card v-else-if="booking">
      <CardHeader>
        <CardTitle>Вы записаны</CardTitle>
      </CardHeader>
      <CardContent>
        <dl class="grid gap-3 sm:grid-cols-[max-content_1fr] sm:gap-x-6">
          <dt class="text-muted-foreground">Тип встречи</dt>
          <dd>{{ meetingTypeTitle }}</dd>
          <dt class="text-muted-foreground">Дата и время</dt>
          <dd class="capitalize">{{ formatDateTime(booking.start) }}</dd>
          <dt class="text-muted-foreground">Имя</dt>
          <dd>{{ booking.guestName }}</dd>
          <dt class="text-muted-foreground">Email</dt>
          <dd>{{ booking.guestEmail }}</dd>
        </dl>
      </CardContent>
    </Card>

    <Card v-else-if="meetingTypesPending">
      <CardHeader>
        <CardTitle>Загружаем тип встречи…</CardTitle>
      </CardHeader>
    </Card>

    <Alert v-else-if="meetingTypesError" variant="destructive">
      <AlertDescription>Не удалось загрузить тип встречи. Обновите страницу.</AlertDescription>
    </Alert>

    <Alert v-else-if="!meetingTypeTitle" variant="destructive">
      <AlertDescription>Тип встречи не найден. Вернитесь к списку типов.</AlertDescription>
    </Alert>

    <Card v-else>
      <CardHeader>
        <CardTitle>{{ meetingTypeTitle }}</CardTitle>
        <CardDescription class="capitalize">{{ selectedTime }}</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
          <div class="flex flex-col gap-2">
            <Label for="guestName">Имя</Label>
            <Input id="guestName" v-model="form.guestName" :aria-invalid="!!errors.guestName" />
            <p v-if="errors.guestName" class="text-sm text-destructive">{{ errors.guestName }}</p>
          </div>

          <div class="flex flex-col gap-2">
            <Label for="guestEmail">Email</Label>
            <Input
              id="guestEmail"
              v-model="form.guestEmail"
              type="email"
              :aria-invalid="!!errors.guestEmail"
            />
            <p v-if="errors.guestEmail" class="text-sm text-destructive">{{ errors.guestEmail }}</p>
          </div>

          <Alert v-if="bookingError" variant="destructive">
            <AlertDescription>Не удалось записаться. Попробуйте ещё раз.</AlertDescription>
          </Alert>

          <Button type="submit" class="self-start" :disabled="isBooking">
            {{ isBooking ? 'Записываем…' : 'Записаться' }}
          </Button>
        </form>
      </CardContent>
    </Card>

    <Button as-child variant="outline" class="self-start">
      <RouterLink to="/">Назад к типам встреч</RouterLink>
    </Button>
  </main>
</template>
