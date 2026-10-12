import { RichText as LexicalRichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { embedSrc } from '@/lib/utils'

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

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  blocks: {
    embed: ({ node }: any) => <Embed url={node.fields.url} caption={node.fields.caption} />,
  },
})

export function RichText({ data, className = 'prose' }: { data: any; className?: string }) {
  if (!data) return null
  return <LexicalRichText data={data} converters={converters} className={className} disableContainer={false} />
}
