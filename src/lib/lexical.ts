/** Build a minimal Lexical rich-text value from plain paragraphs (used by the seed script). */
export const textToLexical = (blocks: Array<string | { h2: string }>) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: blocks.map((b) => {
      const isHeading = typeof b !== 'string'
      const text = isHeading ? b.h2 : b
      return {
        type: isHeading ? 'heading' : 'paragraph',
        ...(isHeading ? { tag: 'h2' } : { textFormat: 0, textStyle: '' }),
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
      }
    }),
  },
})
