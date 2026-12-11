import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * List filters, sort and page live in the URL (architecture §3.7) so links can be shared and
 * the back button works. Empty values are removed; changing a filter returns to page 1.
 */
export function useQueryParams(defaults = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  // `defaults` is usually an inline object, so it is compared by content.
  const defaultsKey = JSON.stringify(defaults);
  const params = useMemo(
    () => ({ ...JSON.parse(defaultsKey), ...Object.fromEntries(searchParams) }),
    [searchParams, defaultsKey],
  );

  const setParams = useCallback(
    (updates, { resetPage = !('page' in updates) } = {}) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(updates)) {
          if (value === undefined || value === null || value === '') next.delete(key);
          else next.set(key, String(value));
        }
        if (resetPage) next.delete('page');
        return next;
      });
    },
    [setSearchParams],
  );

  return [params, setParams];
}
