import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeft } from 'lucide-react';
import { listRotinaTasks, loadRotina, rotinaPage } from '@/lib/rotina/server';
import { consistency, statsFrom } from '@/lib/rotina/stats';
import { RotinaListDetail } from '@/components/rotina/RotinaListDetail';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('lists.title')} · ${t('name')}`, robots: { index: false } };
}

/** Rotina · uma lista: as tarefas e a sua repetição (criar, editar, pausar, ordenar, apagar). */
export default async function RotinaListPage({ params }: { params: { id: string } }) {
  const { userId, today } = await rotinaPage();
  const [t, ctx, tasks] = await Promise.all([getTranslations('rotina'), loadRotina(userId, statsFrom(today), today), listRotinaTasks(userId, params.id)]);
  const list = ctx.lists.find((l) => l.id === params.id);
  if (!list) notFound();
  const stats = consistency(ctx, today);
  return (
    <>
      <Link href="/rotina/listas" className="mg-rotina__crumb">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {t('lists.title')}
      </Link>
      <RotinaListDetail
        list={list}
        lists={ctx.lists}
        tasks={tasks}
        today={today}
        stats={{ list: stats.byList.get(list.id) ?? { done: 0, total: 0 }, byTask: Object.fromEntries(stats.byTask) }}
      />
    </>
  );
}
