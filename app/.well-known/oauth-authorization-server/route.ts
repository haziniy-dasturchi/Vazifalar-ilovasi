/** Eski MCP mijozlar uchun avtorizatsiya serveri metama'lumoti. Capacitor build'ida chetga olinadi. */
import { avtorizatsiyaJavobi } from '@/lib/mcp/metamalumot'

export const dynamic = 'force-dynamic'

export function GET() {
  return avtorizatsiyaJavobi()
}
