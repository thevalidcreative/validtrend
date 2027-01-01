const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML, XML and SVG, and drops control characters XML does not allow. */
export const escape = (text: string) =>
  // eslint-disable-next-line no-control-regex
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"']/g, (char) => ENTITIES[char]!);

export const statusLabel = { new: "New", rising: "Rising", peaking: "Peaking", steady: "Steady", fading: "Fading" } as const;
