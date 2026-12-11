/**
 * MCP so'rovidagi `Authorization: Bearer ...` tokenini tekshirish.
 *
 * Token Supabase Auth'ning OAuth 2.1 serveri bergan oddiy Supabase
 * access token'i (JWT). Imzo Supabase'ning ochiq kalitlari (JWKS)
 * bilan tarmoqsiz tekshiriladi — middleware'dagi bilan bir xil usul.
 */

import { createRemoteJWKSet, jwtVerify } from 'jose'
import { supabaseUrl } from '@/lib/env'

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined

export type TokenEgasi = { foydalanuvchiId: string; token: string; mijozId?: string }

export function bearerOl(sarlavha: string | null): string | null {
  if (!sarlavha) return null
  const m = /^Bearer\s+(\S+)$/i.exec(sarlavha.trim())
  return m ? m[1] : null
}

export async function tokenniTekshir(token: string): Promise<TokenEgasi | null> {
  jwks ??= createRemoteJWKSet(new URL(`${supabaseUrl()}/auth/v1/.well-known/jwks.json`))
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `${supabaseUrl()}/auth/v1`,
    })
    if (typeof payload.sub !== 'string' || payload.role !== 'authenticated') return null
    return {
      foydalanuvchiId: payload.sub,
      token,
      mijozId: typeof payload.client_id === 'string' ? payload.client_id : undefined,
    }
  } catch {
    return null
  }
}
