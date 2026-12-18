import type { BikeData } from './bikeAnalysis';
import type { InspectionState } from './inspection';
import type { ThreadMessage } from './messages';
import { supabase } from './supabase';
import type { JobStatus, Task } from './types';

/** Base URL of the hosted web build, e.g. https://kund.example.se */
const CUSTOMER_URL = (process.env.EXPO_PUBLIC_CUSTOMER_URL ?? '').replace(/\/$/, '');

export const WORKSHOP_NAME = process.env.EXPO_PUBLIC_WORKSHOP_NAME ?? 'Verkstaden';
export const WORKSHOP_PHONE = process.env.EXPO_PUBLIC_WORKSHOP_PHONE ?? '';

/** How long after the first answer the customer may still change it. */
const CHANGE_WINDOW_MS = 2 * 60 * 60 * 1000;

export function customerLink(shareToken: string): string {
  return `${CUSTOMER_URL}/k/${shareToken}`;
}

export function shareMessage(firstName: string, storeName: string, shareToken: string): string {
  const greeting = firstName.trim() ? `Hej ${firstName.trim()}!` : 'Hej!';
  return (
    `${greeting} ${storeName} har gått igenom din cykel. Här ser du vad som behöver ` +
    `göras och kan godkänna åtgärderna: ${customerLink(shareToken)}`
  );
}

/** The share token when the current web URL is a customer link (/k/<token>). */
export function tokenFromLocation(): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  const match = window.location.pathname.match(/^\/k\/([0-9a-f-]{36})\/?$/i);
  return match ? match[1] : null;
}

/** True when the customer link was opened with ?preview=1 (staff preview of the draft). */
export function isPreviewLocation(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  return new URLSearchParams(window.location.search).get('preview') === '1';
}

export type CustomerJob = {
  status: JobStatus;
  /** Tasks agreed at Mottagning. */
  tasks: Task[];
  /** The Jobblista as sent; null until "Skicka till kund". */
  inspectionTasks: Task[] | null;
  /** The current, possibly unsent Jobblista, for the staff preview; null for customers. */
  draftInspectionTasks: Task[] | null;
  sentAt: string | null;
  inspection: InspectionState;
  bike: BikeData | null;
  bikeNumber: string | null;
  imagePath: string | null;
  firstName: string | null;
  respondedAt: string | null;
  /** False once the job is closed, or when it has no customer. */
  canMessage: boolean;
};

export async function fetchCustomerJob(token: string): Promise<CustomerJob | null> {
  const { data, error } = await supabase.rpc('service_customer_job', { token });
  if (error) throw new Error(error.message);
  return (data as CustomerJob | null) ?? null;
}

export async function sendCustomerResponse(
  token: string,
  approvals: Record<string, 'godkänd' | 'nekad'>,
  /** Choice id -> picked product id. */
  picks: Record<string, string>
): Promise<void> {
  const { error } = await supabase.rpc('service_customer_respond', { token, approvals, picks });
  if (error) {
    throw new Error(
      error.message.includes('locked')
        ? 'Svaret kan inte längre ändras. Kontakta verkstaden.'
        : 'Kunde inte skicka svaret. Försök igen.'
    );
  }
}

/** Longest message a customer may send; same limit as service_customer_send_message. */
export const CUSTOMER_MESSAGE_MAX = 1000;

/** The messages about this job, oldest first. */
export async function fetchCustomerMessages(token: string): Promise<ThreadMessage[]> {
  const { data, error } = await supabase.rpc('service_customer_messages', { token });
  if (error) throw new Error('Kunde inte hämta meddelandena. Försök igen.');
  return data as ThreadMessage[];
}

export async function sendCustomerMessage(token: string, body: string): Promise<ThreadMessage> {
  const { data, error } = await supabase.rpc('service_customer_send_message', { token, body });
  if (error) {
    throw new Error(
      error.message.includes('rate_limited')
        ? 'Du har skickat många meddelanden. Vänta en stund eller ring verkstaden.'
        : error.message.includes('locked')
          ? 'Jobbet är avslutat. Kontakta verkstaden om du har frågor.'
          : 'Kunde inte skicka meddelandet. Försök igen.'
    );
  }
  return data as ThreadMessage;
}

/** When the answer stops being changeable, or null if it is changeable without time limit (no answer yet). */
export function changeDeadline(respondedAt: string | null): Date | null {
  return respondedAt ? new Date(new Date(respondedAt).getTime() + CHANGE_WINDOW_MS) : null;
}

/**
 * Whether the customer may answer this task; same rule as service_customer_respond.
 * Before work starts: any task within the 2 h window. Under arbete: only
 * unanswered tasks (tilläggsorder), without time limit.
 */
export function canAnswerTask(job: CustomerJob, task: Task, now = new Date()): boolean {
  if (!job.inspectionTasks) return false;
  if (job.status === 'in_progress') return !task.approval;
  if (!['checked_in', 'received', 'inspected', 'awaiting_part', 'part_arrived', 'awaiting_customer', 'customer_approved'].includes(job.status)) return false;
  const deadline = changeDeadline(job.respondedAt);
  return !deadline || now < deadline;
}

/** Mottagning tasks may be denied with the list, but not once work has started. */
export function canAnswerReceptionTask(job: CustomerJob, now = new Date()): boolean {
  return job.status !== 'in_progress' && canAnswerTask(job, { approval: undefined } as Task, now);
}
