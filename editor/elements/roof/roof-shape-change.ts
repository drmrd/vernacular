import {
  edgeKindsForForm,
  roofParametersOf,
  roofPresetFor,
  setRoofEdgeKinds,
  setRoofForm,
  twoPlaneRoofPresetFor,
  type ProjectCommand,
  type PeriodId,
  type Roof,
  type RoofForm,
  type RoofShape,
} from '../../../core'

/** A shape the Form picker offers as a button. */
export type RoofShapeChoice = Exclude<RoofShape, 'mixed'>

/** The roof, the floor that holds it, and the period of the project that sets the presets. */
export interface RoofShapeHost {
  floorId: string
  roof: Roof
  period: PeriodId
}

function formOf(shape: RoofShapeChoice): RoofForm {
  if (shape === 'mansard') return 'hip'
  return shape === 'gambrel' ? 'gable' : shape
}

/**
 * The command a click on a shape button sends. Mansard and Gambrel take the pitch and profile of
 * the period; a plain form on a roof with a profile takes the plain pitch of the period and drops
 * the profile. Everything else the roof has stays, and the change is one command.
 */
export function roofShapeChangeCommand(
  { floorId, roof, period }: RoofShapeHost,
  shape: RoofShapeChoice,
): ProjectCommand {
  const kinds = edgeKindsForForm(roof.outline, formOf(shape))
  if (shape === 'mansard' || shape === 'gambrel') {
    const { pitch, profile } = twoPlaneRoofPresetFor(period, shape)
    const parameters = { ...roofParametersOf(roof), pitch, profile }
    return setRoofForm(floorId, roof.id, { kinds, parameters })
  }
  if (roof.profile === undefined) return setRoofEdgeKinds(floorId, roof.id, kinds)
  const parameters = { ...roofParametersOf(roof), pitch: roofPresetFor(period).pitch }
  delete parameters.profile
  return setRoofForm(floorId, roof.id, { kinds, parameters })
}
