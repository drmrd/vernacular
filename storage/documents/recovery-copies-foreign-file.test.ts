import { describe, expect, it } from 'vitest'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { listRecoveryCopies } from './recovery-copies'

const WRITTEN_AT = new Date(Date.UTC(2026, 10, 1, 8))
const BYTES = new TextEncoder().encode('{"a copy":true}')

describe('listing the recovery copies of a project', () => {
  it('takes the time of a foreign file in the backup folder from the directory, not from its name', async () => {
    const directory = new InMemoryDirectory({ now: () => WRITTEN_AT })
    await directory.writeFile('.house-backups/recovered-5.json', BYTES)

    const copies = await listRecoveryCopies(directory)

    expect(copies.map(({ path, kind, keptAt }) => ({ path, kind, keptAt }))).toEqual([
      { path: '.house-backups/recovered-5.json', kind: 'other', keptAt: WRITTEN_AT.toISOString() },
    ])
  })
})
