/**
 * RFC 9728 bo'yicha yo'l qo'shilgan shakl: `/api/mcp` resursi uchun
 * mijozlar avval shu manzilni so'raydi. Capacitor build'ida chetga olinadi.
 */
import { resursJavobi } from '@/lib/mcp/metamalumot'

export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  return resursJavobi(request)
}
