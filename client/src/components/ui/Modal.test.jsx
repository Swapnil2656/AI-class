import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Modal } from './Modal.jsx';

function Harness() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Add user">
        <input aria-label="Name" />
        {/* Re-renders the parent, which passes a new onClose function each time. */}
        <button onClick={() => setCount((c) => c + 1)}>Re-render parent {count}</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('focuses the first field, keeps focus across parent re-renders, closes on Escape', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog', { name: 'Add user' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: /re-render parent/i }));
    await userEvent.type(screen.getByLabelText('Name'), 'Tara');
    expect(screen.getByLabelText('Name')).toHaveValue('Tara');
    expect(screen.getByLabelText('Name')).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('keeps Tab and Shift+Tab inside the open dialog', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const name = screen.getByLabelText('Name');
    const close = screen.getByRole('button', { name: 'Close' });
    const last = screen.getByRole('button', { name: /re-render parent/i });
    expect(name).toHaveFocus();

    await userEvent.tab();
    expect(last).toHaveFocus();
    // Past the last element: back to the first (the header's Close button), not the page.
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(last).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Open' })).not.toHaveFocus();
  });
});
