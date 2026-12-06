import {
  assignSurfaceTreatment,
  formatAssetReference,
  surfaceTint,
  tiledImageTreatment,
  type AssetReference,
  type Command,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'

/**
 * The command that puts `texture` on `surface`, keeping the present tint and, when the surface
 * already has an image, its rotation. Undefined when the surface already carries this texture.
 */
export function chooseTextureCommand(
  surface: SurfaceRef,
  current: SurfaceTreatment | undefined,
  texture: AssetReference,
): Command | undefined {
  if (
    current?.kind === 'tiled-image' &&
    formatAssetReference(current.texture) === formatAssetReference(texture)
  ) {
    return undefined
  }
  const rotation = current?.kind === 'tiled-image' ? current.rotation : 0
  return assignSurfaceTreatment(
    surface,
    tiledImageTreatment(texture, { tint: surfaceTint(current), rotation }),
  )
}
