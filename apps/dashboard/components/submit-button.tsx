"use client";

import { useFormStatus } from "react-dom";

// A submit button that cannot be pressed twice while the form is being sent.
export function SubmitButton({ className, children, pendingText }: { className?: string; children: React.ReactNode; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
