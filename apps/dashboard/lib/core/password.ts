// The rules a new password must meet. Pure, so the form, the action and the tests agree.
// 10 to 72 characters (bcrypt, which Supabase uses, reads only the first 72 bytes), and not one
// character repeated. Supabase may add its own checks, such as refusing leaked passwords.
export function passwordProblem(password: string): "weak" | "long" | null {
  if (password.length < 10) return "weak";
  if (new TextEncoder().encode(password).length > 72) return "long";
  if (/^(.)\1+$/.test(password)) return "weak";
  return null;
}
