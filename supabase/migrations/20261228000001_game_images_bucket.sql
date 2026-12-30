-- Migration: Storage bucket for admin-uploaded game images (cover, background,
-- screenshots, artwork). Files live under `games/<game id>/`. The bucket is
-- public (served via direct URL, no SELECT policy, consistent with
-- 20260425000005). No client write policy: uploads go through signed upload
-- URLs issued by the admin route `/api/admin/games/[id]/images` (service role).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'game-images',
  'game-images',
  true,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;
