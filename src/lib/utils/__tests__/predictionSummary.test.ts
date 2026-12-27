import { describe, it, expect } from "vitest";

import { potentialPayout, summarizePredictions } from "@/lib/utils/predictionSummary";
import type { EsportPredictionStatus, EsportUserPrediction } from "@/types/esport";

function prediction(status: EsportPredictionStatus, amount: number, payout = 0): EsportUserPrediction {
  return {
    id: `${status}-${amount}`,
    matchName: "A vs B",
    game: "LoL",
    predictedWinnerName: "A",
    amount,
    status,
    payout,
    createdAt: "2026-04-17T00:00:00Z",
  };
}

describe("potentialPayout", () => {
  it("doubles the stake", () => {
    expect(potentialPayout(15)).toBe(30);
  });
});

describe("summarizePredictions", () => {
  it("returns zeros and no accuracy for an empty list", () => {
    expect(summarizePredictions([])).toEqual({
      pending: 0,
      won: 0,
      accuracyRate: null,
      netGain: 0,
    });
  });

  it("counts pending and won predictions and computes the net gain on settled ones", () => {
    const summary = summarizePredictions([
      prediction("won", 10, 20),
      prediction("lost", 30),
      prediction("pending", 50),
      prediction("cancelled", 40),
      prediction("won", 5, 10),
    ]);

    expect(summary).toEqual({ pending: 1, won: 2, accuracyRate: 67, netGain: -15 });
  });

  it("ignores pending and cancelled predictions for the accuracy rate", () => {
    const summary = summarizePredictions([prediction("pending", 10), prediction("cancelled", 10)]);

    expect(summary.accuracyRate).toBeNull();
  });
});
