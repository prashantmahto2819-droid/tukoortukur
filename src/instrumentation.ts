/** Logs the real message of any server render error (Next.js hides it in production). */
export async function onRequestError(err: unknown, request: { path?: string; method?: string }) {
  const e = err as any
  if (typeof e?.digest === 'string' && e.digest.startsWith('NEXT_')) return // redirects / notFound
  console.error(
    'REQUEST_ERROR ' +
      JSON.stringify({ path: request?.path, name: e?.name, message: e?.message, cause: String(e?.cause ?? ''), digest: e?.digest }),
  )
}
