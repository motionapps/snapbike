import { accessToken, API_URL } from './bikeofficeApi';
import { Job } from './types';

const dayFormat = new Intl.DateTimeFormat('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Inlämning tors 18 dec. · CN-4821", or null for a job that wasn't booked. */
export function bookingLabel(job: Job): string | null {
  if (!job.bookedFor) return null;
  const day = dayFormat.format(new Date(`${job.bookedFor}T00:00`));
  return [`Inlämning ${day}`, job.bookingNumber].filter(Boolean).join(' · ');
}

/** The sync still fetches this booking, so a deleted job would come back; it can only be cancelled. */
export function isUpcomingWebBooking(job: Job): boolean {
  return !!job.bookingNumber && !!job.bookedFor && job.bookedFor >= new Date().toLocaleDateString('sv-SE');
}

/** Fetches online bookings from the store's website into service_jobs. True if any job was added or cancelled. */
export async function syncBookings(): Promise<boolean> {
  const response = await fetch(`${API_URL}/api/service-bookings/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}` },
  });
  if (!response.ok) throw new Error('Kunde inte hämta bokningar från webbplatsen.');
  return (await response.json()).changed > 0;
}
