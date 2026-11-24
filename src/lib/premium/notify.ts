import 'server-only';
import { db } from '@/lib/db';
import { todayInTz } from '@/lib/dates';
import { adminEmails } from '@/lib/admin';
import { buildNotification } from '@/lib/notifications/content';
import { deliver } from '@/lib/notifications/send';

/**
 * Pedido de premium: avisa os admins (caixa de avisos e push) quando chega, e a pessoa quando é aceite.
 * Só o nome de quem pediu; nunca o e-mail. Nunca falha a acção que o disparou.
 */
export async function notifyPremium(kind: 'PREMIUM_REQUEST' | 'PREMIUM_GRANTED', i: { requesterId: string; requesterName: string }): Promise<void> {
  try {
    const at = Date.now();
    const targets =
      kind === 'PREMIUM_REQUEST'
        ? await db.user.findMany({ where: { email: { in: adminEmails(), mode: 'insensitive' } }, select: { id: true, locale: true, timezone: true } })
        : await db.user.findMany({ where: { id: i.requesterId }, select: { id: true, locale: true, timezone: true } });
    for (const u of targets) {
      const content = buildNotification(kind, { locale: u.locale, date: todayInTz(u.timezone), tz: u.timezone, friendName: i.requesterName });
      await deliver(u.id, { kind, periodKey: `${i.requesterId}:${at}`, ...content });
    }
  } catch (err) {
    console.error('[premium] Falha no aviso:', err instanceof Error ? err.message : err);
  }
}
