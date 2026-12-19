/**
 * /.well-known/assetlinks.json — tells Android that our own app (com.tukoortukur.app) may show this site
 * full screen, without the browser's address bar, and may open its links.
 *
 * The app is recognised by the SHA-256 fingerprint of the key it was signed with. Fingerprints are public
 * (not secret); they are kept in the Cloudflare variable / secret ANDROID_CERT_SHA256, several separated by
 * a comma: the Play Store's "App signing key" one, and the upload key's for builds installed by hand.
 */
export const dynamic = 'force-dynamic'

const PACKAGE = 'com.tukoortukur.app'

export async function GET() {
  let env: Record<string, any> = process.env as any
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    env = { ...env, ...((await getCloudflareContext({ async: true })).env as any) }
  } catch {
    /* not on Cloudflare */
  }
  const prints = String(env.ANDROID_CERT_SHA256 || '')
    .split(/[,;\s]+/)
    .map((x) => x.trim().toUpperCase())
    // AA:BB:… — 32 pairs
    .filter((x) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(x))
  const body = prints.length
    ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: PACKAGE, sha256_cert_fingerprints: [...new Set(prints)] } }]
    : []
  return new Response(JSON.stringify(body, null, 2), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } })
}
