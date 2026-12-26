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
  /** The ends of the roof that join another roof of its floor. */
  joinedEnds: ReadonlySet<string>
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
  { floorId, roof, period, joinedEnds }: RoofShapeHost,
  shape: RoofShapeChoice,
): ProjectCommand {
  const kinds = edgeKindsForForm(roof.outline, formOf(shape), joinedEnds)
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

/**
 * The command a click on the button of the shape the roof already has sends. On a gable or gambrel
 * it makes each gable on a joined end an eave; there is no command when nothing would change. When
 * every gable is on a joined end, it sets the kinds of the gable form, so that a gable is left.
 */
export function joinedGablesToEavesCommand(
  { floorId, roof, joinedEnds }: RoofShapeHost,
  shape: RoofShapeChoice,
): ProjectCommand | undefined {
  if (formOf(shape) !== 'gable') return undefined
  const gables = roof.outline.filter((edge) => edge.kind === 'gable')
  const joinedGables = gables.filter((edge) => joinedEnds.has(edge.id))
  if (joinedGables.length === 0) return undefined
  const kinds =
    joinedGables.length === gables.length
      ? edgeKindsForForm(roof.outline, 'gable', joinedEnds)
      : Object.fromEntries(joinedGables.map((edge) => [edge.id, 'eave' as const]))
  return setRoofEdgeKinds(floorId, roof.id, kinds)
}
