import { LinkJSXConverter, RichText as LexicalRichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { articlePath, embedSrc } from '@/lib/utils'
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

/** Internal links (to another story/page chosen in the editor) → the real site URL. */
const internalDocToHref = ({ linkNode }: any) => {
  const { relationTo, value } = linkNode?.fields?.doc || {}
  const doc = value && typeof value === 'object' ? value : null
  if (!doc?.slug) return '#'
  switch (relationTo) {
    case 'articles':
      return articlePath(doc)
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
      return '#'
  }
}

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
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

export function RichText({ data, className = 'prose' }: { data: any; className?: string }) {
  if (!data) return null
  return <LexicalRichText data={data} converters={converters} className={className} disableContainer={false} />
}
