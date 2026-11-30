import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import type { AssetService } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider, useAssetRegistry } from './asset-registry-context'

afterEach(cleanup)

function RegistryProbe({ onRegistry }: { onRegistry: (registry: AssetService) => void }) {
  onRegistry(useAssetRegistry())
  return null
}

describe('AssetRegistryProvider', () => {
  it('exposes the provided asset registry to consumers', () => {
    const someRegistry = new AssetRegistry([])
    let captured: AssetService | undefined
    render(
      <AssetRegistryProvider registry={someRegistry}>
        <RegistryProbe
          onRegistry={(registry) => {
            captured = registry
          }}
        />
      </AssetRegistryProvider>,
    )

    expect(captured).toBe(someRegistry)
  })

  it('falls back to a working empty registry outside a provider', async () => {
    let captured: AssetService | undefined
    render(
      <RegistryProbe
        onRegistry={(registry) => {
          captured = registry
        }}
      />,
    )

    expect(captured).toBeDefined()
    expect(await captured!.list()).toEqual([])
  })

  it('the fallback registry answers a missing asset for any reference', async () => {
    let captured: AssetService | undefined
    render(
      <RegistryProbe
        onRegistry={(registry) => {
          captured = registry
        }}
      />,
    )

    const resolution = await captured!.resolve({ scope: 'user', contentHash: 'h' })

    expect(resolution.outcome).toBe('missing')
  })
})
