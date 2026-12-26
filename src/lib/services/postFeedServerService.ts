/** Public posts feeds: recent posts, posts of a tag, tag substring search, trending tags. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { PostMention, PostWithAuthor, TagPostsResponse, TrendingTag } from "@/types/post";

type Client = SupabaseClient<Database>;

export const POSTS_PAGE_SIZE = 20;

const POST_SELECT =
  "id, player_id, content, image_url, created_at, updated_at, post_tags(tag), post_mentions(mentioned_player_id, profiles(id, username)), profiles(username, avatar_url)";

interface PostRow {
  id: string;
  player_id: string | null;
  content: string;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  post_tags: { tag: string }[];
  post_mentions: {
    mentioned_player_id: string;
    profiles: { id: string; username: string } | null;
  }[];
  profiles: { username: string | null; avatar_url: string | null } | null;
}

function transformRow(row: PostRow): PostWithAuthor {
  const mentions: PostMention[] = (row.post_mentions ?? [])
    .filter((m) => m.profiles !== null)
    .map((m) => ({ playerId: m.mentioned_player_id, username: m.profiles!.username }));

  return {
    id: row.id,
    playerId: row.player_id,
    content: row.content,
    imageUrl: row.image_url ?? null,
    tags: (row.post_tags ?? []).map((t) => t.tag),
    mentions,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorName: row.profiles?.username ?? null,
    authorAvatar: row.profiles?.avatar_url ?? null,
  };
}

export function emptyPostsPage(page: number): TagPostsResponse {
  return {
    posts: [],
    pagination: { currentPage: page, totalPages: 1, totalCount: 0, hasNextPage: false },
  };
}

function postsPage(rows: unknown, page: number, totalCount: number): TagPostsResponse {
  const posts = ((rows ?? []) as PostRow[]).map(transformRow);
  const totalPages = Math.max(1, Math.ceil(totalCount / POSTS_PAGE_SIZE));
  return {
    posts,
    pagination: { currentPage: page, totalPages, totalCount, hasNextPage: page < totalPages },
  };
}

async function fetchPostsByIds(supabase: Client, postIds: string[]) {
  return untypedTable(supabase, "player_posts")
    .select(POST_SELECT)
    .in("id", postIds)
    .order("created_at", { ascending: false });
}

/** Page of the posts carrying an exact normalized tag; null on a database error. */
export async function listPostsByTag(
  supabase: Client,
  tag: string,
  page: number
): Promise<TagPostsResponse | null> {
  const offset = (page - 1) * POSTS_PAGE_SIZE;
  const { count, error: countError } = await untypedTable(supabase, "post_tags")
    .select("id", { count: "exact", head: true })
    .eq("tag", tag);

  if (countError) {
    logger.error("Failed to count tag posts", { error: countError.message, tag });
    return null;
  }

  const totalCount = count ?? 0;
  if (totalCount === 0) return emptyPostsPage(page);

  const { data: tagRows, error: tagError } = await untypedTable(supabase, "post_tags")
    .select("post_id")
    .eq("tag", tag)
    .order("post_id", { ascending: false })
    .range(offset, offset + POSTS_PAGE_SIZE - 1);

  if (tagError) {
    logger.error("Failed to fetch tag post IDs", { error: tagError.message, tag });
    return null;
  }

  const postIds = (tagRows as unknown as { post_id: string }[]).map((r) => r.post_id);
  const { data, error } = await fetchPostsByIds(supabase, postIds);
  if (error) {
    logger.error("Failed to fetch tag posts", { error: error.message, tag });
    return null;
  }
  return postsPage(data, page, totalCount);
}

/** Page of the posts whose tags contain `search` (already normalized, ≥ 3 chars). */
export async function searchPostsByTag(
  supabase: Client,
  search: string,
  page: number
): Promise<TagPostsResponse | null> {
  const offset = (page - 1) * POSTS_PAGE_SIZE;
  // Escape LIKE wildcards so `_` / `%` are matched literally.
  const escaped = search.replace(/[%_]/g, (c) => `\\${c}`);
  const { data: matchRows, error: matchError } = await untypedTable(supabase, "post_tags")
    .select("post_id")
    .ilike("tag", `%${escaped}%`)
    .limit(1000);

  if (matchError) {
    logger.error("Failed to search tags", { error: matchError.message, search });
    return null;
  }

  const uniqueIds = [
    ...new Set((matchRows as unknown as { post_id: string }[]).map((r) => r.post_id)),
  ];
  if (uniqueIds.length === 0) return emptyPostsPage(page);

  const pageIds = uniqueIds.slice(offset, offset + POSTS_PAGE_SIZE);
  const { data, error } = await fetchPostsByIds(supabase, pageIds);
  if (error) {
    logger.error("Failed to fetch searched posts", { error: error.message, search });
    return null;
  }
  return postsPage(data, page, uniqueIds.length);
}

/** Page of the most recent posts; null on a database error. */
export async function listRecentPosts(
  supabase: Client,
  page: number
): Promise<TagPostsResponse | null> {
  const offset = (page - 1) * POSTS_PAGE_SIZE;
  const { count, error: countError } = await untypedTable(supabase, "player_posts").select("id", {
    count: "exact",
    head: true,
  });

  if (countError) {
    logger.error("Failed to count posts", { error: countError.message });
    return null;
  }

  const totalCount = count ?? 0;
  if (totalCount === 0) return emptyPostsPage(page);

  const { data, error } = await untypedTable(supabase, "player_posts")
    .select(POST_SELECT)
    .order("created_at", { ascending: false })
    .range(offset, offset + POSTS_PAGE_SIZE - 1);

  if (error) {
    logger.error("Failed to fetch posts", { error: error.message });
    return null;
  }
  return postsPage(data, page, totalCount);
}

/** Most used tags from `get_trending_post_tags`; null on a database error. */
export async function listTrendingTags(
  supabase: Client,
  limit: number
): Promise<TrendingTag[] | null> {
  const untypedClient = supabase as unknown as {
    rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await untypedClient.rpc("get_trending_post_tags", { tag_limit: limit });

  if (error) {
    logger.error("Failed to fetch trending tags", { error: (error as Error).message });
    return null;
  }

  return ((data ?? []) as { tag: string; post_count: number }[]).map((row) => ({
    tag: row.tag,
    count: Number(row.post_count),
  }));
}
