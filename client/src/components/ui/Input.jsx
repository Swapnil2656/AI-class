import { fieldClass } from './fieldStyles.js';

// React 19 passes `ref` as a normal prop, so React Hook Form's register() works directly.
export function Input({ invalid = false, className, ...props }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={fieldClass(invalid, className)}
      {...props}
    />
  );
}
