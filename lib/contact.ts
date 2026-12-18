/** E.164, the international standard and what 46elks needs: + and 8–15 digits. */
const E164 = /^\+[1-9]\d{7,14}$/;

/** The HTML standard's e-mail pattern (as in <input type="email">), plus a required top domain. */
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** The number without separators and with a country code (Swedish if none), possibly still incomplete. */
export function toInternational(phone: string): string {
  return phone
    .replace('(0)', '')
    .replace(/[\s().\/-]/g, '')
    .replace(/^00/, '+')
    .replace(/^0/, '+46')
    .replace(/^\+460/, '+46');
}

/** Phone numbers are stored and matched as E.164 (+46701234567); null if it isn't one. */
export function normalizePhone(phone: string): string | null {
  const international = toInternational(phone);
  return E164.test(international) ? international : null;
}

/** E-mail addresses are stored trimmed and in lower case; null if it isn't one. */
export function normalizeEmail(email: string): string | null {
  const address = email.trim().toLowerCase();
  return EMAIL.test(address) ? address : null;
}
