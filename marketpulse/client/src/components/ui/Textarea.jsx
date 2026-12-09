import { fieldClass } from './fieldStyles.js';

export function Textarea({ invalid = false, className, rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={fieldClass(invalid, className)}
      {...props}
    />
  );
}
