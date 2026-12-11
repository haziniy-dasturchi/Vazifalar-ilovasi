/**
 * OAuth metama'lumotlari (RFC 9728 va RFC 8414).
 *
 * Avtorizatsiya serveri — Supabase Auth'ning o'zi (OAuth 2.1 server
 * yoqilgan bo'lishi kerak, qarang: docs/mcp-ulanish.md). Biz faqat
 * "bu resurs uchun tokenni kim beradi" degan ko'rsatkichni beramiz.
 */

import { supabaseUrl } from '@/lib/env'

export function avtorizatsiyaServeri(): string {
  return `${supabaseUrl()}/auth/v1`
}

export function himoyalanganResurs(origin: string) {
  return {
    resource: `${origin}/api/mcp`,
    authorization_servers: [avtorizatsiyaServeri()],
    bearer_methods_supported: ['header'],
    scopes_supported: ['openid', 'email', 'profile'],
    resource_name: 'Samara',
    resource_documentation: `${origin}/claude`,
  }
}

const SARLAVHALAR = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'public, max-age=3600',
}

export function resursJavobi(request: Request) {
  return new Response(JSON.stringify(himoyalanganResurs(new URL(request.url).origin)), {
    headers: SARLAVHALAR,
  })
}

/**
 * Eski mijozlar uchun: ular metama'lumotni to'g'ridan-to'g'ri MCP
 * serverining domenidan qidiradi. Supabase'nikini aynan qaytaramiz.
 */
export async function avtorizatsiyaJavobi() {
  const u = new URL(supabaseUrl())
  const javob = await fetch(`${u.origin}/.well-known/oauth-authorization-server/auth/v1`, {
    next: { revalidate: 3600 },
  })
  if (!javob.ok) {
    return new Response(JSON.stringify({ error: 'metadata_unavailable' }), {
      status: 502,
      headers: SARLAVHALAR,
    })
  }
  return new Response(await javob.text(), { headers: SARLAVHALAR })
}
