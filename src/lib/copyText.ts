export async function copyText(text: string, visibleText: HTMLElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall back to copying the on-screen text when clipboard access is unavailable.
  }

  const selection = window.getSelection();
  if (!visibleText?.isConnected || !selection) return false;

  const range = document.createRange();
  range.selectNodeContents(visibleText);
  selection.removeAllRanges();
  selection.addRange(range);

  try {
    if (document.execCommand("copy")) {
      selection.removeAllRanges();
      return true;
    }
  } catch {
    // Keep the text selected for manual copying.
  }
  return false;
}
