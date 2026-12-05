import type { FurnitureFit } from './types'

const FURNITURE_FITS: readonly FurnitureFit[] = Object.freeze(['contain', 'stretch'])

export function isFurnitureFit(value: unknown): value is FurnitureFit {
  return (FURNITURE_FITS as readonly unknown[]).includes(value)
}
