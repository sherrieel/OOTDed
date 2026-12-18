import { supabase } from "../lib/supabase";

/**
 * Private messages between buyers and sellers (Supabase mode). Everything goes through
 * security-definer functions from the local_marketplace migration, which check that the caller
 * takes part in the conversation and that neither side has blocked the other.
 */

/** A conversation row as `my_conversations()` returns it. */
export interface ConversationRow {
  id: string;
  item_id: string | null;
  item_snapshot: Record<string, unknown> | null;
  created_at: string;
  last_message_at: string;
  other_id: string;
  other_username: string;
  other_display_name: string;
  other_avatar: string | null;
  other_location: string;
  other_is_demo: boolean;
  last_body: string | null;
  last_mine: boolean | null;
  unread: number;
  blocked_by_me: boolean;
  blocked_me: boolean;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

function db() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function friendly(message: string) {
  if (/fetch|network/i.test(message))
    return "Can’t reach OOTDed right now. Check your connection and try again.";
  if (/could not find the function|schema cache|does not exist/i.test(message))
    return "Messaging isn’t set up yet (run the local_marketplace SQL migration).";
  return message;
}

function check(error: { message: string } | null) {
  if (error) throw new Error(friendly(error.message));
}

export async function fetchConversations(): Promise<ConversationRow[]> {
  const { data, error } = await db().rpc("my_conversations");
  check(error);
  return (data ?? []) as ConversationRow[];
}

export async function fetchMessages(conversationId: string): Promise<MessageRow[]> {
  const { data, error } = await db()
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  check(error);
  return (data ?? []) as MessageRow[];
}

/** Finds or creates the conversation with a person (about one of their pieces, if given). */
export async function startConversation(recipientId: string, itemId?: string): Promise<string> {
  const { data, error } = await db().rpc("start_conversation", {
    p_recipient: recipientId,
    p_item: itemId ?? null,
  });
  check(error);
  return data as string;
}

export async function sendMessage(conversationId: string, body: string) {
  const { error } = await db().rpc("send_message", {
    p_conversation: conversationId,
    p_body: body,
  });
  check(error);
}

export async function markRead(conversationId: string) {
  const { error } = await db().rpc("mark_conversation_read", { p_conversation: conversationId });
  check(error);
}

export async function blockUser(profileId: string) {
  const { error } = await db().rpc("block_user", { p_profile: profileId });
  check(error);
}

export async function unblockUser(profileId: string) {
  const { error } = await db().rpc("unblock_user", { p_profile: profileId });
  check(error);
}

export async function reportUser(
  profileId: string,
  conversationId: string | null,
  reason: string,
  details: string,
) {
  const { error } = await db().rpc("report_user", {
    p_profile: profileId,
    p_conversation: conversationId,
    p_reason: reason,
    p_details: details,
  });
  check(error);
}

/** A seller's public profile, for the seller page (`#/seller/<username>`). */
export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatar?: string;
  location: string;
  isDemo: boolean;
}

export async function fetchPublicProfile(username: string): Promise<PublicProfile | null> {
  const { data, error } = await db()
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, location, is_demo")
    .eq("username", username)
    .maybeSingle();
  check(error);
  if (!data) return null;
  return {
    id: data.id,
    username: data.username,
    displayName: data.display_name || data.username,
    bio: data.bio ?? "",
    avatar: data.avatar_url || undefined,
    location: data.location ?? "",
    isDemo: !!data.is_demo,
  };
}
