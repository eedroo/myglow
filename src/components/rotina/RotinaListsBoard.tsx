'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronRight, Plus } from 'lucide-react';
import { createRotinaFromTemplate, createRotinaList } from '@/actions/rotina';
import type { RotinaListDef } from '@/lib/rotina/types';
import type { RotinaTemplate } from '@/lib/rotina/templates';
import { RotinaIcon } from './RotinaIcon';
import { RotinaListForm, type RotinaListFormValue } from './RotinaListForm';
import { RotinaSheet } from './RotinaSheet';

interface RotinaListsBoardProps {
  /** `rate`: constância nas últimas 4 semanas (%), `null` sem histórico. */
  lists: (RotinaListDef & { tasks: number; rate: number | null })[];
  templates: Pick<RotinaTemplate, 'key' | 'color' | 'icon'>[];
}

/** "Minhas listas": as listas da pessoa, nova lista e os modelos para começar com um toque. */
export function RotinaListsBoard({ lists, templates }: RotinaListsBoardProps) {
  const t = useTranslations('rotina');
  const terr = useTranslations();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const names = new Set(lists.map((l) => l.name.toLowerCase()));

  const create = (v: RotinaListFormValue) =>
    startTransition(async () => {
      const res = await createRotinaList(v);
      if (!res.ok) return setError(res.error);
      setCreating(false);
      router.push(`/rotina/listas/${res.id}`);
    });

  const fromTemplate = (key: string) =>
    startTransition(async () => {
      setError(null);
      const res = await createRotinaFromTemplate(key);
      if (!res.ok) setError(res.error);
    });

  return (
    <div className="mg-rotina-board">
      {error && (
        <p className="mg-rotina-checklist__error" role="alert">
          {terr(error)}
        </p>
      )}
      <section aria-labelledby="rotina-my-lists">
        <h2 id="rotina-my-lists" className="mg-rotina-board__heading">
          {t('lists.mine')}
        </h2>
        {lists.length === 0 ? (
          <p className="mg-rotina-board__empty">{t('lists.empty')}</p>
        ) : (
          <ul className="mg-rotina-group">
            {lists.map((l) => (
              <li key={l.id}>
                <Link href={`/rotina/listas/${l.id}`} className="mg-rotina-group__row">
                  <RotinaIcon icon={l.icon} color={l.color} />
                  <span className="mg-rotina-group__label">
                    {l.name}
                    {l.rate !== null && <span className="mg-rotina-group__sub">{t('stats.listRate', { pct: l.rate })}</span>}
                  </span>
                  <span className="mg-rotina-group__value">{l.tasks}</span>
                  <ChevronRight size={18} strokeWidth={2} className="mg-rotina-group__chevron" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="mg-rotina-add" onClick={() => setCreating(true)}>
          <Plus size={20} strokeWidth={2.25} aria-hidden="true" />
          {t('lists.new')}
        </button>
      </section>

      <section aria-labelledby="rotina-templates">
        <h2 id="rotina-templates" className="mg-rotina-board__heading">
          {t('lists.templates')}
        </h2>
        <p className="mg-rotina-board__hint">{t('lists.templatesHint')}</p>
        <ul className="mg-rotina-group">
          {templates.map((tpl) => {
            const name = t(`templates.${tpl.key}.name`);
            const added = names.has(name.toLowerCase());
            return (
              <li key={tpl.key} className="mg-rotina-group__row">
                <RotinaIcon icon={tpl.icon} color={tpl.color} />
                <span className="mg-rotina-group__label">
                  {name}
                  <span className="mg-rotina-group__sub">{t(`templates.${tpl.key}.hint`)}</span>
                </span>
                <button type="button" className="mg-rotina-pill" disabled={pending || added} onClick={() => fromTemplate(tpl.key)}>
                  {added ? t('lists.added') : t('lists.add')}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <RotinaSheet
        open={creating}
        onClose={() => setCreating(false)}
        title={t('lists.new')}
        cancelLabel={t('cancel')}
        action={{ label: t('create'), form: 'rotina-new-list', disabled: pending }}
      >
        <RotinaListForm id="rotina-new-list" initial={{ name: '', color: 'blue', icon: 'list' }} onSubmit={create} />
      </RotinaSheet>
    </div>
  );
}
