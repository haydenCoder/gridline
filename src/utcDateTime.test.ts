import { describe, expect, it } from "vitest";
import {
  utcDateTimeLocalValue,
  utcTimestampFromDateTimeLocal,
} from "./utcDateTime";

describe("UTC editor values", () => {
  it("converts canonical UTC to a native input without losing milliseconds", () => {
    expect(utcDateTimeLocalValue("2026-12-08T14:30:00.123Z")).toBe(
      "2026-12-08T14:30:00.123",
    );
    expect(utcTimestampFromDateTimeLocal("2026-12-08T14:30:00.123")).toBe(
      "2026-12-08T14:30:00.123Z",
    );
  });

  it("treats native minutes and seconds as UTC and leaves invalid text for validation", () => {
    expect(utcTimestampFromDateTimeLocal("2026-12-08T14:30")).toBe(
      "2026-12-08T14:30:00Z",
    );
    expect(utcTimestampFromDateTimeLocal("2026-12-08T14:30:05")).toBe(
      "2026-12-08T14:30:05Z",
    );
    expect(utcTimestampFromDateTimeLocal("")).toBe("");
  });
});
