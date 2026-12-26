import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleRecord } from '../../storage/project-index/project-record-test-kit'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { rememberFolder } from '../handle/handle-test-kit'
import {
  UNREACHED_ID,
  UNREACHED_NAME,
  unreachableStore,
} from '../handle/unreachable-store-test-kit'
import { listProjectCards } from './project-cards'
import { folderRecord, soundDocumentOf } from './rebuild-test-kit'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('the cards at a start on which a store did not answer', () => {
  it('says that the storage of a project it cannot list did not answer, and offers no action', async () => {
    const { silent, record } = await unreachableStore()

    const cards = await listProjectCards(silent)

    expect(cards).toEqual([
      expect.objectContaining({
        id: UNREACHED_ID,
        name: UNREACHED_NAME,
        floorCount: record.floorCount,
        stateLines: ['unreachable'],
        actions: [],
      }),
    ])
  })

  it('says it of no folder project, listed project, or open project', async () => {
    const { silent } = await unreachableStore()
    await silent.workspace.save('listed', soundProject())
    await rememberFolder(silent, 'in-a-folder', soundDocumentOf('in-a-folder'))
    await silent.index.put(folderRecord('in-a-folder'))
    await silent.index.put(sampleRecord({ id: 'open-and-not-stored' }))

    const cards = await listProjectCards(silent, 'open-and-not-stored')

    const linesOf = (id: string) => cards.find((card) => card.id === id)?.stateLines
    expect(linesOf('listed')).toEqual([])
    expect(linesOf('in-a-folder')).toEqual([])
    expect(linesOf('open-and-not-stored')).toEqual(['open-here'])
  })
})
