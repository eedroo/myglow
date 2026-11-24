'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { FEATURE_KEYS } from '@/lib/entitlements/features';
import { notifyPremium } from '@/lib/premium/notify';
import { firstName } from '@/lib/friends/rules';

export type AdminResult = { ok: true } | { ok: false; error: string };

const featureKey = z.enum(FEATURE_KEYS as [string, ...string[]]);
const userId = z.string().min(1).max(40);

const planSchema = z.object({
  userId,
  plan: z.enum(['FREE', 'PREMIUM']),
  source: z.enum(['MANUAL', 'GIFT']),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Plano de uma pessoa. `planSince` = agora quando passa a PREMIUM; FREE limpa origem e fim. */
export async function setUserPlan(
  id: string,
  plan: 'FREE' | 'PREMIUM',
  source: 'MANUAL' | 'GIFT',
  expiresAt: string | null,
): Promise<AdminResult> {
  await requireAdmin();
  const p = planSchema.safeParse({ userId: id, plan, source, expiresAt });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const current = await db.user.findUnique({ where: { id: p.data.userId }, select: { plan: true } });
  if (!current) return { ok: false, error: 'Utilizador não encontrado.' };
  await db.user.update({
    where: { id: p.data.userId },
    data:
      p.data.plan === 'PREMIUM'
        ? {
            plan: 'PREMIUM',
            planSource: p.data.source,
            planExpiresAt: p.data.expiresAt ? new Date(`${p.data.expiresAt}T23:59:59Z`) : null,
            ...(current.plan !== 'PREMIUM' && { planSince: new Date() }),
          }
        : { plan: 'FREE', planSource: null, planExpiresAt: null, planSince: null },
  });
  revalidatePath(`/admin/users/${p.data.userId}`);
  revalidatePath('/admin/users');
  return { ok: true };
}

/** Excepção por pessoa: `null` apaga (volta a seguir a regra global). */
export async function setFeatureOverride(id: string, key: string, enabled: boolean | null): Promise<AdminResult> {
  await requireAdmin();
  const p = z.object({ userId, key: featureKey, enabled: z.boolean().nullable() }).safeParse({ userId: id, key, enabled });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  if (p.data.enabled === null) {
    await db.featureOverride.deleteMany({ where: { userId: p.data.userId, key: p.data.key } });
  } else {
    await db.featureOverride.upsert({
      where: { userId_key: { userId: p.data.userId, key: p.data.key } },
      create: { userId: p.data.userId, key: p.data.key, enabled: p.data.enabled },
      update: { enabled: p.data.enabled },
    });
  }
  revalidatePath(`/admin/users/${p.data.userId}`);
  revalidatePath('/admin/features');
  return { ok: true };
}

/** Estado global de uma funcionalidade (efeito imediato, sem novo deploy). */
export async function setFeatureRollout(key: string, rollout: 'HIDDEN' | 'PREMIUM' | 'ALL'): Promise<AdminResult> {
  await requireAdmin();
  const p = z.object({ key: featureKey, rollout: z.enum(['HIDDEN', 'PREMIUM', 'ALL']) }).safeParse({ key, rollout });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  await db.featureFlag.upsert({ where: { key: p.data.key }, create: p.data, update: { rollout: p.data.rollout } });
  revalidatePath('/admin/features');
  return { ok: true };
}

/** Grimório Oculto: recomeça o treino de uma pessoa do zero (apaga sessões, sonhos, alfabeto, paradigma, avaliações e progresso). */
export async function resetOculto(id: string): Promise<AdminResult> {
  await requireAdmin();
  const p = userId.safeParse(id);
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  await db.$transaction([
    db.ocultoSession.deleteMany({ where: { userId: p.data } }),
    db.ocultoDream.deleteMany({ where: { userId: p.data } }),
    db.ocultoGlyph.deleteMany({ where: { userId: p.data } }),
    db.ocultoParadigm.deleteMany({ where: { userId: p.data } }),
    db.ocultoReview.deleteMany({ where: { userId: p.data } }),
    db.ocultoProgress.deleteMany({ where: { userId: p.data } }),
  ]);
  revalidatePath(`/admin/users/${p.data}`);
  revalidatePath('/oculto', 'layout');
  return { ok: true };
}

/**
 * Pedido de premium: aceitar dá o premium (manual, sem data de fim) e avisa a pessoa; recusar só fecha o pedido
 * (a pessoa pode voltar a pedir).
 */
export async function decidePremiumRequest(id: string, approve: boolean): Promise<AdminResult> {
  await requireAdmin();
  const p = userId.safeParse(id);
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const req = await db.premiumRequest.findUnique({ where: { userId: p.data }, select: { status: true, user: { select: { plan: true, name: true } } } });
  if (!req || req.status !== 'PENDING') return { ok: false, error: 'Este pedido já foi decidido.' };
  const now = new Date();
  if (approve) {
    await db.$transaction([
      db.premiumRequest.update({ where: { userId: p.data }, data: { status: 'APPROVED', decidedAt: now } }),
      db.user.update({
        where: { id: p.data },
        data: { plan: 'PREMIUM', planSource: 'MANUAL', planExpiresAt: null, ...(req.user.plan !== 'PREMIUM' && { planSince: now }) },
      }),
    ]);
    await notifyPremium('PREMIUM_GRANTED', { requesterId: p.data, requesterName: firstName(req.user.name ?? '') });
  } else {
    await db.premiumRequest.update({ where: { userId: p.data }, data: { status: 'DECLINED', decidedAt: now } });
  }
  revalidatePath('/admin/premium');
  revalidatePath(`/admin/users/${p.data}`);
  revalidatePath('/admin/users');
  return { ok: true };
}
