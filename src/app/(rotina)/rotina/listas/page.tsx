import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ROTINA_TEMPLATES } from '@/lib/rotina/templates';
import { countRotinaTasksByList, loadRotina, rotinaPage } from '@/lib/rotina/server';
import { consistency, rate, statsFrom } from '@/lib/rotina/stats';
import { RotinaHeader } from '@/components/rotina/RotinaHeader';
import { RotinaListsBoard } from '@/components/rotina/RotinaListsBoard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('lists.title')} · ${t('name')}`, robots: { index: false } };
}

/** Rotina · listas: as listas da pessoa (com quantas tarefas), nova lista e modelos. */
export default async function RotinaListsPage() {
  const { userId, today } = await rotinaPage();
  const [t, ctx, counts] = await Promise.all([
    getTranslations('rotina'),
    loadRotina(userId, statsFrom(today), today),
    countRotinaTasksByList(userId),
  ]);
  const stats = consistency(ctx, today);
  return (
    <>
      <RotinaHeader title={t('lists.title')} subtitle={t('lists.subtitle')} />
      <RotinaListsBoard
        lists={ctx.lists.map((l) => ({ ...l, tasks: counts.get(l.id) ?? 0, rate: rate(stats.byList.get(l.id)) }))}
        templates={ROTINA_TEMPLATES.map(({ key, color, icon }) => ({ key, color, icon }))}
      />
    </>
  );
}
