import type { EsportPredictionSummary, EsportUserPrediction } from "@/types/esport";

/** A correct prediction pays back this many times the stake (`settle_esport_match`). */
export const PREDICTION_PAYOUT_MULTIPLIER = 2;

export function potentialPayout(amount: number): number {
  return amount * PREDICTION_PAYOUT_MULTIPLIER;
}

function netGainOf(prediction: EsportUserPrediction): number {
  if (prediction.status === "won") return prediction.payout - prediction.amount;
  if (prediction.status === "lost") return -prediction.amount;
  return 0;
}

/** Counts and net gain of a player's predictions; cancelled and pending ones never move the net. */
export function summarizePredictions(predictions: EsportUserPrediction[]): EsportPredictionSummary {
  const pending = predictions.filter((p) => p.status === "pending").length;
  const won = predictions.filter((p) => p.status === "won").length;
  const lost = predictions.filter((p) => p.status === "lost").length;
  const settled = won + lost;

  return {
    pending,
    won,
    accuracyRate: settled > 0 ? Math.round((won / settled) * 100) : null,
    netGain: predictions.reduce((sum, p) => sum + netGainOf(p), 0),
  };
}
