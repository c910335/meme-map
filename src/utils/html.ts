const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escape arbitrary text before interpolating into raw HTML strings (e.g. Leaflet popups).
 */
export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Normalize Traditional Chinese variants (臺 -> 台) and case for forgiving search matching.
 */
export function normalizeSearchText(text: string): string {
  return text.replace(/臺/g, '台').toLowerCase().trim();
}

/**
 * Wrap spoken quotes in 「...」 while preserving stage-direction descriptions starting with （動作：.
 */
export function formatQuote(quote: string): string {
  if (!quote) return '';
  return quote.startsWith('（動作：') ? quote : `「${quote}」`;
}
