import { describe, it, expect } from 'vitest'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  colorFromHex,
  surfaceKey,
  surfaceTint,
  tiledImageTreatment,
  type AssetReference,
  type SurfaceRef,
} from '../../core'
import { BRICK, GRASS, newPaintDispatcher } from './texture-picker-test-support'
import { chooseTextureCommand } from './texture-choice'

const FACE: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }

describe('chooseTextureCommand', () => {
  it('puts a tiled-image finish with the texture on an unpainted surface', () => {
    const { project, dispatcher } = newPaintDispatcher()

    const command = chooseTextureCommand(FACE, undefined, GRASS.reference)
    dispatcher.dispatch(command!)

    expect(project.paint?.[surfaceKey(FACE)]).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: surfaceTint(undefined), rotation: 0 }),
    )
  })

  it('keeps the solid color of the surface as the tint', () => {
    const { project, dispatcher } = newPaintDispatcher()
    const color = colorFromHex('#6e2b2b')
    dispatcher.dispatch(assignSurfacePaint(FACE, color))

    const command = chooseTextureCommand(FACE, project.paint?.[surfaceKey(FACE)], GRASS.reference)
    dispatcher.dispatch(command!)

    expect(project.paint?.[surfaceKey(FACE)]).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: color, rotation: 0 }),
    )
  })

  it('keeps the rotation and tint of a surface that already has another image', () => {
    const { project, dispatcher } = newPaintDispatcher()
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

  it('gives a command when the same content hash comes from another scope', () => {
    const current = tiledImageTreatment(GRASS.reference, {
      tint: colorFromHex('#6e2b2b'),
      rotation: 90,
    })
    const sameHashOtherScope: AssetReference = {
      scope: 'user',
      contentHash: GRASS.reference.contentHash,
    }

    expect(chooseTextureCommand(FACE, current, sameHashOtherScope)).toBeDefined()
  })

  it('the command is one undo step', () => {
    const { project, dispatcher } = newPaintDispatcher()

    dispatcher.dispatch(chooseTextureCommand(FACE, undefined, GRASS.reference)!)
    dispatcher.undo()

    expect(project.paint?.[surfaceKey(FACE)]).toBeUndefined()
    expect(dispatcher.canUndo()).toBe(false)
  })
})
