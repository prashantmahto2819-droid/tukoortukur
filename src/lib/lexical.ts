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

/** AI drafts sometimes come with Markdown marks: "## Heading" becomes a real heading, and ** / __ marks are dropped. */
export const mdBlocks = (paras: string[]): Array<string | { h2: string }> =>
  paras.flatMap((raw) => {
    const out: Array<string | { h2: string }> = []
    // a heading line glued on top of its paragraph is split off
    for (const line of raw.split(/\n(?=#{1,4}\s)|(?<=^#{1,4}\s[^\n]*)\n/)) {
      const t = line.trim()
      if (!t) continue
      const h = /^#{1,4}\s+(.+)$/.exec(t) || /^\*\*([^*]{3,90})\*\*:?$/.exec(t)
      const clean = (h ? h[1] : t).replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').trim()
      if (clean) out.push(h ? { h2: clean.replace(/[:：]\s*$/, '') } : clean)
    }
    return out
  })

/** Same repair for a story already saved with the marks in it (done when the page is shown; the saved story is not changed). */
export function tidyMarkdown<T>(data: T): T {
  const root = (data as any)?.root
  if (!root || !Array.isArray(root.children)) return data
  let changed = false
  const children = root.children.map((n: any) => {
    if (n?.type !== 'paragraph' || !Array.isArray(n.children) || n.children.length !== 1 || n.children[0]?.type !== 'text') return n
    const text = String(n.children[0].text || '')
    const h = /^#{1,4}\s+(.+)$/.exec(text.trim())
    if (!h && !/\*\*.+?\*\*/.test(text)) return n
    changed = true
    const clean = (h ? h[1] : text).replace(/\*\*(.+?)\*\*/g, '$1').trim()
    return h ? { ...n, type: 'heading', tag: 'h2', children: [{ ...n.children[0], text: clean }] } : { ...n, children: [{ ...n.children[0], text: clean }] }
  })
  return changed ? ({ ...(data as any), root: { ...root, children } } as T) : data
}
