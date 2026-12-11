/** OAuth himoyalangan resurs metama'lumoti (RFC 9728). Capacitor build'ida chetga olinadi. */
import { resursJavobi } from '@/lib/mcp/metamalumot'

export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  return resursJavobi(request)
}
