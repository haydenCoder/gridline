import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UtcClock from "./UtcClock";

describe("UTC clock isolation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T14:05:30.000Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("shows UTC time and advances without relying on a parent render", () => {
    const { container } = render(<UtcClock />);
    const clock = () => container.querySelector("time");
    expect(clock()).toHaveTextContent("14:05:30 UTC");
    expect(clock()).toHaveAttribute("dateTime", "2026-12-10T14:05:30.000Z");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(clock()).toHaveTextContent("14:05:31 UTC");
    expect(clock()).toHaveAttribute("dateTime", "2026-12-10T14:05:31.000Z");
  });

  it("owns one timer and clears it on unmount", () => {
    const { unmount } = render(<UtcClock />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
