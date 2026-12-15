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
    throw new Error(`${errorLabel} (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  return (await res.json()) as T;
}
