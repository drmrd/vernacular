// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { excludeGlobs, POLICY_PATH } from '../coverage/coverage-policy.mjs'
import rootConfig from '../../vitest.config'
import viteConfig from '../../vite.config'

const policyUrl = new URL(`../../${POLICY_PATH}`, import.meta.url)

describe('the root Vitest config', () => {
  it('excludes from coverage exactly what the coverage policy derives', () => {
    const policy = JSON.parse(readFileSync(policyUrl, 'utf8'))
    const expected = excludeGlobs(policy)
    expect(expected).toContain('src/main.tsx')
    expect(viteConfig.test?.coverage?.exclude).toEqual(expected)
  })

  it('applies the coverage exclude list of vite.config.ts', () => {
    const expected = viteConfig.test?.coverage?.exclude
    expect(rootConfig.test?.coverage?.exclude).toEqual(expected)
  })

  it('applies the coverage include list of vite.config.ts', () => {
    const expected = viteConfig.test?.coverage?.include
    expect(expected).toContain('core/**/*.{ts,tsx}')
    expect(rootConfig.test?.coverage?.include).toEqual(expected)
  })
})
