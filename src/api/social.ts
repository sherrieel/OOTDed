import { supabase } from "../lib/supabase";

/**
 * Likes and comments on outfit posts (see the social migration). Everyone can read them; row-level
 * security only lets a signed-in user like and comment as their own profile, and delete only
 * their own comments. Functions throw an Error with a message for the person on failure.
 */

export interface Comment {
  id: string;
  outfitId: string;
  profileId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  body: string;
  createdAt: string;
}

export const COMMENT_MAX = 500;

const db = () => {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
};

function check(error: { message: string } | null, action: string) {
  if (!error) return;
  if (/fetch|network/i.test(error.message))
    throw new Error(`Couldn’t ${action}: can’t reach OOTDed. Check your connection.`);
  if (/relation .* does not exist|schema cache/i.test(error.message))
    throw new Error(
      `Couldn’t ${action}: likes and comments aren’t set up yet (run the social SQL migration).`,
    );
  throw new Error(`Couldn’t ${action}: ${error.message}`);
}

/** Every like, as [outfit id, profile id] pairs (small enough to load at once for this app). */
export async function fetchLikes(): Promise<{ outfitId: string; profileId: string }[]> {
  const { data, error } = await db().from("outfit_likes").select("outfit_id, profile_id");
  check(error, "load likes");
  return data!.map((r) => ({ outfitId: r.outfit_id as string, profileId: r.profile_id as string }));
}

/** Number of comments on each look. */
export async function fetchCommentCounts(): Promise<Map<string, number>> {
  const { data, error } = await db().from("outfit_comments").select("outfit_id");
  check(error, "load comments");
  const counts = new Map<string, number>();
  for (const r of data!)
    counts.set(r.outfit_id as string, (counts.get(r.outfit_id as string) ?? 0) + 1);
  return counts;
}

export async function setLiked(outfitId: string, profileId: string, liked: boolean) {
  const { error } = liked
    ? await db()
        .from("outfit_likes")
        .upsert({ outfit_id: outfitId, profile_id: profileId }, { ignoreDuplicates: true })
    : await db()
        .from("outfit_likes")
        .delete()
        .eq("outfit_id", outfitId)
        .eq("profile_id", profileId);
  check(error, liked ? "like this look" : "remove your like");
}

const COMMENT_FIELDS =
  "id, outfit_id, profile_id, body, created_at, author:profiles ( username, display_name, avatar_url )";

interface CommentRow {
  id: string;
  outfit_id: string;
  profile_id: string;
  body: string;
  created_at: string;
  author: { username: string; display_name: string; avatar_url: string | null } | null;
}

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  outfitId: r.outfit_id,
  profileId: r.profile_id,
  username: r.author?.username ?? "unknown",
  displayName: r.author?.display_name ?? "",
  avatarUrl: r.author?.avatar_url ?? undefined,
  body: r.body,
  createdAt: r.created_at,
});

export async function fetchComments(outfitId: string): Promise<Comment[]> {
  const { data, error } = await db()
    .from("outfit_comments")
    .select(COMMENT_FIELDS)
    .eq("outfit_id", outfitId)
    .order("created_at")
    .overrideTypes<CommentRow[], { merge: false }>();
  check(error, "load comments");
  return data!.map(toComment);
}

export async function addComment(
  outfitId: string,
  profileId: string,
  body: string,
): Promise<Comment> {
  const { data, error } = await db()
    .from("outfit_comments")
    .insert({ outfit_id: outfitId, profile_id: profileId, body: body.trim() })
    .select(COMMENT_FIELDS)
    .single()
    .overrideTypes<CommentRow, { merge: false }>();
  check(error, "post your comment");
  return toComment(data!);
}

export async function deleteComment(id: string) {
  const { data, error } = await db().from("outfit_comments").delete().eq("id", id).select("id");
  check(error, "delete the comment");
  if (!data?.length) throw new Error("Couldn’t delete the comment: you can only delete your own.");
}
