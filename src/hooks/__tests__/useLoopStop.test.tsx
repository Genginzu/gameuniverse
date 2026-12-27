import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useLoopStop } from "@/hooks/useLoopStop";

describe("useLoopStop", () => {
  it("raises the stop flag when the component unmounts", () => {
    const { result, unmount } = renderHook(() => useLoopStop(true));
    expect(result.current.current).toBe(false);
    const stopRef = result.current;
    unmount();
    expect(stopRef.current).toBe(true);
  });

  it("asks before leaving the tab only while the loop runs", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");

    const { rerender } = renderHook(({ running }) => useLoopStop(running), {
      initialProps: { running: false },
    });
    expect(add).not.toHaveBeenCalledWith("beforeunload", expect.any(Function));

    rerender({ running: true });
    expect(add).toHaveBeenCalledWith("beforeunload", expect.any(Function));

    rerender({ running: false });
    expect(remove).toHaveBeenCalledWith("beforeunload", expect.any(Function));

    add.mockRestore();
    remove.mockRestore();
  });
});
