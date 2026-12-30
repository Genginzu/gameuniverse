"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingButton } from "@/components/ui/loading-button";
import { apiClient } from "@/lib/api-client";

export interface MetascoreEditTarget {
  gameId: string;
  name: string;
  tbd: boolean;
}

interface MetascoreEditDialogProps {
  target: MetascoreEditTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

function parseMetascore(value: string): number | null {
  if (!/^\d{1,3}$/.test(value.trim())) return null;
  const score = Number(value);
  return score <= 100 ? score : null;
}

export function MetascoreEditDialog({ target, onClose, onSaved }: MetascoreEditDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-md">
        {target && (
          <MetascoreEditForm
            key={target.gameId}
            target={target}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MetascoreEditForm({
  target,
  onClose,
  onSaved,
}: MetascoreEditDialogProps & { target: MetascoreEditTarget }) {
  const t = useTranslations("admin.globalSync.metascoreTab.editDialog");
  const [value, setValue] = useState("");
  const [tbd, setTbd] = useState(target.tbd);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const score = parseMetascore(value);
  const canSave = tbd || score !== null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setIsSaving(true);
    setError(null);
    try {
      const body = tbd ? { tbd: true } : { metascore: score };
      await apiClient.put(`/api/admin/games/${target.gameId}/metascore`, body);
      onSaved();
    } catch {
      setError(t("error"));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{target.name}</DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <Label htmlFor="metascore-input">{t("label")}</Label>
        <Input
          id="metascore-input"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          autoFocus={!target.tbd}
          disabled={tbd}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("placeholder")}
          className="text-base"
        />
        {!tbd && value !== "" && score === null && (
          <p className="text-sm text-red-500">{t("invalid")}</p>
        )}
      </div>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg p-2 transition-all duration-300 hover:bg-gray-100/60 dark:hover:bg-gray-700/30">
        <Checkbox
          checked={tbd}
          onCheckedChange={(checked) => setTbd(checked === true)}
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium text-gray-900 dark:text-white">
            {t("tbd")}
          </span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">{t("tbdHint")}</span>
        </span>
      </label>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <DialogFooter className="flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
          {t("cancel")}
        </Button>
        <LoadingButton
          type="submit"
          loading={isSaving}
          loadingText={t("saving")}
          disabled={!canSave}
        >
          {t("save")}
        </LoadingButton>
      </DialogFooter>
    </form>
  );
}
