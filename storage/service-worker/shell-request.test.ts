import { describe, expect, it } from 'vitest'
import type { PrecacheManifest } from './precache-manifest'
import {
  classifyShellRequest,
  type ShellRequestContext,
  type ShellRequestFacts,
} from './shell-request'

const ORIGIN = 'https://vernacular.example'
const SHA = 'a'.repeat(64)

const manifest: PrecacheManifest = {
  buildHash: '0123456789abcdef',
  entries: [
    { url: '/', sha256: SHA },
    { url: '/index.html', sha256: SHA },
    { url: '/assets/app.js', sha256: SHA },
  ],
}
const context: ShellRequestContext = { origin: ORIGIN, manifest }

function request(overrides: Partial<ShellRequestFacts>): ShellRequestFacts {
  return { method: 'GET', mode: 'cors', url: `${ORIGIN}/`, ...overrides }
}

describe('classifyShellRequest', () => {
  it('treats a navigation to the root as the document', () => {
    const facts = request({ mode: 'navigate', url: `${ORIGIN}/` })

    expect(classifyShellRequest(facts, context)).toBe('document')
  })

  it('treats a navigation to the root with a query as the document', () => {
    const facts = request({ mode: 'navigate', url: `${ORIGIN}/?e2e` })

    expect(classifyShellRequest(facts, context)).toBe('document')
  })

  it('treats a navigation to /index.html as the document', () => {
    const facts = request({ mode: 'navigate', url: `${ORIGIN}/index.html` })

    expect(classifyShellRequest(facts, context)).toBe('document')
  })

  it('treats a request for a listed file as precached, with or without a query', () => {
    const plain = request({ url: `${ORIGIN}/assets/app.js` })
    const withQuery = request({ url: `${ORIGIN}/assets/app.js?v=2` })

    expect(classifyShellRequest(plain, context)).toBe('precached')
    expect(classifyShellRequest(withQuery, context)).toBe('precached')
  })

  it('does not handle a navigation to another path', () => {
    const facts = request({ mode: 'navigate', url: `${ORIGIN}/projects/42` })

    expect(classifyShellRequest(facts, context)).toBe('not-handled')
  })

  it.each(['/assets/scene-NEW.js', '/packs/p-1.0.0/assets/ab.glb'])(
    'treats %s, which the list does not name, as a file of another build',
    (path) => {
      const plain = request({ url: `${ORIGIN}${path}` })
      const withQuery = request({ url: `${ORIGIN}${path}?v=2` })

      expect(classifyShellRequest(plain, context)).toBe('other-build')
      expect(classifyShellRequest(withQuery, context)).toBe('other-build')
    },
  )

  it.each<[string, Partial<ShellRequestFacts>]>([
    ['a navigation under /assets/', { mode: 'navigate', url: `${ORIGIN}/assets/x.js` }],
    ['a POST under /assets/', { method: 'POST', url: `${ORIGIN}/assets/scene-NEW.js` }],
    ['another origin', { url: 'https://other.example/assets/scene-NEW.js' }],
    ['an unlisted file outside both folders', { url: `${ORIGIN}/not-listed.png` }],
    ['a folder whose name only starts like one of them', { url: `${ORIGIN}/assetsx/a.js` }],
    [
      'a file whose path holds one of the folders further in',
      { url: `${ORIGIN}/other/assets/a.js` },
    ],
  ])('leaves %s to the browser', (_case, overrides) => {
    expect(classifyShellRequest(request(overrides), context)).toBe('not-handled')
  })

  it('does not handle a request to another origin', () => {
    const facts = request({ mode: 'navigate', url: 'https://other.example/' })
    const file = request({ url: 'https://other.example/assets/app.js' })

    expect(classifyShellRequest(facts, context)).toBe('not-handled')
    expect(classifyShellRequest(file, context)).toBe('not-handled')
  })

  it('does not handle a method other than GET', () => {
    const facts = request({ method: 'POST', url: `${ORIGIN}/assets/app.js` })
    const navigation = request({ method: 'POST', mode: 'navigate', url: `${ORIGIN}/` })

    expect(classifyShellRequest(facts, context)).toBe('not-handled')
    expect(classifyShellRequest(navigation, context)).toBe('not-handled')
  })

  it('does not handle a script fetch of the root address', () => {
    const facts = request({ mode: 'cors', url: `${ORIGIN}/` })

    expect(classifyShellRequest(facts, context)).toBe('not-handled')
  })
})
