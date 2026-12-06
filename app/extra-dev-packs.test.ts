import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  EXTRA_PACKS_PARAM,
  extraPackNames,
  requestedExtraPackNames,
  type ExtraPackRequest,
} from './extra-dev-packs'

const VALID_NAME = 'my-pack-1.0.0'

function developmentRequest(overrides: Partial<ExtraPackRequest>): ExtraPackRequest {
  return { developmentBuild: true, urlValue: null, environmentValue: undefined, ...overrides }
}

describe('the extra pack names of a development build', () => {
  it('reads comma-separated folder names from the URL value', () => {
    const names = extraPackNames(
      developmentRequest({ urlValue: 'my-pack-1.0.0, other-pack-2.1.0' }),
    )

    expect(names).toEqual(['my-pack-1.0.0', 'other-pack-2.1.0'])
  })

  it('uses the environment value when the address has no packs parameter', () => {
    const names = extraPackNames(
      developmentRequest({ urlValue: null, environmentValue: 'env-pack-1.0.0,env-pack-2.0.0' }),
    )

    expect(names).toEqual(['env-pack-1.0.0', 'env-pack-2.0.0'])
  })

  it('lets the URL value replace the environment value', () => {
    const names = extraPackNames(
      developmentRequest({ urlValue: 'url-pack-1.0.0', environmentValue: 'env-pack-1.0.0' }),
    )

    expect(names).toEqual(['url-pack-1.0.0'])
  })

  it('lets an empty URL value switch the environment list off', () => {
    const names = extraPackNames(developmentRequest({ urlValue: '', environmentValue: VALID_NAME }))

    expect(names).toEqual([])
  })

  it('gives no names in a production build, whatever the URL and the environment say', () => {
    const names = extraPackNames({
      developmentBuild: false,
      urlValue: VALID_NAME,
      environmentValue: 'env-pack-1.0.0',
    })

    expect(names).toEqual([])
  })

  it('drops empty entries and repeats', () => {
    const names = extraPackNames(developmentRequest({ urlValue: 'a-1.0.0,,a-1.0.0, ' }))

    expect(names).toEqual(['a-1.0.0'])
  })

  it.each(['../secrets', 'a/b', 'https://example.org/pack', '.hidden', 'a..b'])(
    'drops the entry %s because it is not a plain folder name',
    (entry) => {
      expect(extraPackNames(developmentRequest({ urlValue: entry }))).toEqual([])
      expect(extraPackNames(developmentRequest({ urlValue: `${entry},${VALID_NAME}` }))).toEqual([
        VALID_NAME,
      ])
    },
  )
})

describe('the extra pack names this page requests', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    window.history.replaceState(null, '', '/')
  })

  it('reads the packs parameter of the page address', () => {
    window.history.replaceState(null, '', `/?${EXTRA_PACKS_PARAM}=my-pack-1.0.0`)

    expect(requestedExtraPackNames()).toEqual(['my-pack-1.0.0'])
  })

  it('reads VITE_EXTRA_PACKS when the address has no packs parameter', () => {
    vi.stubEnv('VITE_EXTRA_PACKS', 'env-pack-1.0.0')

    expect(requestedExtraPackNames()).toEqual(['env-pack-1.0.0'])
  })

  it('gives no names when the build is not a development build', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_EXTRA_PACKS', 'env-pack-1.0.0')
    window.history.replaceState(null, '', `/?${EXTRA_PACKS_PARAM}=my-pack-1.0.0`)

    expect(requestedExtraPackNames()).toEqual([])
  })
})
