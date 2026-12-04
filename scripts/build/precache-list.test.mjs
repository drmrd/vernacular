import { describe, expect, it } from 'vitest'
import { precacheAddresses, precacheManifest } from './precache-list.mjs'

const SHELL = 'index.html'

/** @param {readonly string[]} extraPaths */
function listed(extraPaths) {
  return precacheAddresses([SHELL, ...extraPaths]).map((entry) => entry.path)
}

describe('precacheAddresses', () => {
  it('lists the shell document at the root address', () => {
    expect(precacheAddresses([SHELL])).toEqual([{ path: 'index.html', url: '/' }])
  })

  it('lists every file under assets, including chunks that load on demand', () => {
    const paths = ['assets/index-abc123.js', 'assets/index-abc123.css', 'assets/deep/chunk-9f.js']
    const result = precacheAddresses([SHELL, ...paths])
    expect(result).toEqual(expect.arrayContaining(paths.map((path) => ({ path, url: `/${path}` }))))
  })

  it('lists the icons and the web manifest', () => {
    const paths = [
      'favicon.svg',
      'favicon.ico',
      'apple-touch-icon.png',
      'icon-192.png',
      'icon-512.png',
      'manifest.webmanifest',
    ]
    expect(listed(paths)).toEqual(expect.arrayContaining(paths))
  })

  it('lists the manifest and the thumbnails of every bundled pack version', () => {
    const paths = [
      'packs/p-1.0.0/manifest.json',
      'packs/p-1.0.0/thumbnails/chair.png',
      'packs/p-1.1.0/manifest.json',
      'packs/p-1.1.0/thumbnails/chair.png',
    ]
    expect(listed(paths)).toEqual(expect.arrayContaining(paths))
  })

  it('lists the models and textures of the newest version of a pack', () => {
    const newest = ['packs/p-1.1.1/assets/chair.glb', 'packs/p-1.1.1/assets/oak.png']
    const older = ['packs/p-1.1.0/assets/chair.glb', 'packs/p-1.0.0/assets/chair.glb']
    expect(listed([...older, ...newest])).toEqual(expect.arrayContaining(newest))
  })

  it('leaves out the models and textures of an older pack version', () => {
    const newest = ['packs/p-1.1.1/assets/chair.glb']
    const older = ['packs/p-1.1.0/assets/chair.glb', 'packs/p-1.0.0/assets/chair.glb']
    const result = listed([...older, ...newest])
    for (const path of older) expect(result).not.toContain(path)
  })

  it('compares pack versions number by number', () => {
    const result = listed(['packs/p-1.9.0/assets/chair.glb', 'packs/p-1.10.0/assets/chair.glb'])
    expect(result).toContain('packs/p-1.10.0/assets/chair.glb')
    expect(result).not.toContain('packs/p-1.9.0/assets/chair.glb')
  })

  it('picks the newest version of each pack name on its own', () => {
    const result = listed([
      'packs/p-1.0.0/assets/a.glb',
      'packs/p-2.0.0/assets/a.glb',
      'packs/q-1.0.0/assets/b.glb',
    ])
    expect(result).toContain('packs/p-2.0.0/assets/a.glb')
    expect(result).toContain('packs/q-1.0.0/assets/b.glb')
    expect(result).not.toContain('packs/p-1.0.0/assets/a.glb')
  })

  it('leaves out the worker script, the mock worker, and pack license files', () => {
    const result = listed([
      'service-worker.js',
      'mockServiceWorker.js',
      'packs/p-1.0.0/manifest.json',
      'packs/p-1.0.0/licenses/LICENSE.txt',
      'packs/p-1.0.0/LICENSE',
    ])
    expect(result).toEqual(['index.html', 'packs/p-1.0.0/manifest.json'])
  })

  it('leaves out a file that no rule names', () => {
    expect(listed(['robots.txt'])).toEqual(['index.html'])
  })

  it('sorts the list by address', () => {
    const result = precacheAddresses([
      'icon-512.png',
      'favicon.svg',
      'assets/b.js',
      SHELL,
      'assets/a.js',
    ])
    const urls = result.map((entry) => entry.url)
    expect(urls).toEqual(['/', '/assets/a.js', '/assets/b.js', '/favicon.svg', '/icon-512.png'])
  })

  it('fails when the build has no shell document', () => {
    expect(() => precacheAddresses(['assets/a.js'])).toThrow('dist has no index.html')
  })
})

const ABC_SHA256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
const HASH_PATTERN = /^[0-9a-f]{16}$/

/** @param {string} text */
function bytesOf(text) {
  return new TextEncoder().encode(text)
}

/** @param {readonly [string, string][]} pairs url and content for each file */
function filesOf(pairs) {
  return pairs.map(([url, text]) => ({ url, bytes: bytesOf(text) }))
}

describe('precacheManifest', () => {
  const baseFiles = [
    ['/', '<html></html>'],
    ['/assets/a.js', 'one'],
    ['/assets/b.js', 'two'],
  ]

  it('gives each entry the SHA-256 of its bytes', () => {
    const manifest = precacheManifest(filesOf([['/assets/a.js', 'abc']]))
    expect(manifest.entries).toEqual([{ url: '/assets/a.js', sha256: ABC_SHA256 }])
  })

  it('gives the same build hash for the same files in any order', () => {
    const forward = precacheManifest(filesOf(baseFiles))
    const backward = precacheManifest(filesOf([...baseFiles].reverse()))
    expect(backward.buildHash).toBe(forward.buildHash)
  })

  it('changes the build hash when one byte of one file changes', () => {
    const before = precacheManifest(filesOf(baseFiles))
    const after = precacheManifest(filesOf([baseFiles[0], baseFiles[1], ['/assets/b.js', 'twp']]))
    expect(after.buildHash).not.toBe(before.buildHash)
  })

  it('changes the build hash when a file is added', () => {
    const before = precacheManifest(filesOf(baseFiles))
    const after = precacheManifest(filesOf([...baseFiles, ['/favicon.svg', '<svg/>']]))
    expect(after.buildHash).not.toBe(before.buildHash)
  })

  it('makes a build hash of 16 lowercase hexadecimal characters', () => {
    expect(precacheManifest(filesOf(baseFiles)).buildHash).toMatch(HASH_PATTERN)
  })
})
