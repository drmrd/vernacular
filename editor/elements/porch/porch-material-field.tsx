import type { ReactElement } from 'react'
import { builtinPorchMaterials, porchMaterialFor } from '../../../core'
import { Field } from '../../design-system'

export interface PorchMaterialFieldProps {
  selectId: string
  label: string
  /** The stored id. Absent: the field shows "Wood". Not in the registry: the field shows one more option that names it. */
  material: string | undefined
  onChange: (id: string) => void
}

/** The stored id when the registry does not hold it. */
function unknownIdOf(material: string | undefined): string | undefined {
  return porchMaterialFor(material).id === material ? undefined : material
}

/**
 * The materials to choose from. An unknown id comes first, as itself.
 * With "Wood" shown for it, a browser would send no change when the user picks "Wood", and nothing
 * would say that the file holds another material.
 */
function materialOptions(unknownId: string | undefined): { id: string; name: string }[] {
  const entries = Object.values(builtinPorchMaterials.entries)
  if (unknownId === undefined) return entries
  return [{ id: unknownId, name: `Unknown material (${unknownId})` }, ...entries]
}

export function PorchMaterialField({
  selectId,
  label,
  material,
  onChange,
}: PorchMaterialFieldProps): ReactElement {
  const unknownId = unknownIdOf(material)
  return (
    <Field
      htmlFor={selectId}
      label={label}
      hint={unknownId === undefined ? undefined : 'Drawn as wood'}
    >
      <select
        id={selectId}
        value={material ?? porchMaterialFor(material).id}
        onChange={(event) => onChange(event.target.value)}
      >
        {materialOptions(unknownId).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}
