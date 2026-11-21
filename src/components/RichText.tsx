import { LinkJSXConverter, RichText as LexicalRichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { articlePath, embedSrc } from '@/lib/utils'
import { tidyMarkdown } from '@/lib/lexical'
import { getLang, lp, type Lang } from '@/lib/i18n'
import { getAllCategories } from '@/lib/queries'
import { SliderById } from './SliderSlot'

const Embed = ({ url, caption }: { url: string; caption?: string }) => {
  const e = embedSrc(url)
  if (!e) {
    return (
      <p>
        <a href={url} target="_blank" rel="noopener noreferrer">
          {caption || url}
        </a>
      </p>
    )
  }
  return (
    <figure className="embed">
      <iframe
        src={e.src}
        style={{ aspectRatio: e.ratio }}
        loading="lazy"
        title={caption || 'Embedded post'}
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}

/** Internal links (to another story/page chosen in the editor) → the real site URL, in the reader's language. */
const makeHref = (lang: Lang, catSlug: Map<string, string>) => ({ linkNode }: any) => {
  const { relationTo, value } = linkNode?.fields?.doc || {}
  const doc = value && typeof value === 'object' ? value : null
  if (!doc?.slug) return '#'
  return lp(lang, docPath(relationTo, doc, catSlug))
}

const docPath = (relationTo: string, doc: any, catSlug: Map<string, string>): string => {
  switch (relationTo) {
    case 'articles': {
      // the linked story's category is usually just an id here — look up its slug
      const c = doc.category
      const slug = c && typeof c === 'object' ? c.slug : catSlug.get(String(c))
      return articlePath({ ...doc, category: slug ? { slug } : null })
    }
    case 'pages':
    case 'categories':
      return `/${doc.slug}`
    case 'web-stories':
      return `/web-stories/${doc.slug}`
    case 'reels':
      return `/reels/${doc.slug}`
    case 'live-blogs':
      return `/live/${doc.slug}`
    case 'columns':
      return `/columns/${doc.slug}`
    default:
      return '/'
  }
}

const makeConverters = (internalDocToHref: ReturnType<typeof makeHref>): JSXConvertersFunction => ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({ internalDocToHref }),
  blocks: {
    embed: ({ node }: any) => <Embed url={node.fields.url} caption={node.fields.caption} />,
    slider: ({ node }: any) => {
      const v = node.fields?.slider
      const id = v && typeof v === 'object' ? v.id : v
      return id != null ? <SliderById id={id} /> : null
    },
  },
})

export async function RichText({ data, className = 'prose' }: { data: any; className?: string }) {
  if (!data) return null
  const [lang, cats] = await Promise.all([getLang(), getAllCategories()])
  const catSlug = new Map(cats.map((c: any) => [String(c.id), c.slug]))
  const converters = makeConverters(makeHref(lang, catSlug))
  return <LexicalRichText data={tidyMarkdown(data)} converters={converters} className={className} disableContainer={false} />
}
