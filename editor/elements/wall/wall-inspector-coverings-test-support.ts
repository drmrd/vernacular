import { screen } from '@testing-library/react'
import type { Project, SurfaceRef } from '../../../core'
import { PARTITION_WALL_ID } from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { inspect, whole } from './wall-inspector-live-test-support'

/** The sides of the partition of the two room house: the left room is on its left. */
export const LEFT_SIDE: SurfaceRef = whole(PARTITION_WALL_ID, 'left')
export const RIGHT_SIDE: SurfaceRef = whole(PARTITION_WALL_ID, 'right')

export const inspectPartition = (project: Project) =>
  inspect(PARTITION_WALL_ID, project, GROUND_FLOOR_ID)

/** The chips of the color with that name, of which there is one in each list that holds it. */
export const chips = (name: string): HTMLElement[] => screen.getAllByRole('button', { name })

export const pressedChips = (name: string): HTMLElement[] =>
  screen.queryAllByRole('button', { name, pressed: true })
