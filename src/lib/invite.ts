/** Accept a pasted invite link or a bare code; return the code, or null. */
export function inviteCodeFrom(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/\/join\/([A-Za-z0-9]+)\/?(?:[?#].*)?$/) ?? trimmed.match(/^([A-Za-z0-9]+)$/);
  return match ? match[1] : null;
}
