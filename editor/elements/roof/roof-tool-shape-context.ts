import { createContext, useContext } from 'react'

export type RoofToolShape = 'rectangle' | 'corners'

export interface RoofToolShapeValue {
  readonly shape: RoofToolShape
  setShape(shape: RoofToolShape): void
}

// Outside a provider (a bare story mount) the shape stays Rectangle and choosing is a no-op.
const FALLBACK_VALUE: RoofToolShapeValue = { shape: 'rectangle', setShape: () => {} }

export const RoofToolShapeContext = createContext<RoofToolShapeValue | null>(null)

export function useRoofToolShape(): RoofToolShapeValue {
  return useContext(RoofToolShapeContext) ?? FALLBACK_VALUE
}
