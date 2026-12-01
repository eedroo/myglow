import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { todayInTz } from '@/lib/dates';
import { PageHeader } from '@/components/shell/PageHeader';
import { RitualEditor } from '@/components/rituals/RitualEditor';
import { listRitualHabits } from '@/lib/rituals/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rituals');
  return { title: t('title') };
}

/** N5: os hábitos dos rituais da manhã e da noite (`?slot=morning|night`). */
export default async function RitualsPage({ searchParams }: { searchParams: { slot?: string } }) {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const slot = searchParams.slot === 'night' ? 'NIGHT' : 'MORNING';
  const [t, user, habits] = await Promise.all([
    getTranslations('rituals'),
    db.user.findUnique({ where: { id: session.user.id }, select: { timezone: true } }),
    listRitualHabits(session.user.id, slot),
  ]);
  if (!user) redirect('/login');
  const back = encodeURIComponent(`/rituals?slot=${slot.toLowerCase()}`);
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {/* `key`: ao mudar de separador, a lista começa do servidor. */}
      <RitualEditor key={slot} slot={slot} initial={habits} playHref={`/ritual/${todayInTz(user.timezone)}/${slot.toLowerCase()}?back=${back}`} />
    </>
  );
}
