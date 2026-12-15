import { describe, expect, it } from 'vitest'
import { helperFilesOf, importIndex, trackedSourcesOf, viteFacts } from './repository-facts.mjs'

function sourcesOf(files) {
  return new Map(Object.entries(files))
}

function importersOf(files, target) {
  return importIndex(sourcesOf(files)).get(target) ?? []
}

describe('importIndex', () => {
  it('maps an imported file to the file that imports it, with or without an extension', () => {
    const files = {
      'core/geometry.ts': '',
      'core/wall.ts': "import { area } from './geometry'",
      'core/room.ts': "import { area } from './geometry.ts'",
    }

    expect(importersOf(files, 'core/geometry.ts')).toEqual(['core/room.ts', 'core/wall.ts'])
  })

  it('leaves out an import that resolves to no tracked file', () => {
    const files = { 'core/wall.ts': "import { createElement } from 'react'" }

    expect(importIndex(sourcesOf(files))).toEqual(new Map())
  })

  it('resolves a folder import to the index file of that folder', () => {
    const files = {
      'core/units/index.ts': '',
      'core/wall.ts': "import { meters } from './units'",
    }

    expect(importersOf(files, 'core/units/index.ts')).toEqual(['core/wall.ts'])
  })

  it('resolves a parent-folder import relative to the importing file', () => {
    const files = {
      'core/shared.ts': '',
      'core/plan/room.ts': "import { shared } from '../shared'",
    }

    expect(importersOf(files, 'core/shared.ts')).toEqual(['core/plan/room.ts'])
  })

  it('does not credit a file with an import of a same-named file in another folder', () => {
    const files = {
      'core/plan/room.ts': '',
      'core/view/room.ts': '',
      'core/view/scene.ts': "import { room } from './room'",
    }

    expect(importersOf(files, 'core/plan/room.ts')).toEqual([])
    expect(importersOf(files, 'core/view/room.ts')).toEqual(['core/view/scene.ts'])
  })

  it('counts a re-export as an import', () => {
    const files = {
      'core/wall.ts': '',
      'core/index.ts': "export { wall } from './wall'",
    }

    expect(importersOf(files, 'core/wall.ts')).toEqual(['core/index.ts'])
  })

  it('counts a dynamic import with a literal path as an import', () => {
    const files = {
      'engine/lazy.ts': '',
      'engine/start.ts': "export const load = () => import('./lazy')",
    }

    expect(importersOf(files, 'engine/lazy.ts')).toEqual(['engine/start.ts'])
  })

  it('counts a type-only import as an import', () => {
    const files = {
      'core/types.ts': '',
      'core/wall.ts': "import type { Wall } from './types'",
    }

    expect(importersOf(files, 'core/types.ts')).toEqual(['core/wall.ts'])
  })

  it('lists each importer once, sorted, however many times it imports the file', () => {
    const files = {
      'core/geometry.ts': '',
      'core/z-last.ts': "import { a } from './geometry'\nimport { b } from './geometry'",
      'core/a-first.ts': "import { a } from './geometry'\nexport { b } from './geometry'",
    }

    expect(importersOf(files, 'core/geometry.ts')).toEqual(['core/a-first.ts', 'core/z-last.ts'])
  })

  it('ignores a package import even when a repository file has the same name', () => {
    const files = {
      'core/three.ts': '',
      'engine/scene.ts': "import { Scene } from 'three'",
    }

    expect(importersOf(files, 'core/three.ts')).toEqual([])
  })

  it('has no importers for a file that nothing imports', () => {
    const files = {
      'core/orphan.ts': '',
      'core/wall.ts': "import { area } from './geometry'",
      'core/geometry.ts': '',
    }

    expect(importersOf(files, 'core/orphan.ts')).toEqual([])
  })
})

describe('viteFacts', () => {
  const ROOT = '/repo'

  it('reads a single build input and a single setup file', () => {
    const config = {
      build: { rollupOptions: { input: '/repo/index.html' } },
      test: { setupFiles: '/repo/src/test-setup.ts' },
    }

    expect(viteFacts(config, ROOT)).toEqual({
      buildInputs: ['index.html'],
      setupFiles: ['src/test-setup.ts'],
    })
  })

  it('reads a list of build inputs and a list of setup files', () => {
    const config = {
      build: { rollupOptions: { input: ['/repo/index.html', '/repo/src/sw.ts'] } },
      test: { setupFiles: ['/repo/src/test-setup.ts', '/repo/src/other-setup.ts'] },
    }

    expect(viteFacts(config, ROOT)).toEqual({
      buildInputs: ['index.html', 'src/sw.ts'],
      setupFiles: ['src/test-setup.ts', 'src/other-setup.ts'],
    })
  })

  it('reads the paths of a record of named build inputs', () => {
    const config = {
      build: { rollupOptions: { input: { main: '/repo/index.html', sw: '/repo/src/sw.ts' } } },
    }

    expect(viteFacts(config, ROOT).buildInputs).toEqual(['index.html', 'src/sw.ts'])
  })

  it('keeps a path that is already relative as it is', () => {
    const config = {
      build: { rollupOptions: { input: 'src/main.tsx' } },
      test: { setupFiles: ['src/test-setup.ts'] },
    }

    expect(viteFacts(config, ROOT)).toEqual({
      buildInputs: ['src/main.tsx'],
      setupFiles: ['src/test-setup.ts'],
    })
  })

  it('relativizes against a root that ends in a slash', () => {
    const config = { build: { rollupOptions: { input: '/repo/src/main.tsx' } } }

    expect(viteFacts(config, '/repo/').buildInputs).toEqual(['src/main.tsx'])
  })

  it('gives empty lists when the config sets neither build inputs nor setup files', () => {
    expect(viteFacts({}, ROOT)).toEqual({ buildInputs: [], setupFiles: [] })
    expect(viteFacts({ build: {}, test: {} }, ROOT)).toEqual({ buildInputs: [], setupFiles: [] })
    expect(viteFacts({ build: { rollupOptions: {} } }, ROOT)).toEqual({
      buildInputs: [],
      setupFiles: [],
    })
  })
})

describe('helperFilesOf', () => {
  const isMatch = (path, pattern) => path.includes(pattern)

  it('keeps the paths that some pattern matches, in their order', () => {
    const paths = [
      'core/testing/fixture.ts',
      'core/wall.ts',
      'session/test-support.ts',
      'app/app.tsx',
    ]

    expect(helperFilesOf(paths, ['/testing/', 'test-support'], isMatch)).toEqual([
      'core/testing/fixture.ts',
      'session/test-support.ts',
    ])
  })

  it('passes each path and each pattern to the matcher in that order', () => {
    const calls = []

    helperFilesOf(['core/wall.ts'], ['first', 'second'], (path, pattern) => {
      calls.push([path, pattern])
      return false
    })

    expect(calls).toEqual([
      ['core/wall.ts', 'first'],
      ['core/wall.ts', 'second'],
    ])
  })

  it('keeps nothing when there are no patterns', () => {
    expect(helperFilesOf(['core/wall.ts'], [], () => true)).toEqual([])
  })
})

describe('trackedSourcesOf', () => {
  it('keeps the files of the seven layers and of src', () => {
    const paths = [
      'core/wall.ts',
      'storage/open.ts',
      'session/store.ts',
      'engine/scene.ts',
      'bridge/live.tsx',
      'editor/plan/tool.ts',
      'app/app.tsx',
      'src/main.tsx',
    ]

    expect(trackedSourcesOf(paths)).toEqual(paths)
  })

  it('drops the tests, scripts, e2e, and root files', () => {
    const paths = [
      'tests/architecture/import-graph.ts',
      'scripts/coverage/coverage-gate.mjs',
      'e2e/tests/journey.spec.ts',
      '.storybook/main.ts',
      'vite.config.ts',
      'core.mjs',
      'core/wall.ts',
    ]

    expect(trackedSourcesOf(paths)).toEqual(['core/wall.ts'])
  })

  it('decides by the whole first segment, not by a shared prefix', () => {
    expect(
      trackedSourcesOf(['core-extras/a.ts', 'srcs/a.ts', 'application/a.ts', 'src/a.ts']),
    ).toEqual(['src/a.ts'])
  })

  it('drops blank paths such as the empty last line of a listing', () => {
    expect(trackedSourcesOf(['core/wall.ts', '', '  '])).toEqual(['core/wall.ts'])
  })
})
