import { getPayload as getPayloadBase } from 'payload'
import config from '@payload-config'
import { cache } from 'react'

export const getPayload = cache(() => getPayloadBase({ config }))
