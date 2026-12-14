import { describe, expect, it, vi } from 'vitest'
import { runSelectTests } from './select-tests.mjs'

const COUPLING = {
  runAll: ['vite.config.ts', 'package.json'],
  runAllPrefixes: ['src/'],
  edges: { 'schema/': ['core'], 'resources/': ['engine'], 'scripts/schema/': ['core'] },
}

function deps(changedFiles) {
  const outputs = {}
  return {
    runGit: vi.fn(() => changedFiles.join('\n')),
    readCoupling: () => COUPLING,
    setOutput: (name, value) => {
      outputs[name] = value
    },
    log: vi.fn(),
    outputs,
  }
}

describe('runSelectTests', () => {
  it('selects the changed layer and everything above it', async () => {
    const d = deps(['editor/plan/plan-view.tsx'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('app/ editor/ tests/')
  })

  it('selects the session layer and every layer above it when the session layer changes', async () => {
    const d = deps(['session/index.ts'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('app/ bridge/ editor/ engine/ session/ tests/')
  })

  it('selects the tests directory with every layer when core changes', async () => {
    const d = deps(['core/model/types.ts'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('app/ bridge/ core/ editor/ engine/ session/ storage/ tests/')
  })

  it('selects scripts, every layer, and tests when the schema scripts change', async () => {
    const d = deps(['scripts/schema/generate-schema.mjs'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe(
      'app/ bridge/ core/ editor/ engine/ scripts/ session/ storage/ tests/',
    )
  })

  it('treats a runAll input as a full run', async () => {
    const d = deps(['package.json'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('all')
    expect(d.outputs.paths).toBe('')
  })

  it('treats a runAllPrefixes match as a full run', async () => {
    const d = deps(['src/setupTests.ts'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('all')
    expect(d.outputs.paths).toBe('')
  })

  it('expands edge prefixes before the closure (schema reaches core -> all)', async () => {
    const d = deps(['schema/project.schema.json'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.paths).toBe('app/ bridge/ core/ editor/ engine/ session/ storage/ tests/')
  })

  it('includes changed non-layer test dirs (scripts, tests)', async () => {
    const d = deps(['scripts/pack/vernacular-pack.mjs'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('scripts/')
  })

  it('includes .storybook when a Storybook file changes', async () => {
    const d = deps(['.storybook/design-language-decorator.tsx'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('.storybook/')
  })

  it('reports none for a change that touches no tests', async () => {
    const d = deps(['README.md'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('none')
    expect(d.outputs.paths).toBe('')
  })

  it('reports none when nothing test-bearing changed', async () => {
    const d = deps(['docs/plans/whatever.md'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('none')
    expect(d.outputs.paths).toBe('')
  })

  it('reports none for an empty diff', async () => {
    const d = deps([])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('none')
  })

  it('expands edge prefix resources before the closure', async () => {
    const d = deps(['resources/textures/wall.png'])
    await runSelectTests(['--base', 'origin/main'], d)
    expect(d.outputs.mode).toBe('some')
    expect(d.outputs.paths).toBe('app/ bridge/ editor/ engine/ tests/')
  })

  it('passes the base ref through to git', async () => {
    const d = deps(['core/index.ts'])
    await runSelectTests(['--base', 'origin/release'], d)
    expect(d.runGit.mock.calls[0][0].join(' ')).toContain('origin/release...HEAD')
  })
  describe('layer consumers', () => {
    const withConsumers = (changedFiles, layerConsumers) => ({
      ...deps(changedFiles),
      readCoupling: () => ({ ...COUPLING, layerConsumers }),
    })

    it('adds the consumer directories of a selected layer', async () => {
      const d = withConsumers(['core/model/types.ts'], { core: ['scripts/pack/'] })
      await runSelectTests(['--base', 'origin/main'], d)
      expect(d.outputs.paths.split(' ')).toContain('scripts/pack/')
    })

    it('leaves out the consumers of a layer that is not selected', async () => {
      const d = withConsumers(['app/main.tsx'], { core: ['scripts/pack/'] })
      await runSelectTests(['--base', 'origin/main'], d)
      expect(d.outputs.paths).toBe('app/ tests/')
    })

    it('selects as before when the coupling config has no layerConsumers', async () => {
      const d = deps(['core/model/types.ts'])
      await runSelectTests(['--base', 'origin/main'], d)
      expect(d.outputs.paths).toBe('app/ bridge/ core/ editor/ engine/ session/ storage/ tests/')
    })
  })
})
