import { describe, expect, it } from 'vitest'
import { storedName } from '../handle/handle-test-kit'
import { SECOND_ID, SECOND_NAME, storeTwoProjects } from './card-flows-test-kit'
import { renameProject } from './rename-project'

describe('a blank name given to the rename flow', () => {
  it('leaves the stored name, and a padded name replaces it with the trimmed one', async () => {
    const ports = await storeTwoProjects()

    await renameProject(ports, undefined, { id: SECOND_ID, name: '   ' })
    expect(await storedName(ports.workspace, SECOND_ID)).toBe(SECOND_NAME)
    await renameProject(ports, undefined, { id: SECOND_ID, name: '  Cedar Hollow  ' })

    expect(await storedName(ports.workspace, SECOND_ID)).toBe('Cedar Hollow')
  })
})
