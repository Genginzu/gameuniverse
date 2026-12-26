"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";

interface CoachCardProps {
  coach: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    averageRating: number;
    totalReviews: number;
    totalSessions: number;
    isVerified: boolean;
    games: Array<{ title: string; slug: string; coverImage: string | null }>;
    minPrice: number | null;
  };
}

export function CoachCard({ coach }: CoachCardProps) {
  const t = useTranslations("coaching.hub");

  return (
    <Link
      href={`/coaching/${coach.username}`}
      className="border-editorial-line bg-editorial-2 hover:border-editorial-accent/50 hover:bg-editorial-3 group flex flex-col rounded-xl border p-4 transition-all"
    >
      <div className="flex items-start gap-3">
        <div className="from-cta-from to-cta-to flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-sm font-bold text-white">
          {coach.avatarUrl ? (
            <AppImage
              src={coach.avatarUrl}
              alt=""
              width={48}
              height={48}
              className="size-12 rounded-full object-cover"
            />
          ) : (
            coach.username[0].toUpperCase()
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium text-white">
              {coach.displayName || coach.username}
            </span>
            {coach.isVerified && (
              <Icon icon="lucide:badge-check" className="text-editorial-accent size-4 shrink-0" />
            )}
          </div>
          <div className="text-editorial-muted flex items-center gap-3 text-xs">
            <span className="flex items-center gap-0.5 text-amber-400">
              <Icon icon="lucide:star" className="size-3" /> {coach.averageRating.toFixed(1)}
            </span>
            <span>
              {coach.totalSessions} {t("sessions")}
            </span>
          </div>
        </div>
        {coach.minPrice !== null && (
          <span className="text-editorial-accent shrink-0 text-sm font-semibold">
            {coach.minPrice}€
          </span>
        )}
      </div>

      {coach.bio && <p className="text-editorial-muted mt-3 line-clamp-2 text-xs">{coach.bio}</p>}

      {coach.games.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {coach.games.slice(0, 3).map((g) => (
            <span
              key={g.slug}
              className="text-editorial-muted rounded-full bg-white/10 px-2 py-0.5 text-xs"
            >
              {g.title}
            </span>
          ))}
          {coach.games.length > 3 && (
            <span className="text-editorial-muted text-xs">+{coach.games.length - 3}</span>
          )}
        </div>
      )}
    </Link>
  );
}
