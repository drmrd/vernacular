// @vitest-environment node
// Hashes files with the real digest.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { colorFromHex } from '../../core/color/color'
import {
  exteriorScope,
  regionKey,
  storedRegion,
} from '../../core/commands/testing/finish-region-fixture'
import { solidTreatment } from '../../core/model/paint'
import {
  SHARED_FLOOR_ID,
  groundStory,
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../core/model/shared-floor-id-test-support'
import { OLD_FIELD } from '../../core/repairs/repairs-test-kit'
import { createTestPorts, handleOf, workspaceRequest } from '../handle/handle-test-kit'
import type { HandleNotice } from '../handle/handle-types'
import { openRepairedAsNew } from './open-failed'
import { PROJECT_ID, offerOf, placeInWorkspace, repairedCopyRequest } from './open-failed-test-kit'

const BRICK_RED = solidTreatment(colorFromHex('#8c3b2a'), 'matte')
const BASE = storedRegion('base', exteriorScope(SHARED_FLOOR_ID))

/**
 * A plan file whose floors have ids of their own and whose two regions have one id, with a field
 * that the format does not define, so that it opens only repaired.
 */
function brokenRepeatedRegionIdBytes(): Uint8Array {
  const stories = [groundStory(), { ...upperStory(), id: 'floor-upper' }]
  const project = {
    ...projectWithFloors(...stories),
    finishRegions: [BASE, BASE],
    paint: { [regionKey('base')]: BRICK_RED },
  }
  Object.assign(project.meta, { [OLD_FIELD]: 1 })
  return planFileBytes(project)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a repaired copy of a plan file whose finish regions share an id', () => {
  it('gives each region its own id and the finish, and says nothing about floor ids', async () => {
    const ports = createTestPorts()
    await placeInWorkspace(ports, brokenRepeatedRegionIdBytes())
    const offer = await offerOf(ports, workspaceRequest(PROJECT_ID))

    const result = await openRepairedAsNew(ports, undefined, repairedCopyRequest(offer))

    const handle = handleOf(result)
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))
    const { finishRegions, paint } = handle.session.getProject()
    expect(finishRegions).toEqual([BASE, { ...BASE, id: 'base-2' }])
    expect(paint).toStrictEqual({
      [regionKey('base')]: BRICK_RED,
      [regionKey('base-2')]: BRICK_RED,
    })
    expect(notices).not.toContain('floor-id-replaced')
  })
})
