import {
  createFloor,
  deriveRoofGeometry,
  roofSceneNode,
  type RoofGutter,
  type RoofSceneNode,
} from '../../core'
import {
  GUTTER_ROOF_PLATE_MM,
  hipRoofWithGutters,
} from '../../core/roof/roof-gutter-samples-test-support'

/**
 * A hip roof node with box gutters on the named eaves. The gutter fields are written out here so
 * that a builder is tested on its own input and not on the scene derivation.
 */
export function gutteredHipRoofNode(gutters: Record<string, RoofGutter>): RoofSceneNode {
  const floor = createFloor('Ground', {
    id: 'f1',
    elevation: 0,
    defaultCeilingHeight: GUTTER_ROOF_PLATE_MM,
  })
  const roof = hipRoofWithGutters(gutters)
  return {
    ...roofSceneNode(roof, floor),
    gutters: deriveRoofGeometry(roof, floor).gutters,
    gutterLiners: Object.fromEntries(
      Object.entries(gutters).map(([edgeId, { liner }]) => [edgeId, liner]),
    ),
    gutterSurface: { kind: 'roof-gutter', roofId: roof.id },
  }
}
