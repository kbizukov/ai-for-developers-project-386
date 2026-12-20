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

model ErrorDetail {
  code: string;
  message: string;
}

/** Ответ с ошибкой. */
model ErrorResponse {
  error: ErrorDetail;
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
  op slots(@path id: string): {
    @statusCode statusCode: 200;
    @body body: Slot[];
  } | {
    @statusCode statusCode: 404;
    @body body: ErrorResponse;
  };
}
