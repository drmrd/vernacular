import { describe, expect, it } from 'vitest'
import { deriveRoomNodesForFloor } from '../core'
import {
  FADE_TRY_OUT_PROJECT_ID,
  fadeTryOutHouse,
  resolveFadeTryOutStore,
} from './fade-try-out-house'

describe('the fade try-out sample house', () => {
  it('derives three rooms: the two halves of the main block and the ell', () => {
    const [floor] = fadeTryOutHouse().floors
    expect(floor).toBeDefined()
    if (floor === undefined) return
    expect(deriveRoomNodesForFloor(floor)).toHaveLength(3)
    expect(floor.openings).toHaveLength(10)
    expect(floor.furniture).toHaveLength(6)
  })

  it('is held in a fresh in-memory store under its own id', async () => {
    const store = await resolveFadeTryOutStore()
    const project = await store.load(FADE_TRY_OUT_PROJECT_ID)
    expect(project.meta.name).toBe('Fade try-out sample house')
  })
})
