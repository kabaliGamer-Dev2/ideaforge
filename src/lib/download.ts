/** Browser download helpers. One download per user gesture; never a loop. */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke after the click has been processed, not synchronously.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(
  filename: string,
  content: string,
  mime = "text/markdown;charset=utf-8",
): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}
