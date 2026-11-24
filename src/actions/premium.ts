'use server';

import { auth } from '@/auth';
import { db } from '@/lib/db';
import { notifyPremium } from '@/lib/premium/notify';
import { firstName } from '@/lib/friends/rules';

export type PremiumResult = { ok: true } | { ok: false; error: string };

/** "Quero saber quando abrir": grava a data só da primeira vez (idempotente). */
export async function registerPremiumInterest(): Promise<PremiumResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: 'common.errors.unauthorized' };
  await db.user.updateMany({ where: { id: session.user.id, premiumInterestAt: null }, data: { premiumInterestAt: new Date() } });
  return { ok: true };
}

export type PremiumRequestState = 'premium' | 'pending' | 'sent';

/**
 * "Pedir o premium" (guia de boas-vindas): cria ou renova o pedido e avisa os admins. Quem já é premium ou já tem um
 * pedido por decidir não volta a avisar.
 */
export async function requestPremium(): Promise<{ ok: true; data: PremiumRequestState } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: 'common.errors.unauthorized' };
  const userId = session.user.id;
  const user = await db.user.findUnique({ where: { id: userId }, select: { plan: true, name: true, premiumRequest: { select: { status: true } } } });
  if (!user) return { ok: false, error: 'common.errors.unauthorized' };
  if (user.plan === 'PREMIUM') return { ok: true, data: 'premium' };
  if (user.premiumRequest?.status === 'PENDING') return { ok: true, data: 'pending' };
  await db.$transaction([
    db.premiumRequest.upsert({
      where: { userId },
      create: { userId },
      update: { status: 'PENDING', createdAt: new Date(), decidedAt: null },
    }),
    db.user.updateMany({ where: { id: userId, premiumInterestAt: null }, data: { premiumInterestAt: new Date() } }),
  ]);
  await notifyPremium('PREMIUM_REQUEST', { requesterId: userId, requesterName: firstName(user.name ?? '') });
  return { ok: true, data: 'sent' };
}

/** Estado do pedido da pessoa (para o botão no guia de boas-vindas). */
export async function premiumRequestState(): Promise<PremiumRequestState | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { plan: true, premiumRequest: { select: { status: true } } } });
  if (user?.plan === 'PREMIUM') return 'premium';
  return user?.premiumRequest?.status === 'PENDING' ? 'pending' : null;
}
