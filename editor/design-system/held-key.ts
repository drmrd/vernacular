// A held Enter repeats its keydown, and only the first press may act: a repeat would click a
// button again, or drive a drawing or placing tool again.
export function isRepeatedEnter(event: { key: string; repeat: boolean }): boolean {
  return event.key === 'Enter' && event.repeat
}
