import {
  createFloor,
  deriveRoofGeometry,
  roofSceneNode,
  type Roof,
  type RoofGutter,
  type RoofSceneNode,
} from '../../core'
import {
  GUTTER_ROOF_PLATE_MM,
  hipRoofWithGutters,
} from '../../core/roof/roof-gutter-samples-test-support'

/**
 * The node of a roof with box gutters. The gutter fields are written out here so that a builder is
 * tested on its own input and not on the scene derivation.
 */
export function gutteredRoofNode(roof: Roof): RoofSceneNode {
  const floor = createFloor('Ground', {
    id: 'f1',
    elevation: 0,
    defaultCeilingHeight: GUTTER_ROOF_PLATE_MM,
  })
  return {
    ...roofSceneNode(roof, floor),
    gutters: deriveRoofGeometry(roof, floor).gutters,
    gutterLiners: Object.fromEntries(
      roof.outline.flatMap(({ id, gutter }) => (gutter === undefined ? [] : [[id, gutter.liner]])),
    ),
    gutterSurface: { kind: 'roof-gutter', roofId: roof.id },
  }
}

/** A hip roof node with box gutters on the named eaves. */
export function gutteredHipRoofNode(gutters: Record<string, RoofGutter>): RoofSceneNode {
  return gutteredRoofNode(hipRoofWithGutters(gutters))
}
