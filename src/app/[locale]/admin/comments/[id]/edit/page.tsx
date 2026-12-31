"use client";

import { useCallback, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { AdminCommentForm } from "@/components/admin/comments/AdminCommentForm";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";
import { useAdminCommentDetail } from "@/hooks/useAdminCommentDetail";

import type { CommentInput } from "@/lib/validations/comment";
import { Icon } from "@iconify/react";
import { ADMIN_FORM_PAGE } from "@/components/admin/shared/adminLayoutStyles";

export default function EditCommentPage() {
  const t = useTranslations("admin.comments");
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const commentId = params.id;

  const { comment, isLoading, hasError, isNotFound } = useAdminCommentDetail(commentId);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = useCallback(
    async (data: CommentInput) => {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/admin/comments/${commentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (!res.ok) throw new Error(`Failed to save comment (${res.status})`);

        toast({ title: t("editPage.success"), variant: "success" });
        router.push("/admin/comments");
      } catch {
        toast({ title: t("editPage.saveError"), variant: "destructive" });
      } finally {
        setIsSubmitting(false);
      }
    },
    [commentId, router, t]
  );

  const backButton = (
    <Button variant="ghost" size="sm" onClick={() => router.push("/admin/comments")}>
      <Icon icon="fa:arrow-left" className="mr-1 h-3 w-3" />
      {t("editPage.backToList")}
    </Button>
  );

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <LoadingSpinner size="lg" />
          <span className="text-gray-500 dark:text-gray-400">{t("editPage.loading")}</span>
        </div>
      </div>
    );
  }

  if (hasError || !comment) {
    return (
      <div className={ADMIN_FORM_PAGE}>
        <div className="mb-6 flex items-center gap-4">{backButton}</div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-800 dark:bg-red-900/20">
          <p className="text-red-600 dark:text-red-400">
            {isNotFound ? t("editPage.notFound") : t("editPage.errorGeneric")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={ADMIN_FORM_PAGE}>
      <div className="mb-6 flex items-center gap-4">
        {backButton}
        <h1 className="neon-text text-2xl font-bold text-gray-900 dark:text-white">
          {t("editPage.title")}
        </h1>
      </div>
      <div>
        <AdminCommentForm comment={comment} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
      </div>
    </div>
  );
}
