import { useEffect, useRef, useState } from 'react';
import { useDebounce } from '../../hooks/useDebounce.js';
import { Input } from '../ui/Input.jsx';

/** Calls onSearch only after typing pauses for `delay` ms, so lists are not refetched per key. */
export function SearchInput({
  value = '',
  onSearch,
  placeholder = 'Search…',
  delay = 400,
  label = 'Search',
}) {
  const [text, setText] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const debounced = useDebounce(text, delay);
  const lastSent = useRef(value);

  // Follow `value` when it changes from outside (e.g. "Clear filters" or the back button), but not
  // when it is just our own search coming back, so a trailing space being typed is kept.
  if (value !== prevValue) {
    setPrevValue(value);
    if (value !== text.trim()) setText(value);
  }

  // Callers' onSearch often changes identity whenever the URL changes; keep the latest in a ref so
  // the search effect runs only when the debounced text changes, never with stale text.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  // Declared first so it runs before the effect below and stops it re-sending an outside value.
  useEffect(() => {
    lastSent.current = value;
  }, [value]);

  useEffect(() => {
    const trimmed = debounced.trim();
    if (trimmed !== lastSent.current) {
      lastSent.current = trimmed;
      onSearchRef.current(trimmed);
    }
  }, [debounced]);

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(event) => setText(event.target.value)}
      className="sm:max-w-xs"
    />
  );
}
