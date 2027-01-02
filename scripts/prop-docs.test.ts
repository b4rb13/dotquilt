import { expect, test } from 'bun:test';
import { resolve } from 'node:path';
import ts from 'typescript-min';
import { elements } from '../packages/core/meta/elements.js';

// Editors show a prop's comment while you type. Every option in the element
// manifest needs one in each package's published types, with its default.
const root = resolve(import.meta.dir, '..');
const packages = {
  core: 'register-all',
  react: 'index',
  vue: 'index',
  svelte: 'index',
  angular: 'types/dotquilt-angular',
};
const entry = (name: keyof typeof packages) =>
  resolve(root, 'packages', name, 'dist', `${packages[name]}.d.ts`);
const program = ts.createProgram(
  (Object.keys(packages) as (keyof typeof packages)[]).map(entry),
  {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    skipLibCheck: true,
    strict: true,
  },
);
const checker = program.getTypeChecker();

/** The type that holds a component's props, as its framework reads them. */
function propsOf(type: ts.Type): ts.Type {
  const instance = type.getConstructSignatures()[0]?.getReturnType();
  if (instance) {
    // Vue's components carry theirs in `$props`; a class has them itself.
    const vue = instance.getProperty('$props');
    return vue ? checker.getTypeOfSymbol(vue) : instance;
  }
  // React calls a component with its props, Svelte with its anchor first.
  const props = type.getCallSignatures()[0]?.getParameters().at(-1);
  if (!props) throw new Error('Not a component');
  return checker.getTypeOfSymbol(props);
}

for (const name of ['react', 'vue', 'svelte', 'angular'] as const)
  test(`${name}: every option explains itself in an editor`, () => {
    const source = program.getSourceFile(entry(name));
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) throw new Error(`Build the packages first: ${entry(name)}`);
    const components = new Map(
      checker.getExportsOfModule(module).map((symbol) => [symbol.name, symbol]),
    );
    const bare: string[] = [];
    for (const element of elements) {
      const component = components.get(element.className);
      if (!component) throw new Error(`No ${element.className} in ${name}`);
      const props = propsOf(checker.getTypeOfSymbol(component));
      for (const property of element.properties) {
        // Angular's `lines` input has another name inside its class.
        const prop = props.getProperty(
          name === 'angular' && property.name === 'lines'
            ? 'lineCount'
            : property.name,
        );
        if (!prop) continue;
        if (!prop.getDocumentationComment(checker).length)
          bare.push(`${element.className}.${property.name}`);
        if (
          property.default &&
          !prop.getJsDocTags(checker).some((tag) => tag.name === 'default')
        )
          bare.push(`${element.className}.${property.name}: its default`);
      }
    }
    expect(bare).toEqual([]);
  });
