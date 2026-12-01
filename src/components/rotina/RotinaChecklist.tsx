'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CalendarClock, ChevronDown } from 'lucide-react';
import { setRotinaCheck, setRotinaStepCheck } from '@/actions/rotina';
import type { DateISO } from '@/lib/dates';
import type { RotinaItem } from '@/lib/rotina/types';
import { RotinaPlanSheet, planDays } from './RotinaPlanSheet';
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
  /** Dia a que a secção pertence (as agendadas para ele não repetem "para <dia>"). */
  date?: DateISO;
}

const rowKey = (i: RotinaItem) => `${i.taskId}|${i.occurrence}`;
const stepKey = (stepId: string, occurrence: DateISO) => `${stepId}|${occurrence}`;

/**
 * Listas com check redondo na cor da lista, agrupadas em secções (como o app Lembretes).
 * Os checks (da tarefa e dos passos) são optimistas: mudam logo e voltam atrás se a gravação falhar.
 * Tarefas com passos abrem-nos por baixo; as flexíveis têm "Agendar" para um dia do seu período.
 */
export function RotinaChecklist({ sections, today, compact = false }: { sections: RotinaChecklistSection[]; today: DateISO; compact?: boolean }) {
  const t = useTranslations('rotina');
  const terr = useTranslations();
  const { meta, dayLabel } = useRotinaLabels();
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [stepOverrides, setStepOverrides] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [planning, setPlanning] = useState<RotinaItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const isDone = (i: RotinaItem) => overrides[rowKey(i)] ?? i.done;
  const isStepDone = (stepId: string, i: RotinaItem) => stepOverrides[stepKey(stepId, i.occurrence)] ?? i.steps.find((st) => st.id === stepId)?.done ?? false;

  const toggleStep = (item: RotinaItem, stepId: string) => {
    const key = stepKey(stepId, item.occurrence);
    const next = !isStepDone(stepId, item);
    const all = item.steps.every((st) => (st.id === stepId ? next : isStepDone(st.id, item)));
    const taskKey = rowKey(item);
    const before = isDone(item);
    setError(null);
    setStepOverrides((o) => ({ ...o, [key]: next }));
    // Todos feitos → a tarefa fica feita; desmarcar um passo → a tarefa deixa de estar feita (como no servidor).
    if (all || !next) setOverrides((o) => ({ ...o, [taskKey]: all }));
    startTransition(async () => {
      const res = await setRotinaStepCheck({ stepId, occurrence: item.occurrence, done: next });
      if (!res.ok) {
        setStepOverrides((o) => ({ ...o, [key]: !next }));
        setOverrides((o) => ({ ...o, [taskKey]: before }));
        setError(res.error);
      }
    });
  };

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
                  const k = rowKey(item);
                  const stepsDone = item.steps.filter((st) => isStepDone(st.id, item)).length;
                  const canPlan = item.flexible && !d && planDays(item, today).length > 0;
                  return (
                    <li key={k} className={d ? 'mg-rotina-row mg-rotina-row--done' : 'mg-rotina-row'}>
                      <div className="mg-rotina-row__line">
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
                          {item.planned && item.planned !== s.date && <> · {t('plan.on', { day: dayLabel(item.planned) })}</>}
                        </span>
                        {!compact && item.notes && <span className="mg-rotina-row__notes">{item.notes}</span>}
                      </div>
                      {item.steps.length > 0 && (
                        <button
                          type="button"
                          className={open[k] ? 'mg-rotina-row__tool mg-rotina-row__tool--open' : 'mg-rotina-row__tool'}
                          aria-expanded={!!open[k]}
                          aria-label={t('steps.toggle', { title: item.title })}
                          onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}
                        >
                          <span className="mg-rotina-row__steps-count">
                            {stepsDone}/{item.steps.length}
                          </span>
                          <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
                        </button>
                      )}
                      {canPlan && (
                        <button type="button" className="mg-rotina-row__tool" aria-label={t('plan.button', { title: item.title })} onClick={() => setPlanning(item)}>
                          <CalendarClock size={18} strokeWidth={2} aria-hidden="true" />
                        </button>
                      )}
                      </div>
                      {item.steps.length > 0 && open[k] && (
                        <ul className="mg-rotina-row__steps">
                          {item.steps.map((st) => {
                            const sd = isStepDone(st.id, item);
                            return (
                              <li key={st.id} className={sd ? 'mg-rotina-step mg-rotina-step--done' : 'mg-rotina-step'}>
                                <button
                                  type="button"
                                  className={`mg-rotina-step__check mg-rotina-color--${item.color}`}
                                  aria-pressed={sd}
                                  aria-label={sd ? t('check.undo', { title: st.title }) : t('check.do', { title: st.title })}
                                  onClick={() => toggleStep(item, st.id)}
                                >
                                  <span className="mg-rotina-step__circle" aria-hidden="true" />
                                </button>
                                <span className="mg-rotina-step__title">{st.title}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <RotinaPlanSheet item={planning} today={today} onClose={() => setPlanning(null)} onError={setError} />
    </div>
  );
}
