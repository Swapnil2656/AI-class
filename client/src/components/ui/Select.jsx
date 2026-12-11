import { fieldClass } from './fieldStyles.js';

/** options: [{ value, label }]. `placeholder` adds an empty first option. */
export function Select({ options = [], placeholder, invalid = false, className, ...props }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={fieldClass(invalid, className)}
      {...props}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
