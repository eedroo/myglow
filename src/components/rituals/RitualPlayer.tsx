'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Check, Pause, Play, Plus } from 'lucide-react';
import type { RitualSlot } from '@prisma/client';
import { setRitualHabitDone } from '@/actions/rituals';
import { patchDailyEntry } from '@/actions/daily';
import { SlidePlayer, type Slide } from '@/components/slides/SlidePlayer';
import { firstPendingHabit, formatClock, remainingRitualSec, timerLeft } from '@/lib/rituals/player';
import type { RitualHabitView } from '@/lib/rituals/server';
import { chime } from '@/lib/ui/chime';
import type { DateISO } from '@/lib/dates';

interface RitualPlayerProps {
  slot: RitualSlot;
  date: DateISO;
  habits: RitualHabitView[];
  doneIds: string[];
  /** Nome do banimento já escrito no dia (manhã ou noite). */
  banishName: string;
  closeHref: string;
  editHref: string;
}

type TimerState = { endsAt: number | null; pausedLeft: number; total: number };

const RING_R = 88;
const RING_C = 2 * Math.PI * RING_R;
/** Depois do sino, um respiro antes de passar ao hábito seguinte. */
const AUTO_NEXT_MS = 1600;

type WakeLock = { release: () => Promise<void> };

/**
 * O ritual em follow along (N5): um slide por hábito, pela ordem da pessoa. O timer arranca sozinho ao chegar ao
 * hábito; ao acabar toca o sino, fica feito e passa ao seguinte. Conta pelo relógio (sobrevive a ecrã bloqueado).
 */
export function RitualPlayer({ slot, date, habits, doneIds, banishName, closeHref, editHref }: RitualPlayerProps) {
  const t = useTranslations('rituals');
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Set<string>>(() => new Set(doneIds));
  const [timers, setTimers] = useState<Record<string, TimerState>>(() =>
    Object.fromEntries(habits.filter((h) => h.durationSec).map((h) => [h.id, { endsAt: null, pausedLeft: h.durationSec!, total: h.durationSec! }])),
  );
  const [now, setNow] = useState(() => Date.now());
  const [banish, setBanish] = useState(banishName);
  const [announce, setAnnounce] = useState('');
  const started = useRef(new Set<string>());
  const ritualMarked = useRef(false);
  const wake = useRef<WakeLock | null>(null);
  const isMorning = slot === 'MORNING';
  const last = habits.length + 1;
  const current = index >= 1 && index <= habits.length ? habits[index - 1]! : null;

  const close = useCallback(() => window.location.assign(closeHref), [closeHref]);

  // Relógio: só corre com um timer a correr.
  const running = Object.values(timers).some((x) => x.endsAt !== null);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  // Ecrã acordado durante o ritual (onde o navegador deixa).
  useEffect(() => {
    let cancelled = false;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } };
    nav.wakeLock
      ?.request('screen')
      .then((w) => (cancelled ? void w.release() : (wake.current = w)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      void wake.current?.release().catch(() => undefined);
    };
  }, []);

  const pauseAll = useCallback((except?: string) => {
    setTimers((prev) => {
      const next = { ...prev };
      const at = Date.now();
      for (const [id, x] of Object.entries(prev)) if (id !== except && x.endsAt !== null) next[id] = { ...x, endsAt: null, pausedLeft: timerLeft(x, at) };
      return next;
    });
  }, []);

  const startTimer = useCallback((id: string) => {
    pauseAll(id);
    setNow(Date.now());
    setTimers((prev) => {
      const x = prev[id];
      if (!x || x.endsAt !== null) return prev;
      return { ...prev, [id]: { ...x, endsAt: Date.now() + x.pausedLeft * 1000 } };
    });
  }, [pauseAll]);

  // Ao chegar a um hábito com timer por fazer, o timer arranca sozinho (uma vez); ao sair, os outros param.
  useEffect(() => {
    if (!current) {
      pauseAll();
      return;
    }
    if (timers[current.id] && !done.has(current.id) && !started.current.has(current.id)) {
      started.current.add(current.id);
      startTimer(current.id);
    } else {
      pauseAll(current.id);
    }
    // Só muda com o slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const markDone = useCallback(
    (h: RitualHabitView, value: boolean) => {
      setDone((prev) => {
        const next = new Set(prev);
        if (value) next.add(h.id);
        else next.delete(h.id);
        return next;
      });
      void setRitualHabitDone(h.id, date, value);
      if (value && h.kind === 'BANISH') {
        const name = banish.trim();
        void patchDailyEntry(
          date,
          isMorning ? { morningBanishDone: true, ...(name && { morningBanishName: name }) } : { nightBanishDone: true, ...(name && { nightBanishName: name }) },
        );
      }
    },
    [date, banish, isMorning],
  );

  // Fim de um timer: sino, feito e, passado um respiro, o hábito seguinte.
  useEffect(() => {
    for (const h of habits) {
      const x = timers[h.id];
      if (!x || x.endsAt === null || timerLeft(x, now) > 0) continue;
      setTimers((prev) => ({ ...prev, [h.id]: { ...x, endsAt: null, pausedLeft: 0 } }));
      chime();
      setAnnounce(t('player.timeUp', { name: h.name }));
      if (!done.has(h.id)) markDone(h, true);
      const at = habits.indexOf(h) + 1;
      window.setTimeout(() => setIndex((i) => (i === at ? Math.min(last, i + 1) : i)), AUTO_NEXT_MS);
    }
  }, [now, habits, timers, done, markDone, last, t]);

  // Fim do ritual: marca o ritual do dia (com o Glow de sempre), se algum hábito ficou feito.
  useEffect(() => {
    if (index !== last || ritualMarked.current || done.size === 0) return;
    ritualMarked.current = true;
    void patchDailyEntry(date, isMorning ? { morningRitualDone: true } : { nightRitualDone: true });
  }, [index, last, done, date, isMorning]);

  const complete = (h: RitualHabitView) => {
    markDone(h, true);
    setTimers((prev) => (prev[h.id] ? { ...prev, [h.id]: { ...prev[h.id]!, endsAt: null } } : prev));
    setIndex((i) => Math.min(last, i + 1));
  };

  const ritualName = t(`ritualName.${slot}`);
  const doneSet = done;
  const pendingAt = firstPendingHabit(habits, doneSet);
  const time = remainingRitualSec(habits, doneSet);

  const intro: Slide = {
    id: 'intro',
    interactive: false,
    title: t(`player.introTitle.${slot}`),
    content: (
      <section className="mg-ritual-player__scene">
        <span className="mg-ritual-player__eyebrow">{ritualName}</span>
        <h2 className="mg-ritual-player__title">{t(`player.introTitle.${slot}`)}</h2>
        <p className="mg-ritual-player__meta">
          {t('player.count', { n: habits.length })}
          {time > 0 && ` · ${t('player.time', { time: formatClock(time) })}`}
        </p>
        <ol className="mg-ritual-player__list">
          {habits.map((h) => (
            <li key={h.id} className={doneSet.has(h.id) ? 'mg-ritual-player__item mg-ritual-player__item--done' : 'mg-ritual-player__item'}>
              {doneSet.has(h.id) && <Check size={16} aria-hidden="true" />}
              <span>{h.name}</span>
              {h.durationSec !== null && <span className="mg-ritual-player__tag">{formatClock(h.durationSec)}</span>}
            </li>
          ))}
        </ol>
        <div className="mg-ritual-player__actions">
          {doneSet.size > 0 && pendingAt > 0 ? (
            <>
              <button type="button" className="mg-btn mg-btn--primary" onClick={() => setIndex(pendingAt + 1)}>{t('player.resume')}</button>
              <button type="button" className="mg-btn mg-btn--subtle" onClick={() => setIndex(1)}>{t('player.restart')}</button>
            </>
          ) : (
            <button type="button" className="mg-btn mg-btn--primary" onClick={() => setIndex(1)}>{t('player.begin')}</button>
          )}
          <Link href={editHref} className="mg-ritual-player__link">{t('manage')}</Link>
        </div>
      </section>
    ),
  };

  const habitSlide = (h: RitualHabitView, i: number): Slide => {
    const x = timers[h.id];
    const left = x ? timerLeft(x, now) : 0;
    const isDone = doneSet.has(h.id);
    const progress = x ? 1 - left / x.total : 0;
    return {
      id: h.id,
      interactive: h.kind === 'BANISH',
      title: h.name,
      content: (
        <section className="mg-ritual-player__scene">
          <span className="mg-ritual-player__eyebrow">{t('player.step', { n: i + 1, total: habits.length })}</span>
          <h2 className="mg-ritual-player__title">{h.name}</h2>
          {x && (
            <div className="mg-ritual-player__ring" role="timer" aria-label={formatClock(left)}>
              <svg viewBox="0 0 200 200" aria-hidden="true">
                <circle className="mg-ritual-player__ring-track" cx="100" cy="100" r={RING_R} />
                <circle
                  className="mg-ritual-player__ring-fill"
                  cx="100"
                  cy="100"
                  r={RING_R}
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C * (1 - Math.min(1, Math.max(0, isDone ? 1 : progress)))}
                />
              </svg>
              <span className="mg-ritual-player__clock" aria-hidden="true">{formatClock(isDone ? 0 : left)}</span>
            </div>
          )}
          {x && !isDone && (
            <div className="mg-ritual-player__controls">
              {x.endsAt !== null ? (
                <button type="button" className="mg-btn mg-btn--subtle" onClick={() => pauseAll()}>
                  <Pause size={16} aria-hidden="true" /> {t('player.pause')}
                </button>
              ) : (
                <button type="button" className="mg-btn mg-btn--subtle" onClick={() => startTimer(h.id)}>
                  <Play size={16} aria-hidden="true" /> {started.current.has(h.id) ? t('player.resumeTimer') : t('player.play')}
                </button>
              )}
              <button
                type="button"
                className="mg-btn mg-btn--subtle"
                onClick={() =>
                  setTimers((prev) => {
                    const cur = prev[h.id]!;
                    return { ...prev, [h.id]: { ...cur, total: cur.total + 60, pausedLeft: cur.pausedLeft + 60, endsAt: cur.endsAt === null ? null : cur.endsAt + 60_000 } };
                  })
                }
              >
                <Plus size={16} aria-hidden="true" /> {t('player.addMinute')}
              </button>
            </div>
          )}
          {h.kind === 'BANISH' && (
            <label className="mg-ritual-player__field">
              <span className="mg-field__label">{t('player.banishName')}</span>
              <input className="mg-input" value={banish} maxLength={80} placeholder={t('player.banishPlaceholder')} onChange={(e) => setBanish(e.target.value)} />
            </label>
          )}
          <div className="mg-ritual-player__actions">
            {isDone ? (
              <>
                <span className="mg-ritual-player__tag mg-ritual-player__tag--done">
                  <Check size={16} aria-hidden="true" /> {t('player.doneTag')}
                </span>
                <button type="button" className="mg-btn mg-btn--primary" onClick={() => setIndex((n) => Math.min(last, n + 1))}>{t('player.next')}</button>
                <button type="button" className="mg-btn mg-btn--subtle" onClick={() => markDone(h, false)}>{t('player.undo')}</button>
              </>
            ) : (
              <>
                <button type="button" className="mg-btn mg-btn--primary" onClick={() => complete(h)}>
                  <Check size={16} aria-hidden="true" /> {t('player.done')}
                </button>
                <button type="button" className="mg-btn mg-btn--subtle" onClick={() => setIndex((n) => Math.min(last, n + 1))}>{t('player.skip')}</button>
              </>
            )}
          </div>
        </section>
      ),
    };
  };

  const end: Slide = {
    id: 'end',
    interactive: false,
    title: t('player.endTitle'),
    content: (
      <section className="mg-ritual-player__scene mg-ritual-player__scene--end">
        <span className="mg-ritual-player__eyebrow">{ritualName}</span>
        <h2 className="mg-ritual-player__title">{t('player.endTitle')}</h2>
        <p className="mg-ritual-player__meta">{t('player.endPartial', { done: doneSet.size, total: habits.length })}</p>
        <p className="mg-ritual-player__meta">{t(`player.endText.${slot}`)}</p>
        <div className="mg-ritual-player__actions">
          <button type="button" className="mg-btn mg-btn--primary" onClick={close}>{t('player.back')}</button>
        </div>
      </section>
    ),
  };

  return (
    <>
      <p className="mg-visually-hidden" aria-live="assertive">{announce}</p>
      <SlidePlayer
        theme="ritual"
        className={`mg-ritual-player mg-ritual-player--${isMorning ? 'morning' : 'night'}`}
        label={t('player.label', { ritual: ritualName })}
        closeLabel={t('player.close')}
        labels={{ prev: t('player.prev'), next: t('player.next'), back: t('player.prev'), skip: t('player.skip'), continue: t('player.next') }}
        index={index}
        onIndexChange={setIndex}
        onClose={close}
        slides={[intro, ...habits.map(habitSlide), end]}
      />
    </>
  );
}
