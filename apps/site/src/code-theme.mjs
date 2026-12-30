/**
 * The spec's code colours (design/SPEC.md, "Code blocks") as VS Code themes for
 * Expressive Code, dark and light. They repeat design/tokens.css, whose
 * --dq-code-bg is the background (astro.config.mjs).
 */
const theme = (name, type, colour) => ({
  name,
  type,
  colors: {
    'editor.background': colour.background,
    'editor.foreground': colour.text,
  },
  tokenColors: [
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: colour.quiet, fontStyle: 'italic' },
    },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'keyword.control',
        'variable.language',
        'constant.language',
      ],
      settings: { foreground: colour.keyword },
    },
    {
      scope: ['string', 'string.quoted', 'string.template'],
      settings: { foreground: colour.string },
    },
    {
      scope: [
        'entity.name.type',
        'entity.name.class',
        'support.type',
        'support.class',
        'entity.name.tag',
        'entity.name.function',
        'support.function',
      ],
      settings: { foreground: colour.type },
    },
    {
      scope: [
        'entity.other.attribute-name',
        'meta.object-literal.key',
        'support.type.property-name',
        'variable.parameter',
        'constant.numeric',
      ],
      settings: { foreground: colour.attribute },
    },
    {
      scope: ['punctuation', 'meta.brace', 'keyword.operator'],
      settings: { foreground: colour.quiet },
    },
  ],
});

export const codeThemes = [
  theme('dotquilt-dark', 'dark', {
    background: '#0c1012',
    text: '#f9fbfb',
    quiet: '#9ca8ab',
    keyword: '#65d2d2',
    string: '#b5d9b0',
    type: '#a9c8f0',
    attribute: '#dcc9a2',
  }),
  theme('dotquilt-light', 'light', {
    background: '#f9fbfb',
    text: '#090b0c',
    quiet: '#56676a',
    keyword: '#007176',
    string: '#2c6b3c',
    type: '#365d9c',
    attribute: '#80591a',
  }),
];
