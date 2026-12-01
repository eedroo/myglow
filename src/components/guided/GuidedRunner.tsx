'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { GuidedFlow, ProjectArea } from '@prisma/client';
import { guidedCompleted, guidedStarted } from '@/actions/guided';
import { setReadingChoice } from '@/actions/daily';
import { buildFlow, firstIncompleteStep, isStepDone, routeSegment, type GuidedStep } from '@/lib/guided/flows';
import type { SectionContext } from '@/lib/guided/sections';
import type { MagicIconName } from '@/lib/icons';
import type { XpResult } from '@/lib/xp/award';
import { useDailyAutosave } from '@/hooks/useDailyAutosave';
import { useWeekAutosave } from '@/hooks/useWeekAutosave';
import { useMonthAutosave } from '@/hooks/useMonthAutosave';
import { useYearAutosave } from '@/hooks/useYearAutosave';
import type { DailyEntryData, DailyField } from '@/types/daily';
import type { WeekData } from '@/types/week';
import type { MonthPlanData, MoonField, YearPlanData } from '@/types/planner';
import { SlidePlayer, type Slide } from '@/components/slides/SlidePlayer';
import { StepBanish } from './StepBanish';
import { StepBodyChecks } from './StepBodyChecks';
import { StepCheck } from './StepCheck';
import { StepHabit } from './StepHabit';
import { RitualEntry } from '@/components/rituals/RitualEntry';
import { OcultoTimer } from '@/components/oculto/OcultoTimer';
import { setRitualHabitDone } from '@/actions/rituals';
import type { RitualHabitView } from '@/lib/rituals/server';
import type { OrbSigns } from '@/lib/friends/orb';
import { StepClosing } from './StepClosing';
import { StepReading } from './StepReading';
import { StepScale } from './StepScale';
import { StepText } from './StepText';
import { StepWord } from './StepWord';
import type { PeriodInspiration } from './GuidedPeriodReading';
import { weekDays } from '@/lib/weeks';

/** O que cada adaptador dá ao runner: valores achatados, gravar um campo e gravar já o pendente. */
interface GuidedStore {
  values: Record<string, unknown>;
  set: (field: string, value: unknown) => void;
  flush: () => Promise<void>;
}

interface RunnerProps {
  flow: GuidedFlow;
  /** Chave do período (dia, domingo, 'YYYY-MM' ou 'YYYY') e a base das rotas `/guided/...`. */
  periodKey: string;
  routeBase: string;
  ctx: SectionContext;
  closeHref: string;
  intro: ReactNode;
  reading?: { node: ReactNode; pending: boolean };
  ritual?: ReactNode;
  /** O que a leitura pessoal e o céu do período sugerem para a intenção e cada área. */
  inspiration?: PeriodInspiration;
  /** Manhã: a escolha do dia para a leitura (agora ou à noite); null = ainda por perguntar. */
  readingChoice?: 'NOW' | 'NIGHT' | null;
  /** Manhã: o que ficou escrito para hoje no planner da Semana (a intenção parte daí, sem sugestão da IA). */
  planNote?: string;
  /** Domingo e dia 1: no fim da manhã, a retrospectiva do período que passou (com a reflexão). */
  recapAfter?: { kind: 'WEEK' | 'MONTH'; href: string } | null;
  /** N5: hábitos do ritual deste fluxo (manhã ou noite), pela ordem da pessoa; viram um passo cada. */
  ritualHabits?: RitualHabitView[];
  /** N5: a esfera de luz da pessoa, para o timer dos hábitos. */
  orb?: OrbSigns | null;
}

const MOON_ICON: Record<MoonField, MagicIconName> = { moonNew: 'phase-new', moonWaxing: 'phase-first-quarter', moonFull: 'phase-full', moonWaning: 'phase-last-quarter' };
const AREA_ICON: Record<ProjectArea, MagicIconName> = { MAGIC: 'sparkles', PERSONAL: 'heart', LEISURE: 'lotus', PROFESSIONAL: 'briefcase', STUDIES: 'book-open' };
const MAX: Record<string, number> = {
  intention: 2000, gratitude: 2000, reflection: 10000, summary: 4000, morningBanishName: 80, nightBanishName: 80,
};
const LIMITS: Record<string, Record<string, number>> = {
  DAY: { intention: 500, gratitude: 2000, reflection: 4000, summary: 4000 },
  WEEK: { intention: 3000, reflection: 4000, projects: 1000 },
  MONTH: { intention: 1000, reflection: 6000, projects: 1000, moonNew: 1000, moonWaxing: 1000, moonFull: 1000, moonWaning: 1000 },
  YEAR: { intention: 2000, reflection: 10000, projects: 1000 },
};
const NEXT: Partial<Record<GuidedFlow, GuidedFlow>> = { DAY_MORNING: 'DAY_BODY', DAY_BODY: 'DAY_NIGHT' };
const THEME: Record<string, string> = { DAY_MORNING: 'morning', DAY_BODY: 'body', DAY_NIGHT: 'night' };
const glowOf = (xp: XpResult) => xp.awards.reduce((n, a) => n + a.points, 0);

function GuidedRunner({ flow, periodKey, routeBase, ctx, closeHref, intro, reading, ritual, inspiration, readingChoice = null, planNote, recapAfter = null, ritualHabits = [], orb = null, store, glow }: RunnerProps & { store: GuidedStore; glow: number }) {
  const th = useTranslations('guided.habit');
  const tr = useTranslations('rituals');
  const t = useTranslations('guided');
  const td = useTranslations('day');
  const tp = useTranslations('projects');
  const router = useRouter();
  const steps = useMemo(() => buildFlow(flow, ctx, ritualHabits), [flow, ctx, ritualHabits]);
  // Nada feito ainda: começa na abertura; senão, no primeiro passo por fazer.
  const [index, setIndex] = useState(() => (steps.some((s) => s.section && s.kind !== 'reading' && isStepDone(s, store.values)) ? firstIncompleteStep(steps, store.values) : 0));
  const kind = flow.split('_')[0]!;
  const { values, set, flush } = store;
  const onBlur = useCallback(() => void flush(), [flush]);
  const goNext = useCallback(() => setIndex((i) => Math.min(steps.length - 1, i + 1)), [steps.length]);

  useEffect(() => {
    void guidedStarted(flow, periodKey).catch(() => {});
  }, [flow, periodKey]);

  // Manhã: ao chegar à intenção ainda vazia, ela começa com o texto do planner da Semana para hoje (editável).
  const planIntention = flow === 'DAY_MORNING' && planNote ? planNote : null;
  useEffect(() => {
    const s = steps[index];
    if (planIntention && s?.field === 'intention' && !String(values.intention ?? '').trim()) set('intention', planIntention);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao mudar de passo
  }, [index]);

  const close = useCallback(async () => {
    await flush();
    router.push(closeHref);
  }, [flush, router, closeHref]);

  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const moodLabels = td.raw('moodLabels') as [string, string, string, string, string];

  // N5: hábitos do ritual. O timer é o da aura (a esfera da pessoa); ao acabar, fica feito e passa ao seguinte.
  // Passa ao seguinte depois de um respiro, só se a pessoa ainda estiver no mesmo passo.
  const advanceFrom = (at: number, ms: number) => window.setTimeout(() => setIndex((i) => (i === at ? Math.min(steps.length - 1, i + 1) : i)), ms);
  const habitOf = (id?: string) => ritualHabits.find((h) => h.id === id);
  const ritualSlot = flow === 'DAY_NIGHT' ? 'NIGHT' : 'MORNING';
  const habitSteps = steps.filter((x) => x.habitId);
  const habitTimer = (h: RitualHabitView, doneField: string) =>
    h.durationSec ? (
      <OcultoTimer
        storageKey={`ritual:${periodKey}:${h.id}`}
        minutes={h.durationSec / 60}
        orb={orb}
        cues={[]}
        autoStart={values[doneField] !== true}
        labels={{ start: th('start'), pause: th('pause'), resume: th('resume'), finish: th('finish'), done: th('done'), remaining: th('remaining') }}
        onDone={(elapsed) => {
          if (values[doneField] === true) return; // já estava feito (ex.: voltar a um passo)
          set(doneField, true);
          if (elapsed >= h.durationSec!) advanceFrom(index, 1500);
        }}
      />
    ) : undefined;
  const habitEyebrow = (s: GuidedStep) =>
    th('step', { ritual: tr(`ritualName.${ritualSlot}`), n: habitSteps.findIndex((x) => x.id === s.id) + 1, total: habitSteps.length });

  const render = (s: GuidedStep): ReactNode => {
    const key = s.area || s.section === 'weekDays' ? `${s.section}` : s.id;
    switch (s.kind) {
      case 'intro':
        return intro;
      case 'reading':
        return (
          <StepReading
            title={t(`steps.${s.id}.title`)}
            show={t('steps.reading.now')}
            skip={t('steps.reading.night')}
            pending={!!reading?.pending}
            onSkip={goNext}
            openByDefault={s.id !== 'reading'}
            {...(s.id === 'reading' && {
              initialChoice: readingChoice,
              onChoose: (c: 'NOW' | 'NIGHT') => void setReadingChoice(periodKey, c).catch(() => {}),
              waiting: { text: t('steps.reading.waiting'), showNow: t('steps.reading.showNow') },
            })}
          >
            {reading?.node}
          </StepReading>
        );
      case 'text': {
        const max = s.area ? LIMITS[kind]!.projects! : s.section === 'weekDays' ? 1000 : (LIMITS[kind]![s.field!] ?? MAX[s.field!] ?? 2000);
        return (
          <StepText
            id={`guided-${s.id}`}
            title={t(`steps.${key}.title`)}
            help={t(`steps.${key}.help`)}
            placeholder={t.has(`steps.${key}.placeholder`) ? t(`steps.${key}.placeholder`) : undefined}
            value={str(values[s.field!])}
            onChange={(v) => set(s.field!, v)}
            onBlur={onBlur}
            maxLength={max}
            {...(s.area && { area: { icon: AREA_ICON[s.area], name: tp(`areas.${s.area}`) } })}
            {...(s.section === 'monthMoon' && { area: { icon: MOON_ICON[s.field as MoonField], name: inspiration?.moon?.[s.field as MoonField]?.label ?? t(`steps.${s.id}.phase`) } })}
            {...(s.section === 'weekDays' && s.day !== undefined && { area: { icon: 'sun' as MagicIconName, name: inspiration?.days?.[s.day]?.label ?? '' } })}
            {...(planIntention && s.field === 'intention'
              ? { inspiration: { title: t('steps.intention.fromPlanner'), items: [planIntention] } }
              : inspiration && {
                  inspiration: {
                    title: t('inspo.title'),
                    items: s.area
                      ? (inspiration.areas[s.area] ?? [])
                      : s.section === 'monthMoon'
                        ? (inspiration.moon?.[s.field as MoonField]?.items ?? [])
                        : s.section === 'weekDays' && s.day !== undefined
                          ? (inspiration.days?.[s.day]?.items ?? [])
                        : s.field === 'intention'
                          ? inspiration.intention
                          : [],
                  },
                })}
          />
        );
      }
      case 'banish': {
        const doneField = s.field!.replace(/Name$/, 'Done');
        const banishHabit = habitOf(s.habitId);
        return (
          <StepBanish
            timer={banishHabit && habitTimer(banishHabit, doneField)}
            id={`guided-${s.id}`}
            title={t(`steps.${s.id}.title`)}
            help={t(`steps.${s.id}.help`)}
            placeholder={t(`steps.${s.id}.placeholder`)}
            doneLabel={t('doneButton')}
            name={str(values[s.field!])}
            done={values[doneField] === true}
            onName={(v) => set(s.field!, v)}
            onDone={(v) => set(doneField, v)}
            onBlur={onBlur}
          />
        );
      }
      case 'check':
        return (
          <StepCheck
            icon={s.id === 'sleep' ? 'bed' : s.id === 'nightRitual' ? 'candle' : 'sun'}
            title={t(`steps.${s.id}.title`)}
            help={t(`steps.${s.id}.help`)}
            value={values[s.field!] === true}
            doneLabel={t('doneButton')}
            onToggle={(v) => set(s.field!, v)}
            extra={
              s.id === 'morningRitual' || s.id === 'nightRitual' ? (
                <>
                  {s.id === 'morningRitual' && ritual}
                  {/* N5: sem hábitos no ritual, o convite a montá-lo (com timer, cada hábito vira um passo). */}
                  <RitualEntry slot={s.id === 'morningRitual' ? 'morning' : 'night'} />
                </>
              ) : undefined
            }
          />
        );
      case 'habit': {
        const h = habitOf(s.habitId);
        if (!h) return null;
        return (
          <StepHabit
            eyebrow={habitEyebrow(s)}
            title={h.name}
            timer={habitTimer(h, s.field!)}
            done={values[s.field!] === true}
            doneLabel={t('doneButton')}
            onToggle={(v) => {
              set(s.field!, v);
              if (v && !h.durationSec) advanceFrom(index, 400);
            }}
          />
        );
      }
      case 'scale':
        return (
          <StepScale
            name={`guided-${s.id}`}
            title={t(`steps.${s.id}.title`)}
            help={t(`steps.${s.id}.help`)}
            labels={moodLabels}
            value={typeof values[s.field!] === 'number' ? (values[s.field!] as number) : null}
            onChange={(v) => set(s.field!, v)}
            {...(s.id === 'wakeMood' && {
              note: { label: td('wake.note'), placeholder: td('wake.notePlaceholder'), value: str(values.wakeNote), onChange: (v: string) => set('wakeNote', v), onBlur },
            })}
          />
        );
      case 'bodyChecks':
        return (
          <StepBodyChecks
            title={t('steps.body.title')}
            help={t('steps.body.help')}
            labels={{ stretchDone: td('body.stretch'), workoutDone: td('body.workout'), waterDone: td('body.water') }}
            values={values}
            onToggle={(f, v) => set(f, v)}
          />
        );
      case 'word':
        return (
          <StepWord
            title={t('steps.yearWord.title')}
            help={t('steps.yearWord.help')}
            placeholder={t('steps.yearWord.placeholder')}
            value={str(values.word)}
            onChange={(v) => set('word', v)}
            onBlur={onBlur}
          />
        );
      case 'closing': {
        const items = steps.filter((x) => x.section && x.kind !== 'reading' && isStepDone(x, values)).map((x) => (x.kind === 'habit' ? (habitOf(x.habitId)?.name ?? '') : t(`done.${x.area || x.section === 'weekDays' ? x.section : x.id}`, { area: x.area ? tp(`areas.${x.area}`) : '' })));
        const next = NEXT[flow];
        return (
          <StepClosing
            title={t(`flows.${flow}.closing`)}
            items={[...new Set(items)]}
            glow={glow}
            glowLabel={t('closing.glow')}
            next={next ? { label: t('closing.next', { flow: t(`flows.${next}.short`) }), href: `${routeBase}/${routeSegment(next)}` } : null}
            back={{ label: t(`closing.back.${kind}`), href: closeHref }}
            lead={
              recapAfter
                ? { title: t(`closing.recap.${recapAfter.kind}.title`), label: t(`closing.recap.${recapAfter.kind}.label`), href: recapAfter.href }
                : null
            }
          />
        );
      }
    }
  };

  const slides: Slide[] = steps.map((s) => ({
    id: s.id,
    interactive: !['intro', 'reading', 'closing'].includes(s.kind),
    optional: s.optional,
    title: s.kind === 'intro' || s.kind === 'closing' ? t(`flows.${flow}.label`) : undefined,
    content: render(s),
  }));

  return (
    <div className={`mg-guided mg-guided--${THEME[flow] ?? 'period'}`}>
      <SlidePlayer
        theme="guided"
        label={t(`flows.${flow}.label`)}
        closeLabel={t('labels.close')}
        labels={{ prev: t('labels.back'), next: t('labels.continue'), back: t('labels.back'), skip: t('labels.skip'), continue: t('labels.continue') }}
        slides={slides}
        index={index}
        onIndexChange={setIndex}
        onBeforeAdvance={flush}
        onComplete={() => void guidedCompleted(flow, periodKey).catch(() => {})}
        onClose={() => void close()}
      />
    </div>
  );
}

function useGlowSum() {
  const [glow, setGlow] = useState(0);
  const onXp = useRef((xp: XpResult) => setGlow((g) => g + glowOf(xp)));
  return { glow, onXp: onXp.current };
}

/** Diário: manhã, corpo e noite. */
export function GuidedDayRunner({ date, initial, ritualDoneIds = [], ...props }: RunnerProps & { date: string; initial: DailyEntryData; ritualDoneIds?: string[] }) {
  const { glow, onXp } = useGlowSum();
  const { data, setField, flush } = useDailyAutosave(date, initial, { onXp });
  // N5: hábitos do ritual feitos hoje (`ritualHabit.<id>`); o banimento do ritual é o campo do banimento do dia.
  const [ritualDone, setRitualDone] = useState(() => new Set(ritualDoneIds));
  const habits = useMemo(() => props.ritualHabits ?? [], [props.ritualHabits]);
  const night = props.flow === 'DAY_NIGHT';
  const ritualField: DailyField = night ? 'nightRitualDone' : 'morningRitualDone';
  const banishField: DailyField = night ? 'nightBanishDone' : 'morningBanishDone';
  const store = useMemo<GuidedStore>(() => {
    const allDone = (doneIds: Set<string>, banishDone: boolean) =>
      habits.length > 0 && habits.every((h) => (h.kind === 'BANISH' ? banishDone : doneIds.has(h.id)));
    return {
      values: { ...(data as unknown as Record<string, unknown>), ...Object.fromEntries(habits.map((h) => [`ritualHabit.${h.id}`, ritualDone.has(h.id)])) },
      set: (f, v) => {
        if (f.startsWith('ritualHabit.')) {
          const id = f.slice('ritualHabit.'.length);
          const next = new Set(ritualDone);
          if (v === true) next.add(id);
          else next.delete(id);
          setRitualDone(next);
          void setRitualHabitDone(id, date, v === true).catch(() => {});
          // Todos os hábitos feitos: o ritual do dia fica marcado (com o Glow de sempre).
          if (v === true && allDone(next, data[banishField] === true)) setField(ritualField, true as never);
          return;
        }
        setField(f as DailyField, v as never);
        const banishHabit = habits.find((h) => h.kind === 'BANISH');
        if (f === banishField && banishHabit) {
          void setRitualHabitDone(banishHabit.id, date, v === true).catch(() => {});
          if (v === true && allDone(ritualDone, true)) setField(ritualField, true as never);
        }
      },
      flush,
    };
  }, [data, setField, flush, habits, ritualDone, date, ritualField, banishField]);
  return <GuidedRunner {...props} store={store} glow={glow} />;
}

const flatProjects = (projects: Record<string, string>) => Object.fromEntries(Object.entries(projects).map(([a, v]) => [`projects.${a}`, v]));

/** Semana: planear (intenção, áreas e peso) e fechar (reflexão). */
export function GuidedWeekRunner({ initial, ...props }: RunnerProps & { initial: WeekData }) {
  const { glow, onXp } = useGlowSum();
  const { data, setText, setDayNote, setProject, flush } = useWeekAutosave(initial, { onXp });
  // Intenção dia a dia: `day.0` (domingo) a `day.6` (sábado) são as notas dos dias no planner da Semana.
  const days = useMemo(() => weekDays(props.periodKey), [props.periodKey]);
  const store = useMemo<GuidedStore>(
    () => ({
      values: {
        intention: data.intention,
        reflection: data.reflection,
        ...flatProjects(data.projects),
        ...Object.fromEntries(days.map((d, i) => [`day.${i}`, data.dayNotes[d] ?? ''])),
      },
      set: (f, v) => {
        if (f.startsWith('day.')) setDayNote(days[Number(f.slice(4))]!, String(v ?? ''));
        else if (f.startsWith('projects.')) setProject(f.slice(9) as ProjectArea, String(v ?? ''));
        else setText(f as 'intention' | 'reflection', String(v ?? ''));
      },
      flush,
    }),
    [data, setText, setDayNote, setProject, flush, days],
  );
  return <GuidedRunner {...props} store={store} glow={glow} />;
}

/** Mês: planear e fechar. */
export function GuidedMonthRunner({ initial, ...props }: RunnerProps & { initial: MonthPlanData }) {
  const { glow, onXp } = useGlowSum();
  const { data, setText, setProject, flush } = useMonthAutosave(initial, { onXp });
  const store = useMemo<GuidedStore>(
    () => ({
      values: {
        intention: data.intention,
        reflection: data.reflection,
        moonNew: data.moonNew,
        moonWaxing: data.moonWaxing,
        moonFull: data.moonFull,
        moonWaning: data.moonWaning,
        ...flatProjects(data.projects),
      },
      set: (f, v) =>
        f.startsWith('projects.') ? setProject(f.slice(9) as ProjectArea, String(v ?? '')) : setText(f as 'intention' | 'reflection' | MoonField, String(v ?? '')),
      flush,
    }),
    [data, setText, setProject, flush],
  );
  return <GuidedRunner {...props} store={store} glow={glow} />;
}

/** Ano: palavra, intenção e áreas; fechar com a reflexão. */
export function GuidedYearRunner({ initial, ...props }: RunnerProps & { initial: YearPlanData }) {
  const { glow, onXp } = useGlowSum();
  const { data, setText, setProject, flush } = useYearAutosave(initial, { onXp });
  const store = useMemo<GuidedStore>(
    () => ({
      values: { word: data.word, intention: data.intention, reflection: data.reflection, ...flatProjects(data.projects) },
      set: (f, v) => (f.startsWith('projects.') ? setProject(f.slice(9) as ProjectArea, String(v ?? '')) : setText(f as 'word' | 'intention' | 'reflection', String(v ?? ''))),
      flush,
    }),
    [data, setText, setProject, flush],
  );
  return <GuidedRunner {...props} store={store} glow={glow} />;
}
