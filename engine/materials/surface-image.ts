import type { TextureAppearance } from '../loaders/image-texture-loader'

/** A ready image drawn on one surface: the shared texture with its tile size, and the rotation. */
export interface SurfaceImage {
  appearance: TextureAppearance
  rotationDeg: number
}

/** The ready images by surface key. A surface with no entry draws as it does without images. */
export type SurfaceImages = Readonly<Record<string, SurfaceImage>>

/** Whether two image sets name the same surfaces and draw each with the same texture and rotation. */
export function sameSurfaceImages(a: SurfaceImages, b: SurfaceImages): boolean {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        b[key] !== undefined &&
        a[key]?.appearance === b[key].appearance &&
        a[key]?.rotationDeg === b[key].rotationDeg,
    )
  )
}
