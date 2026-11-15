'use client'
import { useRowLabel } from '@payloadcms/ui'

const KIND: Record<string, string> = { vividrelay: '🟢 Vivid Relay', telegram: '✈️ Telegram', whapi: '🟢 Whapi', webhook: '🔗 Webhook' }

export function RelayRowLabel() {
  const { data, rowNumber } = useRowLabel<any>()
  const off = data?.enabled === false ? ' (band)' : ''
  return <span>{`${KIND[data?.kind] || ''} ${data?.label || `#${(rowNumber ?? 0) + 1}`}${off}`}</span>
}
