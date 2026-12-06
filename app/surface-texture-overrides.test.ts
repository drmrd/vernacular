import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import {
  SURFACE_TEXTURES_PARAM,
  requestedSurfaceTextureRoleMap,
  surfaceTextureRoleMap,
} from './surface-texture-overrides'

const SCOPE = 'pack:sample-pack@1.0.0'
const EXTERIOR_HASH = 'a'.repeat(64)
const FLOOR_HASH = 'b0'.repeat(32)
const ACTIVE_NOTICE =
  'surfaceTextures is a development-only interim path (issue #1272); it saves nothing to the project.'

function developmentBuildWith(urlValue: string | null) {
  return surfaceTextureRoleMap({ developmentBuild: true, urlValue })
}

describe('surfaceTextureRoleMap', () => {
  let warn: MockInstance<typeof console.warn>

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('maps each role to its texture reference', () => {
    const roles = developmentBuildWith(
      `exterior:${SCOPE}#${EXTERIOR_HASH},floor:${SCOPE}#${FLOOR_HASH}`,
    )

    expect(roles).toStrictEqual({
      exterior: { scope: SCOPE, contentHash: EXTERIOR_HASH },
      floor: { scope: SCOPE, contentHash: FLOOR_HASH },
    })
  })

  it('gives no map in a production build, whatever the address says', () => {
    const roles = surfaceTextureRoleMap({
      developmentBuild: false,
      urlValue: `floor:${SCOPE}#${FLOOR_HASH}`,
    })

    expect(roles).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('gives no map when the address has no parameter', () => {
    expect(developmentBuildWith(null)).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('skips an entry with an unknown role and warns', () => {
    const roles = developmentBuildWith(
      `roof:${SCOPE}#${EXTERIOR_HASH},floor:${SCOPE}#${FLOOR_HASH}`,
    )

    expect(roles).toStrictEqual({ floor: { scope: SCOPE, contentHash: FLOOR_HASH } })
    expect(warn).toHaveBeenCalledWith(
      `surfaceTextures: "roof:${SCOPE}#${EXTERIOR_HASH}" is not <role>:<asset reference>`,
    )
  })

  it('skips an entry whose reference has no content hash and warns', () => {
    const roles = developmentBuildWith(`ceiling:${SCOPE},floor:${SCOPE}#${FLOOR_HASH}`)

    expect(roles).toStrictEqual({ floor: { scope: SCOPE, contentHash: FLOOR_HASH } })
    expect(warn).toHaveBeenCalledWith(
      `surfaceTextures: "ceiling:${SCOPE}" is not <role>:<asset reference>`,
    )
  })

  it('skips an entry whose content hash is not 64 hexadecimal characters and warns', () => {
    const tooShort = `exterior:${SCOPE}#abc`
    const uppercase = `interior:${SCOPE}#${'A'.repeat(64)}`

    const roles = developmentBuildWith(`${tooShort},${uppercase},floor:${SCOPE}#${FLOOR_HASH}`)

    expect(roles).toStrictEqual({ floor: { scope: SCOPE, contentHash: FLOOR_HASH } })
    expect(warn).toHaveBeenCalledWith(
      `surfaceTextures: "${tooShort}" is not <role>:<asset reference>`,
    )
    expect(warn).toHaveBeenCalledWith(
      `surfaceTextures: "${uppercase}" is not <role>:<asset reference>`,
    )
  })

  it('keeps a scope that itself contains a colon', () => {
    const roles = developmentBuildWith(`interior:${SCOPE}#${EXTERIOR_HASH}`)

    expect(roles?.interior?.scope).toBe(SCOPE)
  })

  it('says one time that the path is active and saves nothing', () => {
    developmentBuildWith(`exterior:${SCOPE}#${EXTERIOR_HASH},floor:${SCOPE}#${FLOOR_HASH}`)

    const notices = warn.mock.calls.filter(([message]) => message === ACTIVE_NOTICE)
    expect(notices).toHaveLength(1)
  })
})

describe('requestedSurfaceTextureRoleMap', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('reads the role map from the surfaceTextures parameter of the page address', () => {
    window.history.replaceState(
      null,
      '',
      `/?${SURFACE_TEXTURES_PARAM}=${encodeURIComponent(`floor:${SCOPE}#${FLOOR_HASH}`)}`,
    )

    expect(requestedSurfaceTextureRoleMap()).toStrictEqual({
      floor: { scope: SCOPE, contentHash: FLOOR_HASH },
    })
  })

  it('gives no map when the page address has no surfaceTextures parameter', () => {
    expect(requestedSurfaceTextureRoleMap()).toBeUndefined()
  })
})
