import { describe, it, expect } from 'vitest'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  colorFromHex,
  CommandRegistry,
  createEmptyProject,
  Dispatcher,
  registerPaintCommands,
  surfaceKey,
  tiledImageTreatment,
  type Project,
  type SurfaceRef,
} from '../../core'
import { BRICK, GRASS } from './texture-picker-test-support'
import { chooseTextureCommand } from './texture-choice'

const FACE: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }

function newPaintSession(): { project: Project; dispatcher: Dispatcher<Project> } {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const registry = new CommandRegistry<Project>()
  registerPaintCommands(registry)
  return { project, dispatcher: new Dispatcher<Project>(project, registry) }
}

describe('chooseTextureCommand', () => {
  it('puts a tiled-image finish with the texture on an unpainted surface', () => {
    const { project, dispatcher } = newPaintSession()

    const command = chooseTextureCommand(FACE, undefined, GRASS.reference)
    dispatcher.dispatch(command!)

    expect(project.paint?.[surfaceKey(FACE)]).toMatchObject({
      kind: 'tiled-image',
      texture: GRASS.reference,
      rotation: 0,
    })
  })

  it('keeps the solid color of the surface as the tint', () => {
    const { project, dispatcher } = newPaintSession()
    const color = colorFromHex('#6e2b2b')
    dispatcher.dispatch(assignSurfacePaint(FACE, color))

    const command = chooseTextureCommand(FACE, project.paint?.[surfaceKey(FACE)], GRASS.reference)
    dispatcher.dispatch(command!)

    expect(project.paint?.[surfaceKey(FACE)]).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: color, rotation: 0 }),
    )
  })

  it('keeps the rotation and tint of a surface that already has another image', () => {
    const { project, dispatcher } = newPaintSession()
    const tint = colorFromHex('#6e2b2b')
    dispatcher.dispatch(
      assignSurfaceTreatment(FACE, tiledImageTreatment(GRASS.reference, { tint, rotation: 90 })),
    )

    const command = chooseTextureCommand(FACE, project.paint?.[surfaceKey(FACE)], BRICK.reference)
    dispatcher.dispatch(command!)

    expect(project.paint?.[surfaceKey(FACE)]).toEqual(
      tiledImageTreatment(BRICK.reference, { tint, rotation: 90 }),
    )
  })

  it('gives no command when the surface already carries the texture', () => {
    const current = tiledImageTreatment(GRASS.reference, {
      tint: colorFromHex('#6e2b2b'),
      rotation: 90,
    })
    const sameTextureByValue = { ...GRASS.reference }

    expect(chooseTextureCommand(FACE, current, sameTextureByValue)).toBeUndefined()
  })

  it('the command is one undo step', () => {
    const { project, dispatcher } = newPaintSession()

    dispatcher.dispatch(chooseTextureCommand(FACE, undefined, GRASS.reference)!)
    dispatcher.undo()

    expect(project.paint?.[surfaceKey(FACE)]).toBeUndefined()
    expect(dispatcher.canUndo()).toBe(false)
  })
})
