"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { potentialPayout } from "@/lib/utils/predictionSummary";
import type { EsportCalendarMatch } from "@/types/esport";

type Side = "opponent1" | "opponent2";

async function postPrediction(match: EsportCalendarMatch, side: Side, amount: number) {
  const winner = match[side];
  if (!winner?.pandascoreId) return false;
  const res = await fetch("/api/esport/predictions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      matchId: match.pandascoreId ?? match.id,
      matchName: match.name,
      game: match.game,
      predictedWinnerId: winner.pandascoreId,
      predictedWinnerName: winner.name,
      amount,
    }),
  });
  return res.ok;
}

export function CalendarMatchBetForm({ match }: { match: EsportCalendarMatch }) {
  const t = useTranslations("esport.calendar.prediction");
  const [selectedWinner, setSelectedWinner] = useState<Side | null>(null);
  const [amount, setAmount] = useState(10);
  const [placing, setPlacing] = useState(false);
  const [result, setResult] = useState<"success" | "error" | null>(null);

  const handlePlaceBet = async () => {
    if (!selectedWinner) return;
    setPlacing(true);
    setResult(null);
    try {
      setResult((await postPrediction(match, selectedWinner, amount)) ? "success" : "error");
    } catch {
      setResult("error");
    } finally {
      setPlacing(false);
    }
  };

  if (result === "success") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 p-3 text-sm font-medium text-emerald-300">
        <Icon icon="mdi:check-circle" className="size-5 shrink-0" />
        {t("success")}
      </div>
    );
  }

  return (
    <div className="border-editorial-line space-y-3 border-t pt-5">
      <h4 className="flex items-center gap-2 text-sm font-bold text-white">
        <Icon icon="mdi:dice-multiple" className="text-editorial-accent size-4" />
        {t("chooseWinner")}
      </h4>

      <div className="grid grid-cols-2 gap-2">
        {(["opponent1", "opponent2"] as const).map((side) => (
          <button
            key={side}
            type="button"
            onClick={() => setSelectedWinner(side)}
            className={`min-h-[44px] truncate rounded-xl border-2 px-3 py-2.5 text-sm font-semibold text-white transition-all ${
              selectedWinner === side
                ? "border-editorial-accent bg-editorial-accent/15"
                : "border-editorial-line bg-editorial-3 hover:border-editorial-accent/50"
            }`}
          >
            {match[side]?.acronym || match[side]?.name}
          </button>
        ))}
      </div>

      {selectedWinner && (
        <div className="space-y-2">
          <label htmlFor="calendar-bet-amount" className="text-editorial-muted text-xs font-medium">
            {t("amount")}
          </label>
          <input
            id="calendar-bet-amount"
            type="number"
            min={1}
            max={1000}
            value={amount}
            onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 1))}
            className="border-editorial-line bg-editorial-3 w-full rounded-xl border px-3 py-2.5 text-base text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--accent-rgb,var(--neon-primary)))]"
          />
          <p className="text-editorial-accent text-sm font-medium">
            {t("potentialWin", { amount: potentialPayout(amount) })}
          </p>
          <button
            type="button"
            onClick={handlePlaceBet}
            disabled={placing}
            className="btn-filled min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-bold transition-all disabled:opacity-50"
          >
            {placing ? t("placing") : t("placeBet", { amount })}
          </button>
        </div>
      )}

      {result === "error" && (
        <div className="flex items-center gap-2 rounded-xl bg-red-500/15 p-3 text-sm font-medium text-red-300">
          <Icon icon="mdi:alert-circle" className="size-5 shrink-0" />
          {t("error")}
        </div>
      )}
    </div>
  );
}
