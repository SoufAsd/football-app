/**
 * Validates and normalizes a Moroccan phone number (05/06/07... or +212 5/6/7...).
 * Returns formatted "06 12 34 56 78" on success, or null if invalid.
 */
export function normalizeMoroccanPhone(raw: string): string | null {
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  if (cleaned.startsWith('00212')) {
    cleaned = `0${cleaned.slice(5)}`;
  } else if (cleaned.startsWith('+212')) {
    cleaned = `0${cleaned.slice(4)}`;
  } else if (cleaned.startsWith('212')) {
    cleaned = `0${cleaned.slice(3)}`;
  }

  if (!/^0[567]\d{8}$/.test(cleaned)) {
    return null;
  }

  return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6, 8)} ${cleaned.slice(8, 10)}`;
}
