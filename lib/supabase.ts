import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { decode } from 'base64-arraybuffer';
import { BikeData } from './bikeAnalysis';
import { normalizeEmail, normalizePhone, toInternational } from './contact';
import { shrinkForUpload } from './image';
import { InspectionState } from './inspection';
import {
  Customer,
  Job,
  JobListSendState,
  SavedCustomer,
  Task,
  JobStatus,
  jobTotal,
  JobComments,
} from './types';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Same setup as barcode-scanner: the session is kept on the device and the
// access token is renewed silently, so staff sign in once.
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Whether the signed-in login's store is on the service_staff allowlist.
 * An employee login counts through its admin's store.
 */
export async function isStaff(): Promise<boolean> {
  const { data, error } = await supabase.rpc('service_is_staff');
  if (error) {
    throw new Error(`Kunde inte kontrollera behörighet: ${error.message}`);
  }
  return data === true;
}

export type JobInput = {
  /** Row to update; null inserts a new row. */
  jobId: string | null;
  /** Uploaded photo; null keeps the row's current photo. */
  imagePath: string | null;
  transcript: string;
  inspectionTranscript: string;
  comments: JobComments;
  tasks: Task[];
  inspectionTasks: Task[];
  /** Customer row; undefined leaves the row's customer untouched. */
  customerId: string | null | undefined;
  bike: BikeData | null;
  bikeNumber: string;
  inspection: InspectionState;
};

/** Shrinks a photo, uploads it to the service bucket and returns its storage path. */
export async function uploadJobImage(imageUri: string): Promise<string> {
  const { base64, format } = await shrinkForUpload(imageUri);
  const imagePath = `photos/${Date.now()}.${format === 'webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage
    .from('service')
    .upload(imagePath, decode(base64), { contentType: `image/${format}` });
  if (error) {
    throw new Error(`Bilduppladdning misslyckades: ${error.message}`);
  }
  return imagePath;
}

/**
 * Auto-save of the current job. A new job is inserted as checked_in (the
 * bike is in the shop); an existing row is updated, and a booking moves from
 * booked to checked_in. Returns the row id.
 */
export async function saveJob({
  jobId,
  imagePath,
  transcript,
  inspectionTranscript,
  comments,
  tasks,
  inspectionTasks,
  customerId,
  bike,
  bikeNumber,
  inspection,
}: JobInput): Promise<string> {
  const fields = {
    transcript,
    inspection_transcript: inspectionTranscript,
    customer_comment: comments.customerComment,
    mechanic_comment: comments.mechanicComment,
    tasks,
    inspection_tasks: inspectionTasks,
    total: jobTotal(tasks, inspectionTasks),
    bike,
    bike_number: bikeNumber.trim() || null,
    inspection,
    ...(customerId !== undefined ? { customer_id: customerId } : {}),
    image_path: imagePath,
  };

  if (!jobId) {
    const { data, error } = await supabase
      .from('service_jobs')
      .insert({ ...fields, status: 'checked_in' })
      .select('id')
      .single();
    if (error) throw new Error(`Kunde inte spara: ${error.message}`);
    return data.id as string;
  }

  const { error } = await supabase.from('service_jobs').update(fields).eq('id', jobId);
  if (error) throw new Error(`Kunde inte spara: ${error.message}`);
  const { error: statusError } = await supabase
    .from('service_jobs')
    .update({ status: 'checked_in' })
    .eq('id', jobId)
    .eq('status', 'booked');
  if (statusError) throw new Error(`Kunde inte spara: ${statusError.message}`);
  return jobId;
}

type CustomerRow = {
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string;
};

function toCustomer(row: CustomerRow): Customer {
  return {
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone ?? '',
    email: row.email,
  };
}

/**
 * Creates the customer, or updates the store's one with the same phone. Returns its id.
 * Without a phone, the job's existing customer row (existingId) is updated so
 * repeated auto-saves don't create duplicates; with no such row a new one is created.
 */
export async function saveCustomer(
  customer: Customer,
  existingId: string | null | undefined
): Promise<string> {
  const row = {
    first_name: customer.firstName.trim(),
    last_name: customer.lastName.trim(),
    phone: normalizePhone(customer.phone),
    email: normalizeEmail(customer.email) ?? '',
  };
  const { data, error } =
    !row.phone && existingId
      ? await supabase
          .from('service_customer')
          .update(row)
          .eq('id', existingId)
          .select('id')
          .single()
      : await supabase
          .from('service_customer')
          .upsert(row, { onConflict: 'auth_user_id,phone' })
          .select('id')
          .single();
  if (error) {
    throw new Error(`Kunde inte spara kunden: ${error.message}`);
  }
  return data.id as string;
}

/** Customers whose name or phone contains the text, for autofill. */
export async function searchCustomers(text: string): Promise<SavedCustomer[]> {
  // Characters that would break the PostgREST or() filter.
  const term = text.trim().replace(/[,()*%\\]/g, '');
  if (term.length < 2) return [];
  const pattern = `%${term}%`;
  const phonePattern = `%${toInternational(term)}%`;
  const { data, error } = await supabase
    .from('service_customer')
    .select('id, first_name, last_name, phone, email')
    .or(`first_name.ilike.${pattern},last_name.ilike.${pattern},phone.ilike.${phonePattern}`)
    .order('first_name')
    .limit(6);
  if (error) {
    throw new Error(`Kunde inte söka kunder: ${error.message}`);
  }
  return (data as (CustomerRow & { id: string })[]).map((row) => ({ id: row.id, customer: toCustomer(row) }));
}

type JobRow = {
  id: string;
  created_at: string;
  booked_for: string | null;
  booking_number: string | null;
  transcript: string;
  inspection_transcript: string;
  customer_comment: string;
  mechanic_comment: string;
  tasks: Task[];
  inspection_tasks: Task[] | null;
  image_path: string | null;
  total: number;
  status: JobStatus;
  customer_id: string | null;
  customer: CustomerRow | null;
  bike: BikeData | null;
  bike_number: string | null;
  inspection: InspectionState | null;
  share_token: string;
  sent_to_customer_at: string | null;
  customer_responded_at: string | null;
  received_by: string | null;
  inspected_by: string | null;
  worked_by: string | null;
};

const JOB_COLUMNS =
  'id, created_at, booked_for, booking_number, transcript, inspection_transcript, customer_comment, mechanic_comment, tasks, inspection_tasks, image_path, total, status, customer_id, customer:service_customer(first_name, last_name, phone, email), bike, bike_number, inspection, share_token, sent_to_customer_at, customer_responded_at, received_by, inspected_by, worked_by';

function toJob(row: JobRow): Job {
  return {
    id: row.id,
    createdAt: row.created_at,
    bookedFor: row.booked_for,
    bookingNumber: row.booking_number,
    transcript: row.transcript,
    inspectionTranscript: row.inspection_transcript,
    customerComment: row.customer_comment,
    mechanicComment: row.mechanic_comment,
    tasks: row.tasks ?? [],
    inspectionTasks: row.inspection_tasks ?? [],
    imagePath: row.image_path,
    total: Number(row.total),
    status: row.status,
    customerId: row.customer_id,
    customer: row.customer ? toCustomer(row.customer) : null,
    bike: row.bike,
    bikeNumber: row.bike_number ?? '',
    inspection: row.inspection ?? {},
    shareToken: row.share_token,
    sentToCustomerAt: row.sent_to_customer_at,
    customerRespondedAt: row.customer_responded_at,
    stepEmployees: { note: row.received_by, inspect: row.inspected_by, jobList: row.worked_by },
  };
}

/** Fetches saved jobs, newest first, optionally only one status, bike tag or customer. */
export async function fetchJobs({
  status,
  bikeNumber,
  customerId,
}: { status?: JobStatus; bikeNumber?: string; customerId?: string } = {}): Promise<Job[]> {
  await pendingStatusWrites;
  let query = supabase
    .from('service_jobs')
    .select(JOB_COLUMNS)
    .order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  if (bikeNumber) query = query.eq('bike_number', bikeNumber);
  if (customerId) query = query.eq('customer_id', customerId);
  const { data, error } = await query;

  if (error) {
    throw new Error(`Kunde inte hämta jobb: ${error.message}`);
  }

  return (data as unknown as JobRow[]).map(toJob);
}

/** The job whose id starts with these hex characters, as in its URL; null if there is none. */
export async function fetchJobByIdPrefix(prefix: string): Promise<Job | null> {
  await pendingStatusWrites;
  // uuid columns have no LIKE, so the prefix is matched as a range.
  const bound = (fill: string) =>
    prefix.padEnd(32, fill).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  const { data, error } = await supabase
    .from('service_jobs')
    .select(JOB_COLUMNS)
    .gte('id', bound('0'))
    .lte('id', bound('f'))
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Kunde inte hämta jobbet: ${error.message}`);
  return data ? toJob(data as unknown as JobRow) : null;
}

/**
 * Changes a job's status via the service_set_status RPC (the anon key
 * has no general UPDATE access on the table).
 */
export async function setJobStatus(
  id: string,
  status: JobStatus
): Promise<void> {
  const write = pendingStatusWrites.then(async () => {
    const { error } = await supabase.rpc('service_set_status', {
      job_id: id,
      new_status: status,
    });
    if (error) {
      throw new Error(`Kunde inte ändra status: ${error.message}`);
    }
  });
  pendingStatusWrites = write.catch(() => {});
  return write;
}

// Status writes run in order, and reads wait for them, so a reload never
// returns the status from before the latest change.
let pendingStatusWrites: Promise<void> = Promise.resolve();

/** The job's status as stored; null if the job no longer exists. */
export async function fetchJobStatus(id: string): Promise<JobStatus | null> {
  await pendingStatusWrites;
  const { data, error } = await supabase
    .from('service_jobs')
    .select('status')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Kunde inte hämta status: ${error.message}`);
  return (data?.status as JobStatus | undefined) ?? null;
}

type JobListRow = {
  share_token: string;
  tasks: Task[] | null;
  inspection_tasks: Task[] | null;
  sent_inspection_tasks: Task[] | null;
  sent_to_customer_at: string | null;
  verbal_approval_at: string | null;
};

/** The Jobblista of a job as stored, with its send state. */
export async function fetchJobList(
  id: string
): Promise<{ tasks: Task[]; inspectionTasks: Task[]; send: JobListSendState }> {
  const { data, error } = await supabase
    .from('service_jobs')
    .select('share_token, tasks, inspection_tasks, sent_inspection_tasks, sent_to_customer_at, verbal_approval_at')
    .eq('id', id)
    .single();
  if (error) throw new Error(`Kunde inte hämta jobblistan: ${error.message}`);
  const row = data as JobListRow;
  return {
    tasks: row.tasks ?? [],
    inspectionTasks: row.inspection_tasks ?? [],
    send: {
      shareToken: row.share_token,
      sentTasks: row.sent_inspection_tasks,
      sentAt: row.sent_to_customer_at,
      verbalApprovalAt: row.verbal_approval_at,
    },
  };
}

// Sending moves an early job to inspected; a verbal approval moves a job not
// yet approved to customer_approved. Later statuses are left as they are.
const BEFORE_INSPECTED: JobStatus[] = ['booked', 'checked_in', 'received'];
const BEFORE_APPROVED: JobStatus[] = [...BEFORE_INSPECTED, 'inspected', 'awaiting_customer'];

async function setStatusIfIn(id: string, status: JobStatus, from: JobStatus[]): Promise<void> {
  const { error } = await supabase
    .from('service_jobs')
    .update({ status })
    .eq('id', id)
    .in('status', from);
  if (error) throw new Error(error.message);
}

/**
 * "Skicka till kund": stores the Jobblista as sent, so the customer page shows
 * it, and reopens the customer's 2 h answer window. The SMS is sent separately.
 */
export async function sendJobList(id: string, inspectionTasks: Task[]): Promise<string> {
  const sentAt = new Date().toISOString();
  const { error } = await supabase
    .from('service_jobs')
    .update({
      inspection_tasks: inspectionTasks,
      sent_inspection_tasks: inspectionTasks,
      sent_to_customer_at: sentAt,
      verbal_approval_at: null,
      customer_responded_at: null,
    })
    .eq('id', id);
  if (error) throw new Error(`Kunde inte skicka jobblistan: ${error.message}`);
  await setStatusIfIn(id, 'inspected', BEFORE_INSPECTED).catch((err) => {
    throw new Error(`Kunde inte ändra status: ${err.message}`);
  });
  return sentAt;
}

/**
 * "Muntligt godkänt av kund": the given list (unanswered tasks already set to
 * godkänd) becomes the sent version without sending it again.
 */
export async function approveJobListVerbally(
  id: string,
  inspectionTasks: Task[]
): Promise<string> {
  const approvedAt = new Date().toISOString();
  const { error } = await supabase
    .from('service_jobs')
    .update({
      inspection_tasks: inspectionTasks,
      sent_inspection_tasks: inspectionTasks,
      verbal_approval_at: approvedAt,
    })
    .eq('id', id);
  if (error) throw new Error(`Kunde inte spara godkännandet: ${error.message}`);
  await setStatusIfIn(id, 'customer_approved', BEFORE_APPROVED).catch((err) => {
    throw new Error(`Kunde inte ändra status: ${err.message}`);
  });
  return approvedAt;
}

/** A recreated Jobblista is unsent again; the customer page stops showing the old one. */
export async function clearJobListSent(id: string): Promise<void> {
  const { error } = await supabase
    .from('service_jobs')
    .update({
      sent_inspection_tasks: null,
      sent_to_customer_at: null,
      verbal_approval_at: null,
      customer_responded_at: null,
    })
    .eq('id', id);
  if (error) throw new Error(`Kunde inte nollställa jobblistan: ${error.message}`);
}

/** Saves the job's Kundkommentar and Verkstadskommentar. */
export async function updateJobComments(id: string, comments: JobComments): Promise<void> {
  const { error } = await supabase
    .from('service_jobs')
    .update({
      customer_comment: comments.customerComment,
      mechanic_comment: comments.mechanicComment,
    })
    .eq('id', id);
  if (error) {
    throw new Error(`Kunde inte spara kommentaren: ${error.message}`);
  }
}

/** Permanently deletes a job row. */
export async function deleteJob(id: string): Promise<void> {
  const { error } = await supabase.from('service_jobs').delete().eq('id', id);
  if (error) {
    throw new Error(`Kunde inte ta bort jobbet: ${error.message}`);
  }
}

/** Public URL for a photo in the service bucket. */
export function jobImageUrl(imagePath: string | null): string | null {
  if (!imagePath) return null;
  return supabase.storage.from('service').getPublicUrl(imagePath).data
    .publicUrl;
}

/** Width of the thumbnails on the job cards and in the job detail, in pixels. */
const THUMB_WIDTH = 320;

/** Public URL for a small version of a photo, resized (and cached) by Supabase. */
export function jobThumbUrl(imagePath: string | null): string | null {
  if (!imagePath) return null;
  return supabase.storage
    .from('service')
    .getPublicUrl(imagePath, { transform: { width: THUMB_WIDTH } }).data.publicUrl;
}
