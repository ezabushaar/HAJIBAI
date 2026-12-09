"use client";

import { useFormStatus } from "react-dom";

// A submit button that cannot be pressed twice while the form is being sent. When a form has more
// than one button (for example "Save" and "Take offline"), give each a name and value: only the
// button that was pressed shows the pending text, and all of them are disabled while it runs.
export function SubmitButton({
  className,
  children,
  pendingText,
  name,
  value,
  disabled,
}: {
  className?: string;
  children: React.ReactNode;
  pendingText: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button name={name} value={value} className={className} disabled={pending || disabled} aria-disabled={pending || disabled}>
      {mine ? pendingText : children}
    </button>
  );
}
