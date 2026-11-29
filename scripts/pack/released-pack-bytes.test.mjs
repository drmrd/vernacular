// @vitest-environment node
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const PACKS_ROOT = fileURLToPath(new URL('../../public/packs/', import.meta.url))
const RELEASED_FOLDERS = ['vernacular-starter-1.0.0', 'vernacular-starter-1.1.0']

// A failure here means that released pack bytes changed. Released packs are
// immutable: restore the files and publish the change as a new pack version.
// Do not update an existing digest. Add entries only when a version is released.
const RELEASED_FILES = [
  [
    'vernacular-starter-1.0.0/CHANGELOG.md',
    '603584bebc6af1c5d0e23ad984a5d9f0fbc41126692d6335e7ffa30e44da3175',
  ],
  [
    'vernacular-starter-1.0.0/LICENSE',
    'e166e55503dc74d372cba0adc4f359369a9aa90935f9710764d01962c8e447d6',
  ],
  [
    'vernacular-starter-1.0.0/NOTICE',
    '0a4f67733c9f0885d4f525cdbd1ca29a09f9b77ae544be62435161e5f511afd8',
  ],
  [
    'vernacular-starter-1.0.0/assets/8a8a0cafbecb2446278c8b61e275c1ac78373a7ccd59ddd5ac7684bf1388341e.glb',
    '8a8a0cafbecb2446278c8b61e275c1ac78373a7ccd59ddd5ac7684bf1388341e',
  ],
  [
    'vernacular-starter-1.0.0/manifest.json',
    '36275a9822b56a305e4fe4127b751ca382328ff29f4290edb00be28fc2af4b37',
  ],
  [
    'vernacular-starter-1.0.0/thumbnails/8a8a0cafbecb2446278c8b61e275c1ac78373a7ccd59ddd5ac7684bf1388341e.webp',
    '3fe79651a92ea3850c3fc3dd9519a67c7f70b598fa238a3fd92042f6446e6452',
  ],
  [
    'vernacular-starter-1.1.0/CHANGELOG.md',
    '4cd096beeb173a64c4435be91027f90362b9d46ef9354489b591100ef01922c1',
  ],
  [
    'vernacular-starter-1.1.0/LICENSE',
    '9ba9550ad48438d0836ddab3da480b3b69ffa0aac7b7878b5a0039e7ab429411',
  ],
  [
    'vernacular-starter-1.1.0/NOTICE',
    '2455dbb5b7aab9bc7c583b6ca8d9dca56ea34d8e193f05ef902c9c953d1b98ac',
  ],
  [
    'vernacular-starter-1.1.0/assets/6124c956bf1980cfb3da2322f5fc2a55fa4d8e44912faba58618270ced1b8f76.png',
    '6124c956bf1980cfb3da2322f5fc2a55fa4d8e44912faba58618270ced1b8f76',
  ],
  [
    'vernacular-starter-1.1.0/assets/a85d7326ae9ea5891e0d21444ab54a11173f10d3e67dced1d3bda7e03cdd0c72.glb',
    'a85d7326ae9ea5891e0d21444ab54a11173f10d3e67dced1d3bda7e03cdd0c72',
  ],
  [
    'vernacular-starter-1.1.0/manifest.json',
    'f7f7ae0684173418b3f99d987f049d11b05ba1be36fcfc6e41d8b7b4a6048ac9',
  ],
  [
    'vernacular-starter-1.1.0/thumbnails/a85d7326ae9ea5891e0d21444ab54a11173f10d3e67dced1d3bda7e03cdd0c72.webp',
    '3fe79651a92ea3850c3fc3dd9519a67c7f70b598fa238a3fd92042f6446e6452',
  ],
]

async function digestFolder(folder) {
  const entries = await readdir(join(PACKS_ROOT, folder), { recursive: true, withFileTypes: true })
  const files = entries.filter((entry) => !entry.isDirectory())
  return Promise.all(
    files.map(async (entry) => {
      const path = join(entry.parentPath, entry.name)
      const digest = createHash('sha256')
        .update(await readFile(path))
        .digest('hex')
      return [relative(PACKS_ROOT, path).split(sep).join('/'), digest]
    }),
  )
}

describe('released starter packs', () => {
  it('keeps every released file byte for byte, with none added or removed', async () => {
    const onDisk = (await Promise.all(RELEASED_FOLDERS.map(digestFolder))).flat()

    expect(Object.fromEntries(onDisk)).toEqual(Object.fromEntries(RELEASED_FILES))
  })
})
