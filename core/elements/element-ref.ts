export interface ElementRef {
  readonly kind: string
  readonly id: string
}

const KEY_SEPARATOR = ':'

export function isValidKindId(id: string): boolean {
  return id !== '' && !id.includes(KEY_SEPARATOR)
}

export function elementKey(ref: ElementRef): string {
  return `${ref.kind}${KEY_SEPARATOR}${ref.id}`
}

export function parseElementKey(key: string): ElementRef | null {
  const separatorIndex = key.indexOf(KEY_SEPARATOR)
  if (separatorIndex <= 0 || separatorIndex === key.length - 1) return null
  return { kind: key.slice(0, separatorIndex), id: key.slice(separatorIndex + 1) }
}

export function sameElement(a: ElementRef, b: ElementRef): boolean {
  return a.kind === b.kind && a.id === b.id
}
