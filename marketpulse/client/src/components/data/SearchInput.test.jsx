import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchInput } from './SearchInput.jsx';

describe('SearchInput', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('calls onSearch once, after typing pauses', () => {
    const onSearch = vi.fn();
    render(<SearchInput onSearch={onSearch} delay={400} />);
    const input = screen.getByRole('searchbox', { name: 'Search' });

    fireEvent.change(input, { target: { value: 'ap' } });
    act(() => vi.advanceTimersByTime(200));
    fireEvent.change(input, { target: { value: 'apex ' } });
    act(() => vi.advanceTimersByTime(399));
    expect(onSearch).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onSearch).toHaveBeenCalledOnce();
    expect(onSearch).toHaveBeenCalledWith('apex');
  });

  it('follows an outside change to value without searching again', () => {
    const onSearch = vi.fn();
    const { rerender } = render(<SearchInput value="gol" onSearch={onSearch} />);
    const input = screen.getByRole('searchbox', { name: 'Search' });
    expect(input).toHaveValue('gol');

    // A new onSearch identity (as react-router gives on each URL change) must not resend "gol".
    rerender(<SearchInput value="" onSearch={(text) => onSearch(text)} />);
    expect(input).toHaveValue('');
    act(() => vi.advanceTimersByTime(400));
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('keeps a trailing space while its own search comes back as value', () => {
    const onSearch = vi.fn();
    const { rerender } = render(<SearchInput value="" onSearch={onSearch} />);
    const input = screen.getByRole('searchbox', { name: 'Search' });
    fireEvent.change(input, { target: { value: 'gold ' } });
    act(() => vi.advanceTimersByTime(400));
    expect(onSearch).toHaveBeenCalledWith('gold');

    rerender(<SearchInput value="gold" onSearch={onSearch} />);
    expect(input).toHaveValue('gold ');
    expect(onSearch).toHaveBeenCalledOnce();
  });
});
