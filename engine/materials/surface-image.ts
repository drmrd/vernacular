import type { TextureAppearance } from '../loaders/image-texture-loader'

/** A ready image drawn on one surface: the shared texture with its tile size, and the rotation. */
export interface SurfaceImage {
  appearance: TextureAppearance
  rotationDeg: number
}

/** The ready images by surface key. A surface with no entry draws as it does without images. */
export type SurfaceImages = Readonly<Record<string, SurfaceImage>>
