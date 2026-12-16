// Hides any Stripe key that an error message repeats (Stripe shows part of the key it was given),
// so a logged error never carries one.
export function redactKeys(text: string): string {
  return text.replace(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9*]+/g, "$1_$2_[hidden]");
}
