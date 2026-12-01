import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeft } from 'lucide-react';
import { listRotinaLists, listRotinaTasks, rotinaPage } from '@/lib/rotina/server';
import { RotinaListDetail } from '@/components/rotina/RotinaListDetail';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('lists.title')} · ${t('name')}`, robots: { index: false } };
}

/** Rotina · uma lista: as tarefas e a sua repetição (criar, editar, pausar, ordenar, apagar). */
export default async function RotinaListPage({ params }: { params: { id: string } }) {
  const { userId, today } = await rotinaPage();
  const [t, lists, tasks] = await Promise.all([getTranslations('rotina'), listRotinaLists(userId), listRotinaTasks(userId, params.id)]);
  const list = lists.find((l) => l.id === params.id);
  if (!list) notFound();
  return (
    <>
      <Link href="/rotina/listas" className="mg-rotina__crumb">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {t('lists.title')}
      </Link>
      <RotinaListDetail list={list} lists={lists} tasks={tasks} today={today} />
    </>
  );
}
