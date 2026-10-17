import { articleEntries, articleFiles, mainEntries, urlsetXml, xmlResponse } from '@/lib/sitemapData'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (file === 'main.xml') return xmlResponse(urlsetXml(await mainEntries()))
  const m = file.match(/^articles-(\d{1,4})\.xml$/)
  if (m) {
    const n = Number(m[1])
    if (n >= 1 && n <= (await articleFiles())) return xmlResponse(urlsetXml(await articleEntries(n)))
  }
  return new Response('Not found', { status: 404 })
}
