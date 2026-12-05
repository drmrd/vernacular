import type { FurnitureFit } from './types'

const FURNITURE_FITS: readonly string[] = Object.freeze(['contain', 'stretch'])

export function isFurnitureFit(value: unknown): value is FurnitureFit {
  return typeof value === 'string' && FURNITURE_FITS.includes(value)
}
