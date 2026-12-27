import { useEffect, useRef } from "react";

/**
 * Stop flag of a browser-driven batch loop. It turns true when the component
 * unmounts, so a loop left running after an SPA navigation (no Stop button any
 * more) ends after its current request. While `running`, closing or reloading
 * the tab asks for confirmation.
 */
export function useLoopStop(running: boolean) {
  const stopRef = useRef(false);

  useEffect(() => {
    return () => {
      stopRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const confirmLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [running]);

  return stopRef;
}
