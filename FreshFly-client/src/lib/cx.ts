/** Join truthy class names. Avoids a clsx dependency for a trivial helper. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
