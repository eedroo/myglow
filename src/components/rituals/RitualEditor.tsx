'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Pencil, Plus, Timer, Trash2 } from 'lucide-react';
import type { RitualSlot } from '@prisma/client';
import { createRitualHabit, deleteRitualHabit, reorderRitualHabits, updateRitualHabit } from '@/actions/rituals';
import { formatClock, moveId } from '@/lib/rituals/player';
import { RITUAL_MAX_HABITS, RITUAL_SUGGESTIONS, RITUAL_TIMER_MINUTES } from '@/lib/rituals/suggestions';
import type { RitualHabitView } from '@/lib/rituals/server';

interface RitualEditorProps {
  slot: RitualSlot;
  initial: RitualHabitView[];
  /** Fazer o ritual agora (hoje), se o dia o permite. */
  playHref: string | null;
}

const slotParam = (s: RitualSlot) => s.toLowerCase();

/** Selecção do timer em minutos (0 = sem timer). Um valor fora da lista (ex.: 90 s) aparece como está. */
function TimerSelect({ id, value, onChange }: { id: string; value: number | null; onChange: (sec: number | null) => void }) {
  const t = useTranslations('rituals');
  const minutes = value === null ? 0 : value / 60;
  const options: number[] = [...RITUAL_TIMER_MINUTES];
  if (!options.includes(minutes)) options.push(minutes);
  return (
    <select id={id} className="mg-input" value={minutes} onChange={(e) => onChange(Number(e.target.value) === 0 ? null : Math.round(Number(e.target.value) * 60))}>
      {options.map((m) => (
        <option key={m} value={m}>
          {m === 0 ? t('timer.none') : Number.isInteger(m) ? t('timer.minutes', { n: m }) : formatClock(m * 60)}
        </option>
      ))}
    </select>
  );
}

/** Os hábitos de um ritual: ordem, timer, editar, apagar, novo e sugestões. */
export function RitualEditor({ slot, initial, playHref }: RitualEditorProps) {
  const t = useTranslations('rituals');
  const tRoot = useTranslations();
  const [habits, setHabits] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ name: string; durationSec: number | null }>({ name: '', durationSec: null });
  const [confirm, setConfirm] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newTimer, setNewTimer] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: true; habits: RitualHabitView[] } | { ok: false; error: string }>, rollback?: RitualHabitView[]) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setHabits(res.habits);
        setError(null);
      } else {
        if (rollback) setHabits(rollback);
        setError(res.error);
      }
    });

  const move = (id: string, dir: -1 | 1) => {
    const ids = moveId(habits.map((h) => h.id), id, dir);
    const before = habits;
    const byId = new Map(habits.map((h) => [h.id, h]));
    setHabits(ids.map((x) => byId.get(x)!)); // já na nova ordem, sem esperar pelo servidor
    run(() => reorderRitualHabits(slot, ids), before);
  };

  const names = new Set(habits.map((h) => h.name.trim().toLowerCase()));
  const hasBanish = habits.some((h) => h.kind === 'BANISH');
  const suggestions = RITUAL_SUGGESTIONS[slot].filter((s) => {
    if (s.kind === 'BANISH') return !hasBanish;
    return !names.has(t(`suggestions.items.${slot}.${s.key}`).toLowerCase());
  });
  const full = habits.length >= RITUAL_MAX_HABITS;
  const total = habits.reduce((sum, h) => sum + (h.durationSec ?? 0), 0);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    run(() => createRitualHabit({ slot, name, durationSec: newTimer, kind: 'CUSTOM' }));
    setNewName('');
    setNewTimer(null);
  };

  return (
    <div className="mg-ritual-editor">
      <nav className="mg-ritual-editor__tabs" aria-label={t('title')}>
        {(['MORNING', 'NIGHT'] as const).map((s) => (
          <Link
            key={s}
            href={`/rituals?slot=${slotParam(s)}`}
            className={s === slot ? 'mg-ritual-editor__tab mg-ritual-editor__tab--on' : 'mg-ritual-editor__tab'}
            aria-current={s === slot ? 'page' : undefined}
          >
            {t(`slots.${s}`)}
          </Link>
        ))}
      </nav>

      {habits.length === 0 ? (
        <p className="mg-ritual-editor__empty">{t('empty')}</p>
      ) : (
        <ol className="mg-ritual-editor__list">
          {habits.map((h, i) => (
            <li key={h.id} className="mg-ritual-editor__item">
              {editing === h.id ? (
                <form
                  className="mg-ritual-editor__form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.name.trim()) return;
                    run(() => updateRitualHabit({ id: h.id, name: draft.name.trim(), durationSec: draft.durationSec }));
                    setEditing(null);
                  }}
                >
                  <label className="mg-visually-hidden" htmlFor={`rn-${h.id}`}>{t('add.name')}</label>
                  <input id={`rn-${h.id}`} className="mg-input" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
                  <div className="mg-ritual-editor__row">
                    <label className="mg-visually-hidden" htmlFor={`rt-${h.id}`}>{t('add.timer')}</label>
                    <TimerSelect id={`rt-${h.id}`} value={draft.durationSec} onChange={(v) => setDraft({ ...draft, durationSec: v })} />
                    <button type="submit" className="mg-btn mg-btn--primary" disabled={pending}>{t('save')}</button>
                    <button type="button" className="mg-btn mg-btn--subtle" onClick={() => setEditing(null)}>{t('cancel')}</button>
                  </div>
                </form>
              ) : (
                <>
                  <span className="mg-ritual-editor__name">
                    {h.name}
                    <span className="mg-ritual-editor__meta">
                      {h.durationSec !== null && (
                        <>
                          <Timer size={14} aria-hidden="true" /> {formatClock(h.durationSec)}
                        </>
                      )}
                      {h.kind === 'BANISH' && <span className="mg-ritual-editor__tag">{t('banishTag')}</span>}
                    </span>
                  </span>
                  <span className="mg-ritual-editor__actions">
                    <button type="button" className="mg-ritual-editor__icon-btn" onClick={() => move(h.id, -1)} disabled={i === 0 || pending} aria-label={t('moveUp', { name: h.name })}>
                      <ChevronUp size={18} aria-hidden="true" />
                    </button>
                    <button type="button" className="mg-ritual-editor__icon-btn" onClick={() => move(h.id, 1)} disabled={i === habits.length - 1 || pending} aria-label={t('moveDown', { name: h.name })}>
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="mg-ritual-editor__icon-btn"
                      onClick={() => {
                        setEditing(h.id);
                        setDraft({ name: h.name, durationSec: h.durationSec });
                      }}
                      aria-label={`${t('edit')}: ${h.name}`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    {confirm === h.id ? (
                      <button type="button" className="mg-btn mg-btn--danger mg-ritual-editor__confirm" onClick={() => { setConfirm(null); run(() => deleteRitualHabit(h.id)); }}>
                        {t('confirmDelete')}
                      </button>
                    ) : (
                      <button type="button" className="mg-ritual-editor__icon-btn" onClick={() => setConfirm(h.id)} aria-label={`${t('delete')}: ${h.name}`}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {total > 0 && <p className="mg-ritual-editor__total">{t('total', { time: formatClock(total) })}</p>}
      {error && <p className="mg-ritual-editor__error" role="alert">{tRoot(error)}</p>}

      {!full && (
        <form className="mg-ritual-editor__form" onSubmit={add}>
          <label className="mg-field__label" htmlFor="ritual-new-name">{t('add.title')}</label>
          <input id="ritual-new-name" className="mg-input" value={newName} maxLength={60} placeholder={t('add.namePlaceholder')} onChange={(e) => setNewName(e.target.value)} />
          <div className="mg-ritual-editor__row">
            <label className="mg-visually-hidden" htmlFor="ritual-new-timer">{t('add.timer')}</label>
            <TimerSelect id="ritual-new-timer" value={newTimer} onChange={setNewTimer} />
            <button type="submit" className="mg-btn mg-btn--primary" disabled={pending || !newName.trim()}>
              <Plus size={16} aria-hidden="true" /> {t('add.submit')}
            </button>
          </div>
        </form>
      )}

      {!full && suggestions.length > 0 && (
        <section className="mg-ritual-editor__suggestions" aria-labelledby="ritual-suggestions">
          <h2 id="ritual-suggestions" className="mg-ritual-editor__name">{t('suggestions.title')}</h2>
          <p className="mg-ritual-editor__meta">{t('suggestions.hint')}</p>
          <div className="mg-ritual-editor__chips">
            {suggestions.map((s) => (
              <button
                key={s.key}
                type="button"
                className="mg-ritual-editor__chip"
                disabled={pending}
                onClick={() => run(() => createRitualHabit({ slot, name: t(`suggestions.items.${slot}.${s.key}`), durationSec: s.durationSec, kind: s.kind }))}
              >
                <Plus size={14} aria-hidden="true" />
                {t(`suggestions.items.${slot}.${s.key}`)}
                {s.durationSec !== null && <span className="mg-ritual-editor__meta">{t('timer.minutes', { n: s.durationSec / 60 })}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {playHref && habits.length > 0 && (
        <Link href={playHref} className="mg-btn mg-btn--primary mg-ritual-editor__play">
          {t('start')}
        </Link>
      )}
    </div>
  );
}
