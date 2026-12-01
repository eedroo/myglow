'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';
import {
  ROTINA_DAY_PARTS,
  ROTINA_FREQUENCIES,
  ROTINA_MAX_INTERVAL,
  ROTINA_MAX_STEPS,
  type RotinaDayPart,
  type RotinaFrequency,
  type RotinaListDef,
} from '@/lib/rotina/types';
import { useRotinaLabels } from './useRotinaLabels';

export interface RotinaTaskFormValue {
  listId: string;
  title: string;
  notes: string;
  frequency: RotinaFrequency;
  interval: number;
  weekdays: number[];
  monthDay: number | null;
  dayPart: RotinaDayPart;
  minutes: number | null;
  startDate: string;
  paused: boolean;
  /** Passos na ordem (`id` null nos novos). `key` só serve à lista no ecrã. */
  steps: { key: string; id: string | null; title: string }[];
}

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/**
 * Tarefa: título, notas, repetição (diária / semanal com dias ou qualquer dia / mensal com dia ou qualquer dia),
 * a cada N, parte do dia, duração, início (quando a repetição salta períodos), lista e pausa.
 */
export function RotinaTaskForm({
  id,
  initial,
  lists,
  editing,
  onSubmit,
}: {
  id: string;
  initial: RotinaTaskFormValue;
  lists: RotinaListDef[];
  editing: boolean;
  onSubmit: (v: RotinaTaskFormValue) => void;
}) {
  const t = useTranslations('rotina.taskForm');
  const tr = useTranslations('rotina');
  const { recurrence } = useRotinaLabels();
  const [v, setV] = useState(initial);
  const set = (patch: Partial<RotinaTaskFormValue>) => setV((cur) => ({ ...cur, ...patch }));

  const setStep = (key: string, title: string) => set({ steps: v.steps.map((st) => (st.key === key ? { ...st, title } : st)) });
  const addStep = () => set({ steps: [...v.steps, { key: `new-${Date.now()}`, id: null, title: '' }] });
  const removeStep = (key: string) => set({ steps: v.steps.filter((st) => st.key !== key) });

  const toggleDay = (d: number) => set({ weekdays: v.weekdays.includes(d) ? v.weekdays.filter((x) => x !== d) : [...v.weekdays, d] });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (v.title.trim()) onSubmit({ ...v, title: v.title.trim(), steps: v.steps.filter((st) => st.title.trim()).map((st) => ({ ...st, title: st.title.trim() })) });
  };

  return (
    <form id={id} className="mg-rotina-form" onSubmit={submit}>
      <div className="mg-rotina-form__card">
        <input
          className="mg-rotina-form__input mg-rotina-form__input--title"
          value={v.title}
          maxLength={80}
          required
          autoFocus={!editing}
          placeholder={t('title')}
          aria-label={t('title')}
          onChange={(e) => set({ title: e.target.value })}
        />
        <textarea
          className="mg-rotina-form__input mg-rotina-form__input--notes"
          value={v.notes}
          maxLength={500}
          rows={2}
          placeholder={t('notes')}
          aria-label={t('notes')}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </div>

      <div className="mg-rotina-form__card">
        <div className="mg-rotina-form__field">
          <span className="mg-rotina-form__label">
            {t('steps')}
            <span className="mg-rotina-form__help">{t('stepsHint')}</span>
          </span>
          {v.steps.length > 0 && (
            <ol className="mg-rotina-form__steps">
              {v.steps.map((st, i) => (
                <li key={st.key} className="mg-rotina-form__step">
                  <input
                    className="mg-rotina-form__input"
                    value={st.title}
                    maxLength={80}
                    autoFocus={st.id === null && i === v.steps.length - 1 && st.title === ''}
                    placeholder={t('stepPlaceholder', { n: i + 1 })}
                    aria-label={t('stepPlaceholder', { n: i + 1 })}
                    onChange={(e) => setStep(st.key, e.target.value)}
                  />
                  <button type="button" className="mg-rotina-form__step-remove" aria-label={t('removeStep', { n: i + 1 })} onClick={() => removeStep(st.key)}>
                    <X size={16} strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          )}
          {v.steps.length < ROTINA_MAX_STEPS && (
            <button type="button" className="mg-rotina-add" onClick={addStep}>
              <Plus size={18} strokeWidth={2.25} aria-hidden="true" />
              {t('addStep')}
            </button>
          )}
        </div>
      </div>

      <div className="mg-rotina-form__card">
        <div className="mg-rotina-form__field">
          <span className="mg-rotina-form__label" id={`${id}-freq`}>
            {t('repeat')}
          </span>
          <div className="mg-rotina-seg" role="radiogroup" aria-labelledby={`${id}-freq`}>
            {ROTINA_FREQUENCIES.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={v.frequency === f}
                className={v.frequency === f ? 'mg-rotina-seg__opt mg-rotina-seg__opt--on' : 'mg-rotina-seg__opt'}
                onClick={() => set({ frequency: f })}
              >
                {t(`frequency.${f}`)}
              </button>
            ))}
          </div>
        </div>

        <label className="mg-rotina-form__line">
          <span className="mg-rotina-form__label">{t('every')}</span>
          <select className="mg-rotina-form__select" value={v.interval} onChange={(e) => set({ interval: Number(e.target.value) })}>
            {Array.from({ length: ROTINA_MAX_INTERVAL }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {t(`unit.${v.frequency}`, { n })}
              </option>
            ))}
          </select>
        </label>

        {v.frequency === 'WEEKLY' && (
          <div className="mg-rotina-form__field">
            <span className="mg-rotina-form__label" id={`${id}-days`}>
              {t('weekdays')}
            </span>
            <div className="mg-rotina-form__days" role="group" aria-labelledby={`${id}-days`}>
              {WEEK.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={v.weekdays.includes(d)}
                  aria-label={tr(`weekdays.long.${d}`)}
                  className={v.weekdays.includes(d) ? 'mg-rotina-form__day mg-rotina-form__day--on' : 'mg-rotina-form__day'}
                  onClick={() => toggleDay(d)}
                >
                  {tr(`weekdays.letter.${d}`)}
                </button>
              ))}
            </div>
            <p className="mg-rotina-form__help">{v.weekdays.length === 0 ? t('weekdaysAny') : t('weekdaysFixed')}</p>
          </div>
        )}

        {v.frequency === 'MONTHLY' && (
          <label className="mg-rotina-form__line">
            <span className="mg-rotina-form__label">{t('monthDay')}</span>
            <select
              className="mg-rotina-form__select"
              value={v.monthDay ?? ''}
              onChange={(e) => set({ monthDay: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">{t('monthDayAny')}</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {t('monthDayN', { n })}
                </option>
              ))}
            </select>
          </label>
        )}

        {v.interval > 1 && (
          <label className="mg-rotina-form__line">
            <span className="mg-rotina-form__label">{t('startDate')}</span>
            <input type="date" className="mg-rotina-form__select" value={v.startDate} required onChange={(e) => set({ startDate: e.target.value })} />
          </label>
        )}

        <p className="mg-rotina-form__summary">{recurrence(v)}</p>
      </div>

      <div className="mg-rotina-form__card">
        <div className="mg-rotina-form__field">
          <span className="mg-rotina-form__label" id={`${id}-part`}>
            {t('dayPart')}
          </span>
          <div className="mg-rotina-seg" role="radiogroup" aria-labelledby={`${id}-part`}>
            {ROTINA_DAY_PARTS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={v.dayPart === p}
                className={v.dayPart === p ? 'mg-rotina-seg__opt mg-rotina-seg__opt--on' : 'mg-rotina-seg__opt'}
                onClick={() => set({ dayPart: p })}
              >
                {tr(`parts.${p}`)}
              </button>
            ))}
          </div>
        </div>
        <label className="mg-rotina-form__line">
          <span className="mg-rotina-form__label">{t('minutes')}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            className="mg-rotina-form__select mg-rotina-form__select--short"
            value={v.minutes ?? ''}
            onChange={(e) => set({ minutes: e.target.value === '' ? null : Math.max(1, Math.min(600, Math.round(Number(e.target.value)))) })}
          />
        </label>
        <label className="mg-rotina-form__line">
          <span className="mg-rotina-form__label">{t('list')}</span>
          <select className="mg-rotina-form__select" value={v.listId} onChange={(e) => set({ listId: e.target.value })}>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        {editing && (
          <label className="mg-rotina-form__line">
            <span className="mg-rotina-form__label">
              {t('paused')}
              <span className="mg-rotina-form__help">{t('pausedHint')}</span>
            </span>
            <input type="checkbox" role="switch" className="mg-rotina-switch" checked={v.paused} onChange={(e) => set({ paused: e.target.checked })} />
          </label>
        )}
      </div>
    </form>
  );
}
