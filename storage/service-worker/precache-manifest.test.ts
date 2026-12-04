import { describe, expect, it } from 'vitest'
import { readPrecacheManifest, type PrecacheManifest } from './precache-manifest'

const BUILD_HASH = '0123456789abcdef'
const ENTRY_HASH = 'a'.repeat(64)

function stampedManifest(): PrecacheManifest {
  return {
    buildHash: BUILD_HASH,
    entries: [
      { url: '/', sha256: ENTRY_HASH },
      { url: '/assets/main-1a2b3c.js', sha256: 'b'.repeat(64) },
    ],
  }
}

describe('readPrecacheManifest', () => {
  it('reads a stamped list', () => {
    const manifest = stampedManifest()

    expect(readPrecacheManifest(JSON.stringify(manifest))).toEqual(manifest)
  })

  it('reads nothing from the unstamped placeholder', () => {
    expect(readPrecacheManifest('__VERNACULAR_PRECACHE_MANIFEST__')).toBeNull()
  })

  it('reads nothing from text that is not JSON', () => {
    expect(readPrecacheManifest('{"buildHash": ')).toBeNull()
  })

  it.each([
    ['missing', undefined],
    ['too short', '0123456789abcde'],
    ['too long', '0123456789abcdef0'],
    ['uppercase', '0123456789ABCDEF'],
    ['not hexadecimal', '0123456789abcdeg'],
  ])('reads nothing when the build hash is %s', (_label, buildHash) => {
    const text = JSON.stringify({ ...stampedManifest(), buildHash })

    expect(readPrecacheManifest(text)).toBeNull()
  })

  it.each([
    ['has no address', { sha256: ENTRY_HASH }],
    ['has an address that does not start with a slash', { url: 'assets/a.js', sha256: ENTRY_HASH }],
  ])('reads nothing when an entry %s', (_label, entry) => {
    const text = JSON.stringify({ buildHash: BUILD_HASH, entries: [entry] })

    expect(readPrecacheManifest(text)).toBeNull()
  })

  it.each([
    ['too short', 'a'.repeat(63)],
    ['uppercase', 'A'.repeat(64)],
    ['not hexadecimal', 'g'.repeat(64)],
  ])('reads nothing when an entry hash is %s', (_label, sha256) => {
    const text = JSON.stringify({ buildHash: BUILD_HASH, entries: [{ url: '/', sha256 }] })

    expect(readPrecacheManifest(text)).toBeNull()
  })
})
