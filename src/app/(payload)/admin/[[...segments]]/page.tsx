/* THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD. MODIFY AT YOUR OWN RISK. */
import type { Metadata } from 'next'

import config from '@payload-config'
import { RootPage, generatePageMetadata } from '@payloadcms/next/views'
import { importMap } from '../importMap'

type Args = {
  params: Promise<{
    segments: string[]
  }>
  searchParams: Promise<{
    [key: string]: string | string[]
  }>
}

export const generateMetadata = ({ params, searchParams }: Args): Promise<Metadata> =>
  generatePageMetadata({ config, params, searchParams })

const describe = (err: any) =>
  JSON.stringify({ name: err?.name, message: err?.message, cause: String(err?.cause ?? ''), data: err?.data })

const Page = async ({ params, searchParams }: Args) => {
  try {
    return await RootPage({ config, params, searchParams, importMap })
  } catch (err: any) {
    // Production hides error messages; log them so the Cloudflare dashboard shows the real reason.
    if (!(err && typeof err.digest === 'string' && err.digest.startsWith('NEXT_'))) {
      console.error('ADMIN_ERROR ' + describe(err))
    }
    throw err
  }
}

export default Page
