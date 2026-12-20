import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Календарь звонков" })
@server("http://localhost:3000", "Локальный сервер")
namespace CalendarBooking;

/** Тип встречи. Длительность — целое число минут от 15 до 240, кратное 15. */
model MeetingType {
  @format("uuid")
  id: string;

  @minLength(1)
  @maxLength(100)
  title: string;

  @minLength(0)
  @maxLength(500)
  description: string;

  @minValue(15)
  @maxValue(240)
  durationMinutes: int32;

  createdAt: utcDateTime;
}

/** Тело запроса на создание типа встречи. */
model CreateMeetingType {
  /** От 1 до 100 символов после обрезки пробелов по краям; строка из одних пробелов отклоняется. */
  @minLength(1)
  @maxLength(100)
  title: string;

  @minLength(0)
  @maxLength(500)
  description: string;

  /** Целое число минут от 15 до 240, кратное 15. */
  @minValue(15)
  @maxValue(240)
  durationMinutes: int32;
}

/** Свободный слот в UTC. */
model Slot {
  start: utcDateTime;
  end: utcDateTime;
}

/** Запись гостя на свободный слот. */
model Booking {
  @format("uuid")
  id: string;

  @format("uuid")
  meetingTypeId: string;

  start: utcDateTime;
  end: utcDateTime;

  @minLength(1)
  @maxLength(100)
  guestName: string;

  @format("email")
  guestEmail: string;

  createdAt: utcDateTime;
}

/** Тело запроса на создание записи. `start` — начало свободного слота в UTC. */
model CreateBooking {
  @format("uuid")
  meetingTypeId: string;

  start: utcDateTime;

  /** От 1 до 100 символов после обрезки пробелов по краям; строка из одних пробелов отклоняется. */
  @minLength(1)
  @maxLength(100)
  guestName: string;

  @format("email")
  guestEmail: string;
}

/** Тип встречи в предстоящей записи владельца. */
model OwnerBookingMeetingType {
  @format("uuid")
  id: string;

  title: string;

  durationMinutes: int32;
}

/** Предстоящая запись для владельца: тип встречи, интервал и данные гостя. */
model OwnerBooking {
  meetingType: OwnerBookingMeetingType;

  start: utcDateTime;
  end: utcDateTime;

  guestName: string;
  guestEmail: string;
}

model ErrorDetail {
  code: string;
  message: string;
}

/** Ответ с ошибкой. */
model ErrorResponse {
  error: ErrorDetail;
}

/** Слот уже занят или пересекается с существующей записью любого типа встречи. */
model ConflictErrorDetail {
  code: "conflict";
  message: string;
}

/** Ответ `409`: запись пересекается с существующей или слот не свободен. */
model ConflictErrorResponse {
  error: ConflictErrorDetail;
}

@route("/api/meeting-types")
namespace MeetingTypes {
  @get
  op list(): {
    @statusCode statusCode: 200;
    @body body: MeetingType[];
  };

  @post
  op create(@body body: CreateMeetingType): {
    @statusCode statusCode: 201;
    @body body: MeetingType;
  } | {
    @statusCode statusCode: 400;
    @body body: ErrorResponse;
  };

  /** Свободные слоты типа встречи на 14 дней, по возрастанию начала. Пустой массив — свободных слотов нет. */
  @route("/{id}/slots")
  @get
  op slots(@path @format("uuid") id: string): {
    @statusCode statusCode: 200;
    @body body: Slot[];
  } | {
    /** `id` не является UUID. */
    @statusCode statusCode: 400;
    @body body: ErrorResponse;
  } | {
    @statusCode statusCode: 404;
    @body body: ErrorResponse;
  };
}

/** Некорректное тело запроса: невалидные UUID, timestamp (только UTC), email или длина полей. Проверка выполняется до проверки слотов. */
model BookingInvalidRequest {
  @statusCode statusCode: 400;
  @body body: ErrorResponse;
}

/** Тип встречи с таким `meetingTypeId` не найден. */
model BookingMeetingTypeNotFound {
  @statusCode statusCode: 404;
  @body body: ErrorResponse;
}

/** Слот не свободен: занят другой записью, начинается в прошлом, вне окна записи, вне рабочих часов 10:00–18:00 МСК, не на 30-минутном шаге или заканчивается после 18:00 МСК. */
model BookingSlotNotFree {
  @statusCode statusCode: 409;
  @body body: ConflictErrorResponse;
}

@route("/api/bookings")
namespace Bookings {
  /**
   * Создать запись на свободный слот. `start` должен совпадать с одним из свободных слотов типа встречи.
   * Иначе ответ `409`: слот занят или пересекается с записью любого типа, начинается в прошлом, вне окна записи,
   * вне рабочих часов, не на 30-минутном шаге или заканчивается после 18:00 по Москве.
   */
  @post
  op create(@body body: CreateBooking): {
    @statusCode statusCode: 201;
    @body body: Booking;
  } | BookingInvalidRequest | BookingMeetingTypeNotFound | BookingSlotNotFree;
}

/** Ответ проверки работоспособности сервиса. */
model HealthResponse {
  status: "ok";
}

@route("/api/health")
namespace Health {
  /** Сервис запущен и отвечает. */
  @get
  op check(): {
    @statusCode statusCode: 200;
    @body body: HealthResponse;
  };
}

/** Календарные даты окна записи. Окно — 14 дат в `Europe/Moscow`, начиная с сегодняшней даты по Москве. Вычисляет сервер. */
model BookingWindowResponse {
  /** Ровно 14 дат `YYYY-MM-DD` по возрастанию. Первая — сегодня по Москве, каждая следующая — на один день позже. */
  @minItems(14)
  @maxItems(14)
  days: plainDate[];
}

@route("/api/booking-window")
namespace BookingWindow {
  /** Даты окна записи: 14 календарных дней в `Europe/Moscow`, начиная с сегодня. Дни без свободных слотов тоже входят в окно. */
  @get
  op get(): {
    @statusCode statusCode: 200;
    @body body: BookingWindowResponse;
  };
}

@route("/api/owner/bookings")
namespace OwnerBookings {
  /** Предстоящие записи всех типов встреч: заканчиваются позже текущего момента, по возрастанию начала. */
  @get
  op list(): {
    @statusCode statusCode: 200;
    @body body: OwnerBooking[];
  };
}
