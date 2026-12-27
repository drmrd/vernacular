import { screen, within } from '@testing-library/react'
import { colorFromHex, exteriorRegionRef, type OutdoorExtent, type SurfaceRef } from '../../core'
import type { OutdoorWall } from './outdoor-wall'
import { outdoorWall as buildOutdoorWall } from './outdoor-wall-test-support'

export const WALL_ID = 'w1'
export const FLOOR_ID = 'ground'
export const SAMPLE = colorFromHex('#a1b2c3')

export const OUTSIDE_LEFT = exteriorRegionRef(WALL_ID, 'left')
export const OUTSIDE_RIGHT = exteriorRegionRef(WALL_ID, 'right')
export const WHOLE_LEFT: SurfaceRef = { kind: 'wall-face', wallId: WALL_ID, side: 'left' }
export const WHOLE_RIGHT: SurfaceRef = { kind: 'wall-face', wallId: WALL_ID, side: 'right' }
export const STORY: SurfaceRef = { kind: 'story-exterior', floorId: FLOOR_ID }

/** A wall on a story that counts as clad, so that Outside stands for the face of the wall. */
export function outdoorWall(left: OutdoorExtent, right: OutdoorExtent): OutdoorWall {
  return buildOutdoorWall({
    floorId: FLOOR_ID,
    extents: { left, right },
    story: { hasCladding: true },
  })
}

const faceSwitch = () => within(screen.getByRole('group', { name: 'Wall face' }))

export const option = (name: string): HTMLElement => faceSwitch().getByRole('button', { name })

const textOf = (button: HTMLElement) => button.textContent

export const optionNames = () => faceSwitch().getAllByRole('button').map(textOf)

export const pressedNames = () =>
  faceSwitch().queryAllByRole('button', { pressed: true }).map(textOf)

export const previewedNames = () =>
  faceSwitch()
    .getAllByRole('button')
    .filter((button) => button.classList.contains('is-preview'))
    .map(textOf)

const scopeSwitch = () => within(screen.getByRole('group', { name: 'Applies to' }))

export const scopeOption = (name: string): HTMLElement =>
  scopeSwitch().getByRole('button', { name })

export const scopeNames = () => scopeSwitch().getAllByRole('button').map(textOf)

export const pressedScope = () =>
  scopeSwitch().queryAllByRole('button', { pressed: true }).map(textOf)
