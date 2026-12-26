import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  placeFurniture,
} from '../../core'
import type { Project } from '../../core'
import { createTestPorts, openOrThrow, workspaceRequest } from '../handle/handle-test-kit'
import { usersOf } from './asset-users'

const PROJECT_ID = 'a'
const FLOOR_ID = 'ground'
const ASSET_HASH = 'f'.repeat(64)
const FURNITURE_SIZE = { width: 600, depth: 600 }

/** A new project with one floor and no asset. */
function projectWithoutAssets(): Project {
  const project = createEmptyProject({
    name: 'House without assets',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return project
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the assets that the open project uses, while a transaction of its session is open', () => {
  it('count the asset of a step that is not committed, so that the asset is never removed under it', async () => {
    const ports = createTestPorts()
    const handle = await openOrThrow(ports, {
      ...workspaceRequest(PROJECT_ID),
      create: projectWithoutAssets,
    })
    const furniture = createFurnitureInstance({
      assetRef: { scope: 'user', contentHash: ASSET_HASH },
      position: { x: 0, y: 0 },
      footprint: FURNITURE_SIZE,
    })
    handle.session.beginTransaction('Place a chair').dispatch(placeFurniture(FLOOR_ID, furniture))

    const result = await usersOf(ports, handle, { currentSaved: true })

    if (!result.ok) throw new Error('Expected the users to be read')
    expect(result.users.get(PROJECT_ID)).toEqual([ASSET_HASH])
  })
})
