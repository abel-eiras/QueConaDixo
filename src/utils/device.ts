/**
 * Reliably detects phones and tablets (including iPadOS Safari that reports a Macintosh UA)
 * so QueConaDixo automatically selects lightweight models on mobile and high-accuracy models on desktop.
 */
export function detectIsMobile(): boolean {
  if (typeof navigator === 'undefined') return false;

  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (typeof nav.userAgentData?.mobile === 'boolean') {
    if (nav.userAgentData.mobile) return true;
  }

  const ua = navigator.userAgent ?? '';
  if (
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(
      ua
    )
  ) {
    return true;
  }

  // Catch iPadOS / touch tablets with coarse pointer & narrow/medium screen
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const coarseTouch =
      window.matchMedia('(pointer: coarse)').matches &&
      window.matchMedia('(max-width: 1024px)').matches;
    if (coarseTouch && navigator.maxTouchPoints > 1) {
      return true;
    }
  }

  return false;
}
