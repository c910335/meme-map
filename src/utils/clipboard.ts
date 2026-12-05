/**
 * Safely copy text to clipboard with modern Async Clipboard API and legacy fallback.
 * Works seamlessly in Secure Contexts (HTTPS / localhost), non-secure LAN HTTP,
 * and inside modal <dialog> top-layer elements where document.body is inert.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  // 1. Try modern Async Clipboard API if available in secure context
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below if permission denied or rejected
    }
  }

  // 2. Legacy fallback using invisible textarea + document.execCommand('copy')
  // Mount inside open <dialog> if present so focus/select works while document.body is inert
  if (typeof document !== 'undefined') {
    const previousFocus = document.activeElement as HTMLElement | null;
    const container = document.querySelector('dialog[open]') ?? document.body;
    let textArea: HTMLTextAreaElement | null = null;

    try {
      textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.top = '0';
      textArea.style.left = '0';
      textArea.style.width = '2em';
      textArea.style.height = '2em';
      textArea.style.padding = '0';
      textArea.style.border = 'none';
      textArea.style.outline = 'none';
      textArea.style.boxShadow = 'none';
      textArea.style.background = 'transparent';
      textArea.style.opacity = '0';
      textArea.setAttribute('readonly', '');
      container.appendChild(textArea);

      textArea.focus({ preventScroll: true });
      textArea.select();
      textArea.setSelectionRange(0, 99999); // For iOS Safari

      return document.execCommand('copy');
    } catch (err) {
      console.warn('Fallback copy to clipboard failed:', err);
      return false;
    } finally {
      if (textArea && textArea.parentNode) {
        textArea.parentNode.removeChild(textArea);
      }
      if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  return false;
}
