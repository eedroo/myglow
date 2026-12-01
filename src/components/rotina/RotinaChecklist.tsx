'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { setRotinaCheck } from '@/actions/rotina';
import type { RotinaItem } from '@/lib/rotina/types';
import { useRotinaLabels } from './useRotinaLabels';

export interface RotinaChecklistRow extends RotinaItem {
  /** Texto extra já formatado no servidor (ex.: "sáb, 5 dez" no que ficou para trás). */
  when?: string;
}

export interface RotinaChecklistSection {
  key: string;
  title: string;
  hint?: string;
  /** Cor do título da secção (manhã, tarde, noite…): classe `mg-rotina-tone--<tone>`. */
  tone?: 'morning' | 'afternoon' | 'evening' | 'anytime' | 'week' | 'month' | 'overdue' | 'day' | 'today';
  items: RotinaChecklistRow[];
  /** Mostrar "feitas/total" no cabeçalho. */
  showCount?: boolean;
  /** Ligação no título (ex.: dia da semana → dia). */
  href?: string;
}

const rowKey = (i: RotinaItem) => `${i.taskId}|${i.occurrence}`;

/**
 * Listas com check redondo na cor da lista, agrupadas em secções (como o app Lembretes).
 * O check é optimista: muda logo e volta atrás se a gravação falhar.
 */
export function RotinaChecklist({ sections, compact = false }: { sections: RotinaChecklistSection[]; compact?: boolean }) {
  const t = useTranslations('rotina');
  const terr = useTranslations();
  const { meta } = useRotinaLabels();
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const isDone = (i: RotinaItem) => overrides[rowKey(i)] ?? i.done;

  const toggle = (item: RotinaItem) => {
    const key = rowKey(item);
    const next = !isDone(item);
    setError(null);
    setOverrides((o) => ({ ...o, [key]: next }));
    if (next && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(8);
    startTransition(async () => {
      const res = await setRotinaCheck({ taskId: item.taskId, occurrence: item.occurrence, done: next });
      if (!res.ok) {
        setOverrides((o) => ({ ...o, [key]: !next }));
        setError(res.error);
      } else {
        // O servidor já devolve o estado novo: a sobreposição deixa de ser precisa.
        setOverrides((o) => {
          const { [key]: _, ...rest } = o;
          return rest;
        });
      }
    });
  };

  return (
    <div className={compact ? 'mg-rotina-checklist mg-rotina-checklist--compact' : 'mg-rotina-checklist'}>
      {error && (
        <p className="mg-rotina-checklist__error" role="alert">
          {terr(error)}
        </p>
      )}
      {sections.map((s) => {
        const done = s.items.filter(isDone).length;
        return (
          <section key={s.key} className="mg-rotina-checklist__section" aria-labelledby={`rotina-sec-${s.key}`}>
            <header className={`mg-rotina-checklist__head mg-rotina-tone--${s.tone ?? 'anytime'}`}>
              <h2 id={`rotina-sec-${s.key}`} className="mg-rotina-checklist__title">
                {s.href ? <Link href={s.href}>{s.title}</Link> : s.title}
              </h2>
              {s.showCount && s.items.length > 0 && (
                <span className="mg-rotina-checklist__count">{t('progress', { done, total: s.items.length })}</span>
              )}
            </header>
            {s.hint && <p className="mg-rotina-checklist__hint">{s.hint}</p>}
            {s.items.length === 0 ? (
              <p className="mg-rotina-checklist__empty">{t('emptySection')}</p>
            ) : (
              <ul className="mg-rotina-checklist__list">
                {s.items.map((item) => {
                  const d = isDone(item);
                  return (
                    <li key={rowKey(item)} className={d ? 'mg-rotina-row mg-rotina-row--done' : 'mg-rotina-row'}>
                      <button
                        type="button"
                        className={`mg-rotina-row__check mg-rotina-color--${item.color}`}
                        aria-pressed={d}
                        aria-label={d ? t('check.undo', { title: item.title }) : t('check.do', { title: item.title })}
                        onClick={() => toggle(item)}
                      >
                        <span className="mg-rotina-row__circle" aria-hidden="true" />
                      </button>
                      <div className="mg-rotina-row__body">
                        <span className="mg-rotina-row__title">{item.title}</span>
                        <span className="mg-rotina-row__meta">
                          <span className={`mg-rotina-row__list mg-rotina-color--${item.color}`}>{item.listName}</span>
                          {!compact && <> · {meta(item)}</>}
                          {item.when && <> · {item.when}</>}
                        </span>
                        {!compact && item.notes && <span className="mg-rotina-row__notes">{item.notes}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
