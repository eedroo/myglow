import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ROTINA_TEMPLATES } from '@/lib/rotina/templates';
import { countRotinaTasksByList, listRotinaLists, rotinaPage } from '@/lib/rotina/server';
import { RotinaHeader } from '@/components/rotina/RotinaHeader';
import { RotinaListsBoard } from '@/components/rotina/RotinaListsBoard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('lists.title')} · ${t('name')}`, robots: { index: false } };
}

/** Rotina · listas: as listas da pessoa (com quantas tarefas), nova lista e modelos. */
export default async function RotinaListsPage() {
  const { userId } = await rotinaPage();
  const [t, lists, counts] = await Promise.all([
    getTranslations('rotina'),
    listRotinaLists(userId),
    countRotinaTasksByList(userId),
  ]);
  return (
    <>
      <RotinaHeader title={t('lists.title')} subtitle={t('lists.subtitle')} />
      <RotinaListsBoard
        lists={lists.map((l) => ({ ...l, tasks: counts.get(l.id) ?? 0 }))}
        templates={ROTINA_TEMPLATES.map(({ key, color, icon }) => ({ key, color, icon }))}
      />
    </>
  );
}
