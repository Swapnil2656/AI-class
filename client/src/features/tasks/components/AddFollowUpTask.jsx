import { useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { TaskFormModal } from './TaskFormModal.jsx';

/** "Add follow-up task" on lead and company pages; the new task is linked to that record. */
export function AddFollowUpTask({ company, lead = null, variant = 'secondary', className }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} className={className} onClick={() => setOpen(true)}>
        + Add follow-up task
      </Button>
      <TaskFormModal open={open} link={{ company, lead }} onClose={() => setOpen(false)} />
    </>
  );
}
