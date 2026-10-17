// Unit test: our WebCrypto push encryption must decrypt with the reference library (http_ece),
// and the VAPID JWT must verify with the public key.
import crypto from 'node:crypto'
import http from 'node:http'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const ece = require('/tmp/pw/node_modules/http_ece')
const { encryptPayload, generateVapidKeys, sendPush } = await import(process.argv[2])

const ua = crypto.createECDH('prime256v1')
ua.generateKeys()
const auth = crypto.randomBytes(16)
const p256dh = ua.getPublicKey().toString('base64url')
const authS = auth.toString('base64url')
const msg = { title: 'नमस्ते — Tukoor Tukur', body: 'टेस्ट', url: '/x' }
const body = await encryptPayload(new TextEncoder().encode(JSON.stringify(msg)), p256dh, authS)
const plain = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: ua, authSecret: auth })
console.log('DECRYPT_OK', plain.toString() === JSON.stringify(msg))

const keys = await generateVapidKeys()
const got = await new Promise((resolve) => {
  const srv = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      res.writeHead(201).end()
      srv.close()
      resolve({ headers: req.headers, body: Buffer.concat(chunks) })
    })
  })
  srv.listen(0, async () => {
    const code = await sendPush({ endpoint: `http://127.0.0.1:${srv.address().port}/push/abc`, p256dh, auth: authS }, msg, keys, 'mailto:test@tukoortukur.com')
    console.log('SEND_STATUS', code)
  })
})
const plain2 = ece.decrypt(got.body, { version: 'aes128gcm', privateKey: ua, authSecret: auth })
console.log('SEND_DECRYPT_OK', plain2.toString() === JSON.stringify(msg), got.headers['content-encoding'], got.headers.ttl)
const m = /^vapid t=([^,]+), k=(.+)$/.exec(got.headers.authorization || '')
const [h, c, s] = m[1].split('.')
const raw = Buffer.from(m[2], 'base64url')
const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33, 65).toString('base64url') }, format: 'jwk' })
const ok = crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))
console.log('VAPID_SIG_OK', ok, JSON.parse(Buffer.from(c, 'base64url').toString()).aud)
