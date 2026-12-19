import { useActiveToolLabel } from './use-active-tool-label'

export function ActiveToolStatus() {
  return <output aria-label="Active tool">{useActiveToolLabel()}</output>
}
