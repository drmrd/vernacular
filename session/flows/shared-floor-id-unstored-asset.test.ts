// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate, and its digest is the real one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { planFileBytes } from '../../core/model/shared-floor-id-test-support'
import type { Project } from '../../core/model/types'
import { OLD_FIELD } from '../../core/repairs/repairs-test-kit'
import { DirectoryAssetCache, type DirectoryPort } from '../../storage'
import { contentHashOf } from '../../storage/zip/zip-test-kit'
import { createTestPorts, handleOf, type TestPorts } from '../handle/handle-test-kit'
import type { HandleNotice } from '../handle/handle-types'
import { SECOND_FILE_NAME } from '../handle/second-file-test-kit'
import { openSecondFileAsNew } from './choose-kept-file'
import { choiceOf, storeFolderProject } from './choose-kept-file-test-kit'
import { importFile } from './import-file'
import {
  archiveWithImage,
  failPoolWrites,
  houseWithSharedFloorId,
  IMAGE,
} from './import-file-test-kit'
import type { NewProjectResult } from './new-project-copy'
import { openRepairedAsNew } from './open-failed'
import {
  PROJECT_ID,
  folderRequest,
  offerOf,
  placeFolderProject,
  repairedCopyRequest,
  soundBytes,
} from './open-failed-test-kit'
import { openRecoveryCopyAsNew } from './recovery-copies'
import { SNAPSHOT_PATH, listedCopy } from './recovery-copies-test-kit'

/** What every open of a new project gives here: each one names the assets that it lacks. */
type Opened =
  | Pick<
      Extract<NewProjectResult, { ok: true }>,
      'ok' | 'handle' | 'missingAssets' | 'unstoredAssets'
    >
  | { readonly ok: false; readonly failure: unknown }

/** `project` with a field that the format does not define, so that it opens only repaired. */
function broken(project: Project): Project {
  const meta = { ...project.meta }
  Object.assign(meta, { [OLD_FIELD]: 1 })
  return { ...project, meta }
}

/** Puts the image of the house into the pool of the folder. */
async function holdImage(folder: DirectoryPort): Promise<void> {
  await new DirectoryAssetCache(folder).put(await contentHashOf(IMAGE), IMAGE)
}

async function importArchive(ports: TestPorts, project: Project): Promise<Opened> {
  const bytes = await archiveWithImage(project)
  failPoolWrites(ports)
  return importFile(ports, undefined, { name: 'house.building', bytes })
}

async function importRepaired(ports: TestPorts, project: Project): Promise<Opened> {
  const bytes = await archiveWithImage(broken(project))
  failPoolWrites(ports)
  return importFile(ports, undefined, { name: 'house.building', bytes, applyRepair: true })
}

async function openRepairedCopy(ports: TestPorts, project: Project): Promise<Opened> {
  await holdImage(await placeFolderProject(ports, planFileBytes(broken(project))))
  const offer = await offerOf(ports, folderRequest())
  failPoolWrites(ports)
  return openRepairedAsNew(ports, undefined, repairedCopyRequest(offer))
}

async function openSecondFile(ports: TestPorts, project: Project): Promise<Opened> {
  const folder = await storeFolderProject(ports, 'newer-main')
  await holdImage(folder)
  await folder.writeFile(SECOND_FILE_NAME, planFileBytes(project))
  const choice = await choiceOf(ports)
  failPoolWrites(ports)
  return openSecondFileAsNew(ports, undefined, choice)
}

async function openRecoveryCopy(ports: TestPorts, project: Project): Promise<Opened> {
  const folder = await placeFolderProject(ports, soundBytes())
  await holdImage(folder)
  await folder.writeFile(SNAPSHOT_PATH, planFileBytes(project))
  const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
  failPoolWrites(ports)
  return openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })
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

describe('a project whose floors share an id and whose image the pool does not take', () => {
  it.each([
    { source: 'an import of its archive', open: importArchive },
    { source: 'an import of the repaired copy of its archive', open: importRepaired },
    { source: 'its repaired copy opened as a new project', open: openRepairedCopy },
    { source: 'its second plan file opened as a new project', open: openSecondFile },
    { source: 'its recovery copy opened as a new project', open: openRecoveryCopy },
  ])('$source keeps both stories and tells of the floor id and of the image', async ({ open }) => {
    const { image, project } = await houseWithSharedFloorId()

    const result = await open(createTestPorts({ durable: true }), project)

    expect(result).toMatchObject({ ok: true, missingAssets: [image], unstoredAssets: [image] })
    const handle = handleOf(result)
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))
    expect(notices).toEqual(['floor-id-replaced'])
    const [ground, upper] = project.floors
    expect(handle.session.getProject().floors).toEqual([ground, { ...upper, id: 'floor-ground-2' }])
  })
})
