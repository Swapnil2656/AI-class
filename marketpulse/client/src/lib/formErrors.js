/**
 * Puts server validation details ({ field, message }) onto React Hook Form fields.
 * Returns true when at least one known field received an error.
 */
export function applyServerErrors(error, setError, fields) {
  let applied = false;
  for (const detail of error?.details ?? []) {
    if (fields.includes(detail.field)) {
      setError(detail.field, { type: 'server', message: capitalize(detail.message) });
      applied = true;
    }
  }
  return applied;
}

const capitalize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);
