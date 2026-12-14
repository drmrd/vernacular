import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, act, cleanup } from '@testing-library/react'
import { createSelectionStore } from '../selection/selection-store'
import { SelectionProvider } from './selection-provider'
import { useSelection, useSelectedElements, useSelectionIds } from './selection-context'
import { elementKey } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

function SelectionReadout() {
  const selection = useSelection()
  const ids = useSelectionIds()
  return (
    <button type="button" onClick={() => selection.select(elementRefOf('wall:a'))}>
      {ids.size === 0 ? 'none' : [...ids].join(',')}
    </button>
  )
}

describe('SelectionProvider', () => {
  it('shares a selection store and re-renders consumers on change', () => {
    const store = createSelectionStore()
    render(
      <SelectionProvider store={store}>
        <SelectionReadout />
      </SelectionProvider>,
    )

    expect(screen.getByRole('button')).toHaveTextContent('none')
    act(() => {
      store.select(elementRefOf('wall:a'))
    })
    expect(screen.getByRole('button')).toHaveTextContent('wall:a')
  })

  it('throws when useSelection is used outside a provider', () => {
    function Orphan() {
      useSelection()
      return null
    }
    expect(() => render(<Orphan />)).toThrow(/SelectionProvider/)
  })
})

describe('useSelectedElements', () => {
  function SelectedKeys() {
    const elements = useSelectedElements()
    return <p>{elements.length === 0 ? 'none' : elements.map(elementKey).join(',')}</p>
  }

  function renderWithin(store: ReturnType<typeof createSelectionStore>) {
    render(
      <SelectionProvider store={store}>
        <SelectedKeys />
      </SelectionProvider>,
    )
  }

  it('gives the selected references in the order they were selected', () => {
    const store = createSelectionStore()
    store.setSelection([elementRefOf('wall:b'), elementRefOf('wall:a')])
    renderWithin(store)

    expect(screen.getByText('wall:b,wall:a')).toBeInTheDocument()
  })

  it('renders again when the selection changes', () => {
    const store = createSelectionStore()
    renderWithin(store)

    expect(screen.getByText('none')).toBeInTheDocument()
    act(() => {
      store.select(elementRefOf('wall:a'))
    })
    expect(screen.getByText('wall:a')).toBeInTheDocument()
  })

  it('throws when useSelectedElements is used outside a provider', () => {
    function Orphan() {
      useSelectedElements()
      return null
    }
    expect(() => render(<Orphan />)).toThrow(/SelectionProvider/)
  })
})
