"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import {
  COMMENT_MAX_LENGTH,
  commentSchema,
  commentValidationKey,
  type CommentInput,
} from "@/lib/validations/comment";
import { LoadingButton } from "@/components/ui/loading-button";
import type { AdminCommentDetail } from "@/types/admin-comments";

export interface AdminCommentFormProps {
  comment: AdminCommentDetail;
  /** Reports its own failures (toast): the form only validates and submits. */
  onSubmit: (data: CommentInput) => Promise<void>;
  isSubmitting: boolean;
}

export function AdminCommentForm({ comment, onSubmit, isSubmitting }: AdminCommentFormProps) {
  const t = useTranslations("admin.comments");

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CommentInput>({
    resolver: zodResolver(commentSchema),
    defaultValues: {
      content: comment.content,
    },
  });

  const contentValue = watch("content");
  const charCount = contentValue?.trim().length ?? 0;
  const errorMessage = errors.content?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
        <div>
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {t("editPage.playerLabel")}
          </span>
          <p className="text-gray-900 dark:text-white">
            {comment.playerName ?? t("anonymousPlayer")}
          </p>
        </div>
        <div>
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {t("editPage.characterLabel")}
          </span>
          <p className="text-gray-900 dark:text-white">{comment.characterName}</p>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="comment-content" className="text-foreground text-sm font-medium">
          {t("editPage.contentLabel")} <span className="text-destructive">*</span>
        </label>
        <textarea
          id="comment-content"
          {...register("content")}
          rows={6}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden"
          placeholder={t("editPage.contentPlaceholder")}
        />
        <div className="flex items-center justify-between">
          {errorMessage ? (
            <p role="alert" className="text-destructive text-sm">
              {t(`editPage.validation.${commentValidationKey(errorMessage)}`)}
            </p>
          ) : (
            <span />
          )}
          <span
            className={`text-xs ${charCount > COMMENT_MAX_LENGTH ? "text-destructive" : "text-muted-foreground"}`}
          >
            {charCount}/{COMMENT_MAX_LENGTH}
          </span>
        </div>
      </div>

      <LoadingButton type="submit" loading={isSubmitting} loadingText={t("editPage.saving")}>
        {t("editPage.save")}
      </LoadingButton>
    </form>
  );
}
