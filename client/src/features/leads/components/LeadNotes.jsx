import { useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/formatters.js';
import { useAddLeadNote } from '../leads.hooks.js';

const MAX_NOTE = 2000;

/** Notes timeline (newest first) with an add-note form. Notes are append-only. */
export function LeadNotes({ lead }) {
  const toast = useToast();
  const addNote = useAddLeadNote();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Write a note first');
      return;
    }
    try {
      await addNote.mutateAsync({ id: lead._id, text: trimmed });
      setText('');
      setError('');
      toast.success('Note added');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const notes = [...(lead.notes ?? [])].reverse();

  return (
    <section aria-labelledby="lead-notes" className="rounded-lg bg-white p-4 ring-1 ring-slate-200">
      <h2 id="lead-notes" className="mb-3 text-sm font-semibold text-slate-900">
        Notes and interactions
      </h2>
      <form onSubmit={submit} noValidate className="mb-4 space-y-2">
        <label htmlFor="lead-note" className="sr-only">
          New note
        </label>
        <Textarea
          id="lead-note"
          value={text}
          maxLength={MAX_NOTE}
          invalid={Boolean(error)}
          aria-describedby={error ? 'lead-note-error' : undefined}
          placeholder="Call summary, next steps, objections…"
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError('');
          }}
        />
        {error && (
          <p id="lead-note-error" className="text-xs text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" size="sm" isLoading={addNote.isPending}>
            Add note
          </Button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p className="text-sm text-slate-500">No notes yet.</p>
      ) : (
        <ol className="space-y-3">
          {notes.map((note) => (
            <li key={note._id} className="border-l-2 border-indigo-200 pl-3">
              <p className="text-sm whitespace-pre-wrap text-slate-800">{note.text}</p>
              <p className="mt-1 text-xs text-slate-500">
                {note.author ? note.author.name : 'Website enquiry'} ·{' '}
                <time dateTime={note.createdAt}>{formatDateTime(note.createdAt)}</time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
