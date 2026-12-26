/** The name of a room, or undefined when the text is empty or holds spaces only. */
export function roomNameOf(name: string | undefined): string | undefined {
  return name === undefined || name.trim() === '' ? undefined : name
}
