// editor/elements/element-editor-test-support.tsx
import type { ElementEditor } from './element-editor'

/**
 * An element editor with an inspector that renders nothing. A test names the fields it cares
 * about; every field the editor entry gains lands here once.
 */
export function testElementEditor(overrides: Partial<ElementEditor> = {}): ElementEditor {
  return {
    kind: 'test',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
    Inspector: () => null,
    ...overrides,
  }
}
