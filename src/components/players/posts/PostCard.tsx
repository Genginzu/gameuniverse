"use client";

import { useState } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Icon } from "@iconify/react";
import { LazyImage } from "@/components/ui/lazy-image";
import type { Post } from "@/types/post";
import { AppImage } from "@/components/ui/app-image";
import { PostContentRenderer } from "@/components/players/posts/PostContentRenderer";
import { PostMenu } from "./PostMenu";
import { ReportButton } from "@/components/shared/ReportButton";

interface PostCardProps {
  post: Post;
  playerName: string | null;
  playerAvatar: string | null;
  locale: string;
  isOwner: boolean;
  onDelete: (postId: string) => void;
}

export function PostCard({
  post,
  playerName,
  playerAvatar,
  locale,
  isOwner,
  onDelete,
}: PostCardProps) {
  const t = useTranslations("players.posts");
  const format = useFormatter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [imageError, setImageError] = useState(false);

  const createdAt = new Date(post.createdAt);
  const now = new Date();
  const safeDate = createdAt > now ? now : createdAt;
  const relativeDate = format.relativeTime(safeDate, now);
  const displayName = playerName || t("anonymousPlayer");

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(post.id);
    } finally {
      setIsDeleting(false);
      setShowMenu(false);
    }
  };

  return (
    <article className="border-editorial-line bg-editorial-2 rounded-lg border p-5">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="from-palette-primary-100 to-palette-accent-100 dark:from-palette-primary-900/30 dark:to-palette-accent-900/30 relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-linear-to-br">
            {playerAvatar ? (
              <LazyImage
                src={playerAvatar}
                alt={displayName}
                fill
                className="object-cover"
                sizes="40px"
                showSkeleton
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Icon icon="lucide:user" className="text-palette-primary-300 h-5 w-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
              {displayName}
            </p>
            <time
              dateTime={post.createdAt}
              className="text-xs text-gray-400 dark:text-slate-500"
              suppressHydrationWarning
            >
              {relativeDate}
            </time>
          </div>
        </div>

        {isOwner && (
          <PostMenu
            showMenu={showMenu}
            isDeleting={isDeleting}
            onToggle={() => setShowMenu((v) => !v)}
            onCancel={() => setShowMenu(false)}
            onConfirm={handleDelete}
            deleteLabel={t("deleteLabel")}
            cancelLabel={t("deleteCancel")}
            confirmLabel={t("deleteConfirm")}
          />
        )}
        {!isOwner && <ReportButton contentType="post" contentId={post.id} />}
      </div>

      <div className="pl-[52px]">
        {post.imageUrl && !imageError && (
          <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-md">
            <AppImage
              src={post.imageUrl}
              alt=""
              fill
              onError={() => setImageError(true)}
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 600px"
            />
          </div>
        )}

        <PostContentRenderer
          content={post.content}
          tags={post.tags}
          mentions={post.mentions}
          locale={locale}
        />
      </div>
    </article>
  );
}
