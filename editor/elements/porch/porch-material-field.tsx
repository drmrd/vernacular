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

/**
 * The materials to choose from. A stored id that the registry does not hold comes first, as itself.
 * With "Wood" shown for it, a browser would send no change when the user picks "Wood", and nothing
 * would say that the file holds another material.
 */
function materialOptions(material: string | undefined): { id: string; name: string }[] {
  const entries = Object.values(builtinPorchMaterials.entries)
  if (material === undefined || porchMaterialFor(material).id === material) return entries
  return [{ id: material, name: `Unknown material (${material}), drawn as wood` }, ...entries]
}

export function PorchMaterialField({
  selectId,
  label,
  material,
  onChange,
}: PorchMaterialFieldProps): ReactElement {
  return (
    <Field htmlFor={selectId} label={label}>
      <select
        id={selectId}
        value={material ?? porchMaterialFor(material).id}
        onChange={(event) => onChange(event.target.value)}
      >
        {materialOptions(material).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}
