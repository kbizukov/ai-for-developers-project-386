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

@route("/api/meeting-types")
namespace MeetingTypes {
  @get
  op list(): {
    @statusCode statusCode: 200;
    @body body: MeetingType[];
  };
}
