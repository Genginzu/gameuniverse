/**
 * Preload for the "node" pass of scripts/dev/run-tests.ts (`*.test.ts` files).
 * `server-only` throws outside the `react-server` condition, which bun test
 * does not set: tests import server modules directly, so the guard is a no-op.
 */

import { vi } from "vitest";

vi.mock("server-only", () => ({}));
