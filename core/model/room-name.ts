/** The entered name, or undefined when the text is empty or holds spaces only. */
export function enteredNameOf(name: string | undefined): string | undefined {
  return name === undefined || name.trim() === '' ? undefined : name
}
