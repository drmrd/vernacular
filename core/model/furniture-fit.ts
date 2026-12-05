import type { FurnitureFit } from './types'

const FURNITURE_FITS: readonly FurnitureFit[] = Object.freeze(['contain', 'stretch'])

/** The fit a piece has when none is stored; it is never written. */
export const DEFAULT_FURNITURE_FIT: FurnitureFit = 'contain'

export function isFurnitureFit(value: unknown): value is FurnitureFit {
  return (FURNITURE_FITS as readonly unknown[]).includes(value)
}
