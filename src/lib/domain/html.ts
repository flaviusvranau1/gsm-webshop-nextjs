/**
 * Escape user-supplied text before interpolating it into HTML (emails,
 * mostly). Prevents a submitter from injecting markup/links into the
 * shop's inbox messages. Pure — no I/O.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
