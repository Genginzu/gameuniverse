"use client";

import { AppImage } from "@/components/ui/app-image";
import { useEffect, useRef, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Icon } from "@iconify/react";

export interface PickerItem {
  id: string;
  label: string;
  image: string | null;
}

interface CharacterFormSearchPickerProps {
  title: string;
  placeholder: string;
  listLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  tooShort: boolean;
  searching: boolean;
  items: PickerItem[];
  /** Thumbnail shape: covers for games, round avatars for characters */
  imageClassName: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  t: (key: string) => string;
  emptyLabel: string;
}

function PickerStatus({ children }: { children: ReactNode }) {
  return <p className="py-3 text-center text-sm text-gray-400">{children}</p>;
}

/** Search panel of the games / relationships tabs; results come from the server. */
export function CharacterFormSearchPicker(props: CharacterFormSearchPickerProps) {
  const { title, placeholder, listLabel, query, onQueryChange, tooShort, searching } = props;
  const { items, imageClassName, onSelect, onClose, t, emptyLabel } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const renderResults = () => {
    if (tooShort) return <PickerStatus>{t("searchMinChars")}</PickerStatus>;
    if (searching && items.length === 0) {
      return (
        <div className="flex justify-center py-3">
          <LoadingSpinner size="sm" />
        </div>
      );
    }
    if (items.length === 0) return <PickerStatus>{emptyLabel}</PickerStatus>;
    return (
      <ul className="max-h-60 space-y-1 overflow-y-auto" role="listbox" aria-label={listLabel}>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => onSelect(item.id)}
              className="hover:bg-primary/10 dark:hover:bg-primary/20 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors"
            >
              {item.image && (
                <AppImage
                  src={item.image}
                  alt=""
                  width={32}
                  height={32}
                  className={`shrink-0 border border-gray-200 object-cover dark:border-gray-700 ${imageClassName}`}
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              )}
              <span className="truncate text-gray-900 dark:text-white">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-700/30 dark:bg-gray-900/20">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{title}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <Icon icon="fa:times" className="h-3 w-3" />
        </button>
      </div>
      <div className="relative mb-3">
        <Icon
          icon="fa:search"
          className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
        />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          className="pl-9 text-base"
        />
        {searching && items.length > 0 && (
          <span className="absolute top-1/2 right-3 -translate-y-1/2">
            <LoadingSpinner size="sm" />
          </span>
        )}
      </div>
      {renderResults()}
    </div>
  );
}
