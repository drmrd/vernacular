// @vitest-environment node
// Reads plan files as an import does; node aligns Uint8Array realms with fflate.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  groundStory,
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../core/model/shared-floor-id-test-support'
import { createTestPorts, handleOf } from '../handle/handle-test-kit'
import type { HandleNotice } from '../handle/handle-types'
import { importFile } from './import-file'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('an import of a plan file whose floors share an id', () => {
  it('keeps both stories and says that a floor got a new id', async () => {
    const ports = createTestPorts()
    const bytes = planFileBytes(projectWithFloors(groundStory(), upperStory()))

    const handle = handleOf(await importFile(ports, undefined, { name: 'house.json', bytes }))
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))

    const [ground, upper] = handle.session.getProject().floors
    expect(ground).toEqual(groundStory())
    expect(upper).toEqual({ ...upperStory(), id: upper?.id })
    expect(upper?.id).not.toBe(ground?.id)
    expect(notices).toEqual(['floor-id-replaced'])
  })
})
