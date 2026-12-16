import { fetch } from 'expo/fetch';
import { supabase } from './supabase';

/**
 * BikeOffice backend for the same Supabase project the app signs in to:
 * staging.api.bikeoffice.se for staging, api.backoffice.techlara.se for production.
 */
export const API_URL = process.env.EXPO_PUBLIC_BIKEOFFICE_API_URL ?? 'https://staging.api.bikeoffice.se';

export async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Inte inloggad.');
  return token;
}

/** What went wrong, for staff to read. upstreamStatus is the AI provider's own answer. */
function failureReason(status: number, body: string): string {
  const upstreamStatus = Number(body.match(/"upstreamStatus":(\d+)/)?.[1]);
  if (upstreamStatus === 401 || upstreamStatus === 403) {
    return 'AI-nyckeln saknas eller är ogiltig på servern.';
  }
  if (status === 429 || upstreamStatus === 429) return 'För många anrop just nu, vänta en stund.';
  if (status === 401) return 'Inloggningen har gått ut, logga in igen.';
  if (status === 403) return 'Kontot har inte åtkomst.';
  return `AI-tjänsten svarade med fel ${upstreamStatus || status}.`;
}

/** Runs an AI call on the BikeOffice server, which holds the API keys and picks the model. */
export async function callServiceAi<T>(
  path: 'claude' | 'bike-photo' | 'item-kind' | 'transcribe',
  body: FormData | object,
  errorLabel: string
): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${API_URL}/api/service-ai/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    },
    body: isForm ? body : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${errorLabel}: ${failureReason(res.status, await res.text())}`);
  }
  return (await res.json()) as T;
}
