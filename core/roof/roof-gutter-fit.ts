import type { Roof } from '../model/roof'

/** What the overhang of a roof does to its box gutters, which never reach in past the plate line. */
export type RoofGutterFit = 'none' | 'no-overhang' | 'narrowed' | 'fits'

export function roofGutterFit({
  outline,
  overhang,
}: Pick<Roof, 'outline' | 'overhang'>): RoofGutterFit {
  const gutters = outline.flatMap(({ kind, gutter }) =>
    kind === 'eave' && gutter !== undefined ? [gutter] : [],
  )
  if (gutters.length === 0) return 'none'
  if (overhang === 0) return 'no-overhang'
  return gutters.some(({ width }) => width > overhang) ? 'narrowed' : 'fits'
}
