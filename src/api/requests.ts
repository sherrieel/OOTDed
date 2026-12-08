import { supabase } from "../lib/supabase";

/**
 * Purchase requests (see the requests_and_preferences migration). Only the buyer and the seller
 * can read a request; every change goes through a database function that checks who is asking.
 * No payment is involved. Functions throw an Error with a message for the person on failure.
 */

export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled";

export interface PurchaseRequest {
  id: string;
  itemId: string;
  status: RequestStatus;
  message: string;
  createdAt: string;
  /** "sent" when the signed-in person is the buyer, "received" when they are the seller. */
  direction: "sent" | "received";
  buyer: string;
  seller: string;
}

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  pending: "Waiting for the seller",
  accepted: "Accepted · held for you",
  declined: "Declined",
  cancelled: "Cancelled",
};

const db = () => {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
};

function check(error: { message: string } | null, action: string) {
  if (!error) return;
  const m = error.message;
  if (/fetch|network/i.test(m))
    throw new Error(`Couldn’t ${action}: can’t reach OOTDed. Check your connection.`);
  if (/function .* does not exist|schema cache|relation .* does not exist/i.test(m))
    throw new Error(
      `Couldn’t ${action}: purchase requests aren’t set up yet (run the requests SQL migration).`,
    );
  // The database functions raise messages written for people; pass those through.
  throw new Error(m);
}

interface Row {
  id: string;
  item_id: string;
  status: RequestStatus;
  message: string;
  created_at: string;
  buyer_id: string;
  seller_id: string;
  buyer: { username: string } | null;
  seller: { username: string } | null;
}

export async function fetchRequests(myProfileId: string): Promise<PurchaseRequest[]> {
  const { data, error } = await db()
    .from("purchase_requests")
    .select(
      "id, item_id, status, message, created_at, buyer_id, seller_id, buyer:profiles!purchase_requests_buyer_id_fkey(username), seller:profiles!purchase_requests_seller_id_fkey(username)",
    )
    .order("created_at", { ascending: false })
    .overrideTypes<Row[], { merge: false }>();
  check(error, "load purchase requests");
  return data!.map((r) => ({
    id: r.id,
    itemId: r.item_id,
    status: r.status,
    message: r.message,
    createdAt: r.created_at,
    direction: r.buyer_id === myProfileId ? "sent" : "received",
    buyer: r.buyer?.username ?? "unknown",
    seller: r.seller?.username ?? "unknown",
  }));
}

export async function requestToBuy(itemId: string, message: string) {
  const { error } = await db().rpc("request_to_buy", { p_item: itemId, p_message: message });
  check(error, "send your request");
}

export async function respondToRequest(id: string, accept: boolean) {
  const { error } = await db().rpc("respond_to_request", { p_request: id, p_accept: accept });
  check(error, accept ? "accept the request" : "decline the request");
}

export async function cancelRequest(id: string) {
  const { error } = await db().rpc("cancel_purchase_request", { p_request: id });
  check(error, "cancel your request");
}
