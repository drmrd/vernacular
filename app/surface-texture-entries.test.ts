import { describe, expect, it } from 'vitest'
import { parseSurfaceTextureEntries } from './surface-texture-entries'

const SCOPE = 'pack:sample-pack@1.0.0'
const EXTERIOR_HASH = 'a'.repeat(64)
const FLOOR_HASH = 'b0'.repeat(32)
const FLOOR = { scope: SCOPE, contentHash: FLOOR_HASH }

describe('parseSurfaceTextureEntries', () => {
  it('maps each role to its texture reference', () => {
    const parsed = parseSurfaceTextureEntries(
      `exterior:${SCOPE}#${EXTERIOR_HASH},floor:${SCOPE}#${FLOOR_HASH}`,
    )

    expect(parsed).toStrictEqual({
      roles: {
        exterior: { scope: SCOPE, contentHash: EXTERIOR_HASH },
        floor: FLOOR,
      },
      rejectedEntries: [],
    })
  })

  it('rejects an entry with an unknown role and keeps the others', () => {
    const rejected = `roof:${SCOPE}#${EXTERIOR_HASH}`

    const parsed = parseSurfaceTextureEntries(`${rejected},floor:${SCOPE}#${FLOOR_HASH}`)

    expect(parsed).toStrictEqual({ roles: { floor: FLOOR }, rejectedEntries: [rejected] })
  })

  it('rejects an entry whose reference has no content hash', () => {
    const rejected = `ceiling:${SCOPE}`

    const parsed = parseSurfaceTextureEntries(`${rejected},floor:${SCOPE}#${FLOOR_HASH}`)

    expect(parsed).toStrictEqual({ roles: { floor: FLOOR }, rejectedEntries: [rejected] })
  })

  it('rejects an entry whose content hash is not 64 lowercase hexadecimal characters', () => {
    const tooShort = `exterior:${SCOPE}#abc`
    const uppercase = `interior:${SCOPE}#${'A'.repeat(64)}`

    const parsed = parseSurfaceTextureEntries(
      `${tooShort},${uppercase},floor:${SCOPE}#${FLOOR_HASH}`,
    )

    expect(parsed).toStrictEqual({
      roles: { floor: FLOOR },
      rejectedEntries: [tooShort, uppercase],
    })
  })

  it('rejects an entry with no role separator', () => {
    const parsed = parseSurfaceTextureEntries('floor')

    expect(parsed).toStrictEqual({ roles: {}, rejectedEntries: ['floor'] })
  })

  it('keeps a scope that itself contains a colon', () => {
    const { roles } = parseSurfaceTextureEntries(`interior:${SCOPE}#${EXTERIOR_HASH}`)

    expect(roles.interior?.scope).toBe(SCOPE)
  })
})
