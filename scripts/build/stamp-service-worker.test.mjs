import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { stampDist, stampWorkerSource } from './stamp-service-worker.mjs'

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

describe('stampDist', () => {
  /** @type {string} */
  let dist

  beforeEach(async () => {
    dist = await mkdtemp(join(tmpdir(), 'vernacular-stamp-'))
  })

  afterEach(async () => {
    await rm(dist, { recursive: true, force: true })
  })

  /** @param {Record<string, string>} files relative path (forward slashes) to text content */
  async function writeBuild(files) {
    for (const [relativePath, text] of Object.entries(files)) {
      const target = join(dist, ...relativePath.split('/'))
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, text)
    }
  }

  const sha256Of = (text) => createHash('sha256').update(text).digest('hex')
  const WORKER = workerQuoting("'")

  it('stamps the worker of a build folder with the files that folder holds', async () => {
    await writeBuild({
      'index.html': '<!doctype html>',
      'favicon.svg': '<svg/>',
      'robots.txt': 'User-agent: *',
      'service-worker.js': WORKER,
    })

    const manifest = await stampDist(dist)

    expect(manifest.buildHash).toMatch(/^[0-9a-f]{16}$/)
    expect(manifest.entries).toEqual([
      { url: '/', sha256: sha256Of('<!doctype html>') },
      { url: '/favicon.svg', sha256: sha256Of('<svg/>') },
    ])
    const stamped = await readFile(join(dist, 'service-worker.js'), 'utf8')
    expect(listFrom(stamped)).toEqual(manifest)
  })

  it('lists a file in a nested assets folder with forward slashes', async () => {
    await writeBuild({
      'index.html': '<!doctype html>',
      'assets/chunks/viewer-abc123.js': 'export {}',
      'service-worker.js': WORKER,
    })

    const manifest = await stampDist(dist)

    expect(manifest.entries.map((entry) => entry.url)).toContain('/assets/chunks/viewer-abc123.js')
  })

  it('fails and leaves the worker unchanged when the folder has no shell document', async () => {
    await writeBuild({ 'favicon.svg': '<svg/>', 'service-worker.js': WORKER })

    await expect(stampDist(dist)).rejects.toThrow('dist has no index.html')

    expect(await readFile(join(dist, 'service-worker.js'), 'utf8')).toBe(WORKER)
  })

  it('fails when the folder has no worker script', async () => {
    await writeBuild({ 'index.html': '<!doctype html>' })

    await expect(stampDist(dist)).rejects.toThrow()
  })
})

describe('stamp-service-worker command line', () => {
  const SCRIPT = join(import.meta.dirname, 'stamp-service-worker.mjs')
  const run = promisify(execFile)

  /** @type {string} */
  let dist

  beforeEach(async () => {
    dist = await mkdtemp(join(tmpdir(), 'vernacular-stamp-cli-'))
  })

  afterEach(async () => {
    await rm(dist, { recursive: true, force: true })
  })

  it('stamps the build folder named on the command line and prints the build hash and entry count', async () => {
    await writeFile(join(dist, 'index.html'), '<!doctype html>')
    await writeFile(join(dist, 'favicon.svg'), '<svg/>')
    await writeFile(join(dist, 'service-worker.js'), workerQuoting("'"))

    const { stdout } = await run(process.execPath, [SCRIPT, dist])

    const stamped = await readFile(join(dist, 'service-worker.js'), 'utf8')
    expect(stamped).not.toContain(PLACEHOLDER)
    const manifest = listFrom(stamped)
    const lines = stdout.split('\n').filter((line) => line.trim() !== '')
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain(manifest.buildHash)
    expect(lines[0].replace(manifest.buildHash, '')).toMatch(
      new RegExp(`\\b${manifest.entries.length}\\b`),
    )
  })

  it('exits 1 with the error message when the folder has no worker script', async () => {
    await writeFile(join(dist, 'index.html'), '<!doctype html>')

    const failure = await run(process.execPath, [SCRIPT, dist]).catch((error) => error)

    expect(failure.code).toBe(1)
    expect(failure.stderr).toContain('service-worker.js')
  })

  it('exits 1 with a usage line when no build folder is given', async () => {
    const failure = await run(process.execPath, [SCRIPT]).catch((error) => error)

    expect(failure.code).toBe(1)
    expect(failure.stderr).toContain('usage:')
    expect(failure.stderr).toContain('<build folder>')
  })
})
