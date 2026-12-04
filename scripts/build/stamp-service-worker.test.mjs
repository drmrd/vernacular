import { describe, expect, it } from 'vitest'
import { stampWorkerSource } from './stamp-service-worker.mjs'

const PLACEHOLDER = '__VERNACULAR_PRECACHE_MANIFEST__'

const MANIFEST = {
  buildHash: '0123456789abcdef',
  entries: [
    { url: '/', sha256: 'a'.repeat(64) },
    { url: '/assets/index-abc123.js', sha256: 'b'.repeat(64) },
  ],
}

/** @param {string} quote */
function workerQuoting(quote) {
  return `const raw = ${quote}${PLACEHOLDER}${quote};\nself.raw = raw;\n`
}

/** Evaluates the stamped `const raw = <literal>;` line and parses the list it holds. */
function listFrom(stamped) {
  const literal = stamped
    .split('\n')[0]
    .replace(/^const raw = /, '')
    .replace(/;$/, '')
  return JSON.parse(new Function(`return ${literal}`)())
}

describe('stampWorkerSource', () => {
  it('replaces the placeholder with the list as a string literal', () => {
    const stamped = stampWorkerSource(workerQuoting("'"), MANIFEST)
    expect(stamped).not.toContain(PLACEHOLDER)
    expect(listFrom(stamped)).toEqual(MANIFEST)
  })

  it.each([
    ['single', "'"],
    ['double', '"'],
    ['backtick', '`'],
  ])('replaces the placeholder whichever quotes the bundler used (%s)', (_name, quote) => {
    const stamped = stampWorkerSource(workerQuoting(quote), MANIFEST)
    expect(listFrom(stamped)).toEqual(MANIFEST)
  })

  it('fails when the worker has no placeholder', () => {
    expect(() => stampWorkerSource('self.raw = "";\n', MANIFEST)).toThrow(
      'expected the precache placeholder once, found 0',
    )
  })

  it('fails when the worker has the placeholder twice', () => {
    const twice = `${workerQuoting("'")}const again = "${PLACEHOLDER}";\n`
    expect(() => stampWorkerSource(twice, MANIFEST)).toThrow(
      'expected the precache placeholder once, found 2',
    )
  })

  it('fails when the worker imports another file', () => {
    const source = `import { helper } from './chunk.js';\n${workerQuoting("'")}`
    expect(() => stampWorkerSource(source, MANIFEST)).toThrow(
      'the service worker must be one file with no imports',
    )
  })

  it('fails when the worker imports another file on demand', () => {
    const source = `${workerQuoting("'")}const lazy = import('./chunk.js');\n`
    expect(() => stampWorkerSource(source, MANIFEST)).toThrow(
      'the service worker must be one file with no imports',
    )
  })
})
