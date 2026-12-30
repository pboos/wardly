// Deliberately conservative: quotes, angle brackets, semicolons, comments and
// whitespace are rejected so a stored address can never be parsed by the mail
// library as extra or different recipients.
const EMAIL_ADDRESS =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,63}$/i;

export function normalizeEmailAddress(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  return (
    email.length <= 254 &&
    !email.startsWith(".") &&
    !email.includes("..") &&
    !email.includes(".@") &&
    EMAIL_ADDRESS.test(email)
  );
}
