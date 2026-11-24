import Link from 'next/link';
import { db } from '@/lib/db';
import { GlassCard } from '@/components/ui/GlassCard';
import { AdminTable } from '@/components/admin/AdminTable';
import { PremiumRequestActions } from '@/components/admin/PremiumRequestActions';

const date = (d: Date | null) => (d ? d.toISOString().slice(0, 16).replace('T', ' ') : '–');
const STATUS = { PENDING: 'À espera', APPROVED: 'Aceite', DECLINED: 'Recusado' } as const;

/** Pedidos de premium: os por decidir (aceitar ou recusar) e os últimos decididos. */
export default async function AdminPremiumPage() {
  const [pending, decided] = await Promise.all([
    db.premiumRequest.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: { userId: true, createdAt: true, user: { select: { name: true, email: true } } },
    }),
    db.premiumRequest.findMany({
      where: { status: { not: 'PENDING' } },
      orderBy: { decidedAt: 'desc' },
      take: 50,
      select: { userId: true, status: true, createdAt: true, decidedAt: true, user: { select: { name: true, email: true } } },
    }),
  ]);
  const person = (r: { userId: string; user: { name: string | null; email: string } }) => (
    <Link href={`/admin/users/${r.userId}`}>{r.user.name || r.user.email}</Link>
  );
  return (
    <>
      <h1 className="mg-admin__title">Pedidos de premium</h1>
      <GlassCard title={`Por decidir (${pending.length})`}>
        {pending.length === 0 ? (
          <p className="mg-admin__note">Nenhum pedido à espera.</p>
        ) : (
          <AdminTable
            caption="Pedidos de premium por decidir"
            columns={[
              { key: 'who', label: 'Pessoa' },
              { key: 'email', label: 'Email' },
              { key: 'at', label: 'Pedido em (UTC)' },
              { key: 'actions', label: '' },
            ]}
            rows={pending.map((r) => ({ who: person(r), email: r.user.email, at: date(r.createdAt), actions: <PremiumRequestActions userId={r.userId} /> }))}
          />
        )}
      </GlassCard>
      {decided.length > 0 && (
        <GlassCard title="Decididos">
          <AdminTable
            caption="Pedidos de premium decididos"
            columns={[
              { key: 'who', label: 'Pessoa' },
              { key: 'status', label: 'Resultado' },
              { key: 'at', label: 'Decidido em (UTC)' },
            ]}
            rows={decided.map((r) => ({ who: person(r), status: STATUS[r.status], at: date(r.decidedAt) }))}
          />
        </GlassCard>
      )}
    </>
  );
}
