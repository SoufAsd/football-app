/**
 * Validates and normalizes a Moroccan phone number (05/06/07... or +212 5/6/7...).
 * Returns formatted "+212 6XX XXX XXX" on success, or null if invalid.
 */
export function normalizeMoroccanPhone(raw: string): string | null {
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  if (cleaned.startsWith('00212')) {
    cleaned = `+212${cleaned.slice(5)}`;
  } else if (cleaned.startsWith('212')) {
    cleaned = `+212${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('0')) {
    cleaned = `+212${cleaned.slice(1)}`;
  }

  if (!/^\+212[567]\d{8}$/.test(cleaned)) {
    return null;
  }

  const local = cleaned.slice(4); // 9 digits starting with 5, 6, or 7
  return `+212 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 9)}`;
}
