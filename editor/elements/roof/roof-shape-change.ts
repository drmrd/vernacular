import {
  edgeKindsForForm,
  roofEndsOnFloor,
  roofParametersOf,
  roofPresetFor,
  setRoofEdgeKinds,
  setRoofForm,
  twoPlaneRoofPresetFor,
  type Floor,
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
  floor: Floor
  roof: Roof
  period: PeriodId
}

function formOf(shape: RoofShapeChoice): RoofForm {
  if (shape === 'mansard') return 'hip'
  return shape === 'gambrel' ? 'gable' : shape
}

/**
 * The roof with the pitch and the profile that a click on the shape button gives it. Mansard and
 * Gambrel take both from the period; a plain form on a roof with a profile takes the plain pitch of
 * the period and drops the profile.
 */
export function roofInShape(roof: Roof, period: PeriodId, shape: RoofShapeChoice): Roof {
  if (shape === 'mansard' || shape === 'gambrel') {
    return { ...roof, ...twoPlaneRoofPresetFor(period, shape) }
  }
  if (roof.profile === undefined) return roof
  const plain = { ...roof, pitch: roofPresetFor(period).pitch }
  delete plain.profile
  return plain
}

/**
 * The command a click on a shape button sends. The kinds are those of the form, for the roof as
 * `roofInShape` gives it among the other roofs of its floor. Everything else the roof has stays, and
 * the change is one command.
 */
export function roofShapeChangeCommand(
  { floor, roof, period }: RoofShapeHost,
  shape: RoofShapeChoice,
): ProjectCommand {
  const shaped = roofInShape(roof, period, shape)
  const kinds = edgeKindsForForm(roof.outline, formOf(shape), roofEndsOnFloor(shaped, floor))
  if (shaped === roof) return setRoofEdgeKinds(floor.id, roof.id, kinds)
  return setRoofForm(floor.id, roof.id, { kinds, parameters: roofParametersOf(shaped) })
}

/**
 * The command a click on the button of the shape the roof already has sends. On a gable or gambrel
 * it makes each gable on a joined end an eave; there is no command when nothing would change. When
 * every gable is on a joined end, it sets the kinds of the gable form, so that a gable is left.
 */
export function currentShapePressCommand(
  { floor, roof }: RoofShapeHost,
  shape: RoofShapeChoice,
): ProjectCommand | undefined {
  if (formOf(shape) !== 'gable') return undefined
  const ends = roofEndsOnFloor(roof, floor)
  const gables = roof.outline.filter((edge) => edge.kind === 'gable')
  const joinedGables = gables.filter((edge) => ends.joined.has(edge.id))
  if (joinedGables.length === 0) return undefined
  const kinds =
    joinedGables.length === gables.length
      ? edgeKindsForForm(roof.outline, 'gable', ends)
      : Object.fromEntries(joinedGables.map((edge) => [edge.id, 'eave' as const]))
  return setRoofEdgeKinds(floor.id, roof.id, kinds)
}
