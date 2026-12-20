import {
  assignSurfaceTreatment,
  formatAssetReference,
  surfaceTint,
  tiledImageTreatment,
  type AssetReference,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'

type TiledImageTreatment = Extract<SurfaceTreatment, { kind: 'tiled-image' }>

/** The treatment when it is a tiled image, else undefined. */
export function tiledTexture(
  current: SurfaceTreatment | undefined,
): TiledImageTreatment | undefined {
  return current?.kind === 'tiled-image' ? current : undefined
}

/**
 * The command that puts `texture` on `surface`, keeping the present tint and, when the surface
 * already has an image, its rotation. Undefined when the surface already carries this texture.
 */
export function chooseTextureCommand(
  surface: SurfaceRef,
  current: SurfaceTreatment | undefined,
  texture: AssetReference,
): ProjectCommand | undefined {
  const image = tiledTexture(current)
  if (
    image !== undefined &&
    formatAssetReference(image.texture) === formatAssetReference(texture)
  ) {
    return undefined
  }
  const rotation = image?.rotation ?? 0
  return assignSurfaceTreatment(
    surface,
    tiledImageTreatment(texture, { tint: surfaceTint(current), rotation }),
  )
}
