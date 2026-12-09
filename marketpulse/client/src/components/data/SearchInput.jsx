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
  const debounced = useDebounce(text, delay);
  const lastSent = useRef(value);

  useEffect(() => {
    const trimmed = debounced.trim();
    if (trimmed !== lastSent.current) {
      lastSent.current = trimmed;
      onSearch(trimmed);
    }
  }, [debounced, onSearch]);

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
