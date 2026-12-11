/** Escapes user text so it matches literally inside a RegExp (search boxes). */
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
