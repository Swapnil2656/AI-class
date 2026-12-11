import { useCallback, useState } from 'react';

/**
 * Same shape as useQueryParams, but kept in component state: for lists embedded in another
 * page (e.g. a company's Contacts tab) whose filters should not take over the page URL.
 */
export function useLocalParams(defaults = {}) {
  const [params, setState] = useState(defaults);

  const setParams = useCallback((updates, { resetPage = !('page' in updates) } = {}) => {
    setState((current) => {
      const next = { ...current };
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === null || value === '') delete next[key];
        else next[key] = String(value);
      }
      if (resetPage) delete next.page;
      return next;
    });
  }, []);

  return [params, setParams];
}
