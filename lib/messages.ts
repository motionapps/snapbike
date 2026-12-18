import { supabase } from './supabase';
import { normalizePhone } from './contact';

/** false: messages are only saved in the thread, no SMS is sent. */
const SEND_SMS: boolean = true;

export type Message = {
  id: string;
  createdAt: string;
  customerId: string;
  /** The job it is about; the customer link only shows its own job's messages. */
  jobId: string | null;
  /** When someone in the store opened it; only used for incoming messages. */
  readAt: string | null;
  direction: 'out' | 'in';
  body: string;
};

/** What a thread shows; all the customer link gets. */
export type ThreadMessage = Pick<Message, 'id' | 'createdAt' | 'direction' | 'body'>;

/** One customer's thread in the overview: their latest message. */
export type Conversation = {
  customerId: string;
  name: string;
  phone: string;
  last: Message;
  /** The customer has written something nobody has opened. */
  unread: boolean;
};

type MessageRow = {
  id: string;
  created_at: string;
  customer_id: string;
  job_id: string | null;
  read_at: string | null;
  direction: 'out' | 'in';
  body: string;
};

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerId: row.customer_id,
    jobId: row.job_id,
    readAt: row.read_at,
    direction: row.direction,
    body: row.body,
  };
}

/** The customer row id for a phone number (customers are unique by phone). */
export async function customerIdByPhone(phone: string): Promise<string | null> {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  const { data, error } = await supabase
    .from('service_customer')
    .select('id')
    .eq('phone', normalized)
    .maybeSingle();
  if (error) throw new Error(`Kunde inte hämta kunden: ${error.message}`);
  return (data?.id as string | undefined) ?? null;
}

/** A customer's messages, oldest first. */
export async function fetchThread(customerId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('service_messages')
    .select('id, created_at, customer_id, job_id, read_at, direction, body')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Kunde inte hämta meddelanden: ${error.message}`);
  return (data as MessageRow[]).map(toMessage);
}

/** All conversations, the one with the latest message first. */
export async function fetchConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('service_messages')
    .select('id, created_at, customer_id, job_id, read_at, direction, body, customer:service_customer(first_name, last_name, phone)')
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Kunde inte hämta meddelanden: ${error.message}`);
  type Row = MessageRow & {
    customer: { first_name: string; last_name: string; phone: string | null } | null;
  };
  const seen = new Map<string, Conversation>();
  for (const row of data as unknown as Row[]) {
    const unread = row.direction === 'in' && !row.read_at;
    const newer = seen.get(row.customer_id);
    if (newer) {
      newer.unread ||= unread;
      continue;
    }
    const c = row.customer;
    seen.set(row.customer_id, {
      customerId: row.customer_id,
      name: c ? `${c.first_name} ${c.last_name}`.trim() : '',
      phone: c?.phone ?? '',
      last: toMessage(row),
      unread,
    });
  }
  return [...seen.values()];
}

/** How many customer messages nobody in the store has opened. */
export async function fetchUnreadCount(): Promise<number> {
  const { count, error } = await supabase
    .from('service_messages')
    .select('id', { count: 'exact', head: true })
    .eq('direction', 'in')
    .is('read_at', null);
  if (error) throw new Error(`Kunde inte hämta olästa meddelanden: ${error.message}`);
  return count ?? 0;
}

export async function markThreadRead(customerId: string): Promise<void> {
  const { error } = await supabase.rpc('service_mark_messages_read', { customer: customerId });
  if (error) throw new Error(`Kunde inte markera som läst: ${error.message}`);
}

/**
 * Calls onChange when a message in the store is added or read, and on every
 * (re)connect, as changes may have been missed. Returns the unsubscribe function.
 */
export function subscribeToMessages(onChange: () => void): () => void {
  const channel = supabase
    .channel('service_messages')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'service_messages' }, onChange)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onChange();
    });
  return () => void supabase.removeChannel(channel);
}

/** Sends an outgoing message as SMS (46elks, via the send-sms edge function) and stores it. */
export async function sendMessage(customerId: string, body: string, jobId: string | null): Promise<Message> {
  if (!SEND_SMS) {
    const { data, error } = await supabase
      .from('service_messages')
      .insert({ customer_id: customerId, job_id: jobId, direction: 'out', body: body.trim() })
      .select('id, created_at, customer_id, job_id, read_at, direction, body')
      .single();
    if (error) throw new Error(`Kunde inte spara meddelandet: ${error.message}`);
    return toMessage(data as MessageRow);
  }
  const { data, error } = await supabase.functions.invoke('send-sms', {
    body: { customerId, jobId, body: body.trim() },
  });
  if (error) {
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? `Kunde inte skicka: ${error.message}`);
  }
  return toMessage(data as MessageRow);
}

/** Messages the customer with this phone number; false if there is no such customer. */
export async function sendMessageToPhone(
  phone: string,
  body: string,
  jobId: string | null
): Promise<boolean> {
  const customerId = await customerIdByPhone(phone);
  if (!customerId) return false;
  await sendMessage(customerId, body, jobId);
  return true;
}
