import type {
  GuidedRun, JourneyUnlock, OcultoDream, OcultoGlyph, OcultoParadigm, OcultoProgress, OcultoReview, OcultoSession,
  BirthProfile, CourseProgress, DailyEntry, GuideReport, LessonProgress, Month, NotificationLog, NotificationPrefs,
  ProjectIntention, RecapView, RitualHabit, RitualHabitLog, RotinaCheck, RotinaList, RotinaPlan, RotinaStep, RotinaStepCheck, RotinaTask, User, UserActiveDay, UserAiContent, Week, WeekDayNote, XpEvent, Year,
} from '@prisma/client';
import { fromDbDate } from '@/lib/dates';

/**
 * Exportação de dados (RGPD, portabilidade): JSON `myglow-export-v1`. Puro.
 * Lista explícita de campos — segredos (hash da palavra-passe, tokens, chaves de push, sessionVersion)
 * nunca entram. Datas de calendário em `YYYY-MM-DD`; instantes em ISO 8601.
 */
export const EXPORT_FORMAT = 'myglow-export-v1';

export interface ExportSource {
  user: Pick<
    User,
    | 'name' | 'email' | 'locale' | 'theme' | 'timezone' | 'hemisphere' | 'sleepGoalMinutes' | 'pronouns' | 'xpTotal'
    | 'bestMagicStreak' | 'emailVerifiedAt' | 'termsAcceptedAt' | 'termsVersion' | 'privacyVersion' | 'wellbeingConsentAt'
    | 'createdAt' | 'onboardedAt' | 'plan' | 'planSince' | 'planExpiresAt' | 'premiumInterestAt'
    | 'guideConsentAt' | 'guideConsentVersion' | 'friendCode' | 'handle' | 'showBigThree' | 'guidedAutoOpen'
    | 'journeyStage' | 'journeyAllUnlockedAt' | 'announcementSeen'
  >;
  birthProfile: BirthProfile | null;
  dailyEntries: DailyEntry[];
  weeks: (Week & { dayNotes: WeekDayNote[] })[];
  months: Month[];
  years: Year[];
  projectIntentions: ProjectIntention[];
  xpEvents: XpEvent[];
  lessonProgress: LessonProgress[];
  courseProgress: CourseProgress[];
  notificationPrefs: NotificationPrefs | null;
  notificationLog: NotificationLog[];
  aiContent: UserAiContent[];
  /** F12: dias em que a pessoa abriu a app. */
  activeDays: UserActiveDay[];
  /** F13: retrospectivas vistas (e concluídas). */
  recapViews: RecapView[];
  /** F14: leituras do Guia. */
  guideReports: GuideReport[];
  /** F15: amigos (id, nome, desde), pedidos (só o nome do outro) e bloqueios. */
  friends: { id: string; name: string; since: Date }[];
  friendRequests: { direction: 'sent' | 'received'; otherName: string; status: string; createdAt: Date; respondedAt: Date | null }[];
  blocks: { name: string; createdAt: Date }[];
  /** F16: Foco no corpo (preferências, programas, treinos, sessões com séries, exercícios próprios). */
  /** F18: fluxos do modo guiado (início e fim). */
  guidedRuns: GuidedRun[];
  /** F19: desbloqueios da jornada. */
  journeyUnlocks: JourneyUnlock[];
  /** N5: hábitos dos rituais e os dias em que ficaram feitos. */
  rituals?: (RitualHabit & { logs: RitualHabitLog[] })[];
  rotina?: (RotinaList & {
    tasks: (RotinaTask & { checks: RotinaCheck[]; steps?: (RotinaStep & { checks: RotinaStepCheck[] })[]; plans?: RotinaPlan[] })[];
  })[];
  /** Grimório Oculto: progresso, diário do treino e avaliações (opcional: só quem o tem). */
  oculto?: { progress: OcultoProgress | null; sessions: OcultoSession[]; reviews: OcultoReview[]; dreams?: OcultoDream[]; glyphs?: OcultoGlyph[]; paradigm?: OcultoParadigm | null };
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const day = (d: Date) => fromDbDate(d);

export function buildExport(data: ExportSource, now: Date = new Date()) {
  const u = data.user;
  const b = data.birthProfile;
  const p = data.notificationPrefs;
  return {
    exportedAt: now.toISOString(),
    format: EXPORT_FORMAT,
    user: {
      name: u.name,
      email: u.email,
      locale: u.locale,
      theme: u.theme,
      timezone: u.timezone,
      hemisphere: u.hemisphere,
      pronouns: u.pronouns,
      sleepGoalMinutes: u.sleepGoalMinutes,
      emailVerifiedAt: iso(u.emailVerifiedAt),
      termsAcceptedAt: iso(u.termsAcceptedAt),
      termsVersion: u.termsVersion,
      privacyVersion: u.privacyVersion,
      wellbeingConsentAt: iso(u.wellbeingConsentAt),
      onboardedAt: iso(u.onboardedAt),
      createdAt: iso(u.createdAt),
      plan: u.plan,
      planSince: iso(u.planSince),
      planExpiresAt: iso(u.planExpiresAt),
      premiumInterestAt: iso(u.premiumInterestAt),
      guideConsentAt: iso(u.guideConsentAt),
      guideConsentVersion: u.guideConsentVersion,
      friendCode: u.friendCode,
      handle: u.handle,
      showBigThree: u.showBigThree,
      guidedAutoOpen: u.guidedAutoOpen,
      journeyStage: u.journeyStage,
      journeyAllUnlockedAt: iso(u.journeyAllUnlockedAt),
      announcementSeen: u.announcementSeen,
    },
    activeDays: data.activeDays.map((a) => day(a.day)),
    recapViews: data.recapViews.map((r) => ({
      kind: r.kind,
      periodKey: r.periodKey,
      firstSeenAt: iso(r.firstSeenAt),
      completedAt: iso(r.completedAt),
    })),
    friends: data.friends.map((f) => ({ id: f.id, name: f.name, since: iso(f.since) })),
    friendRequests: data.friendRequests.map((r) => ({
      direction: r.direction,
      otherName: r.otherName,
      status: r.status,
      createdAt: iso(r.createdAt),
      respondedAt: iso(r.respondedAt),
    })),
    blocks: data.blocks.map((b) => ({ name: b.name, createdAt: iso(b.createdAt) })),
    guidedRuns: data.guidedRuns.map((g) => ({ flow: g.flow, periodKey: g.periodKey, startedAt: iso(g.startedAt), completedAt: iso(g.completedAt) })),
    journeyUnlocks: data.journeyUnlocks.map((j) => ({ unlockId: j.unlockId, unlockedAt: iso(j.unlockedAt), ceremonySeenAt: iso(j.ceremonySeenAt) })),
    rituals: (data.rituals ?? []).map((r) => ({ slot: r.slot, kind: r.kind, name: r.name, durationSec: r.durationSec, position: r.position, createdAt: iso(r.createdAt), done: r.logs.map((l) => day(l.date)) })),
    rotina: (data.rotina ?? []).map((l) => ({
      name: l.name, color: l.color, icon: l.icon, createdAt: iso(l.createdAt),
      tasks: l.tasks.map((t) => ({
        title: t.title, notes: t.notes, frequency: t.frequency, interval: t.interval, weekdays: t.weekdays, monthDay: t.monthDay,
        dayPart: t.dayPart, minutes: t.minutes, startDate: day(t.startDate), pausedAt: iso(t.pausedAt), createdAt: iso(t.createdAt),
        done: t.checks.map((c) => ({ occurrence: day(c.occurrence), doneOn: day(c.doneOn), doneAt: iso(c.doneAt) })),
        steps: (t.steps ?? []).map((st) => ({ title: st.title, done: st.checks.map((c) => day(c.occurrence)) })),
        planned: (t.plans ?? []).map((pl) => ({ occurrence: day(pl.occurrence), day: day(pl.day) })),
      })),
    })),
    oculto: data.oculto && {
      progress: data.oculto.progress && { week: data.oculto.progress.week, attempt: data.oculto.progress.attempt, belief: data.oculto.progress.belief, startedAt: iso(data.oculto.progress.startedAt) },
      sessions: data.oculto.sessions.map((s) => ({
        week: s.week, attempt: s.attempt, day: s.day, date: day(s.date), plannedSec: s.plannedSec, actualSec: s.actualSec, concentration: s.concentration,
        difficulty: s.difficulty, notes: s.notes, experience: s.experience, interpretation: s.interpretation, evidence: s.evidence, dream: s.dream,
      })),
      reviews: data.oculto.reviews.map((r) => ({ week: r.week, attempt: r.attempt, result: r.result, reasons: r.reasons, createdAt: iso(r.createdAt) })),
      dreams: (data.oculto.dreams ?? []).map((d) => ({ date: day(d.date), text: d.text })),
      paradigm: data.oculto.paradigm
        ? {
            name: data.oculto.paradigm.name, premises: data.oculto.paradigm.premises, practices: data.oculto.paradigm.practices, limits: data.oculto.paradigm.limits,
            symbols: data.oculto.paradigm.symbols.map((id) => data.oculto?.glyphs?.find((g) => g.id === id)?.name ?? id), updatedAt: iso(data.oculto.paradigm.updatedAt),
          }
        : null,
      alphabet: (data.oculto.glyphs ?? []).map((g) => ({ name: g.name, meaning: g.meaning, strokes: g.strokes, createdAt: iso(g.createdAt) })),
    },
    guideReports: data.guideReports.map((g) => ({
      kind: g.kind,
      periodKey: g.periodKey,
      locale: g.locale,
      status: g.status,
      report: g.payload,
      generatedAt: iso(g.generatedAt),
      readAt: iso(g.readAt),
      rating: g.rating,
    })),
    birthProfile: b && {
      birthDate: day(b.birthDate),
      birthTime: b.birthTime,
      birthTimeKnown: b.birthTimeKnown,
      placeName: b.placeName,
      latitude: b.latitude,
      longitude: b.longitude,
      timezone: b.timezone,
      birthUtc: iso(b.birthUtc),
      natalChart: b.natalChart,
    },
    dailyEntries: data.dailyEntries.map((e) => ({
      date: day(e.date),
      moonPhase: e.moonPhase,
      moonSign: e.moonSign,
      intention: e.intention,
      morningBanishName: e.morningBanishName,
      morningBanishDone: e.morningBanishDone,
      morningRitualDone: e.morningRitualDone,
      sleepGoalMet: e.sleepGoalMet,
      wakeMood: e.wakeMood,
      wakeNote: e.wakeNote,
      stretchDone: e.stretchDone,
      workoutDone: e.workoutDone,
      waterDone: e.waterDone,
      nightBanishName: e.nightBanishName,
      nightBanishDone: e.nightBanishDone,
      nightRitualDone: e.nightRitualDone,
      gratitude: e.gratitude,
      mood: e.mood,
      reflection: e.reflection,
      summary: e.summary,
      readingChoice: e.readingChoice,
    })),
    weeks: data.weeks.map((w) => ({
      startDate: day(w.startDate),
      title: w.title,
      intention: w.intention,
      reflection: w.reflection,
      dayNotes: w.dayNotes.map((n) => ({ date: day(n.date), text: n.text })),
    })),
    months: data.months.map((m) => ({
      year: m.year, month: m.month, intention: m.intention, reflection: m.reflection,
      moonNew: m.moonNew, moonWaxing: m.moonWaxing, moonFull: m.moonFull, moonWaning: m.moonWaning,
    })),
    years: data.years.map((y) => ({ year: y.year, word: y.word, intention: y.intention, reflection: y.reflection })),
    projectIntentions: data.projectIntentions.map((pi) => ({
      period: pi.period,
      periodStart: day(pi.periodStart),
      area: pi.area,
      text: pi.text,
    })),
    xpEvents: data.xpEvents.map((x) => ({
      source: x.source,
      periodStart: day(x.periodStart),
      points: x.points,
      ref: x.refId || null,
      createdAt: iso(x.createdAt),
    })),
    glow: { total: u.xpTotal, bestMagicStreak: u.bestMagicStreak },
    grimoire: {
      lessonProgress: data.lessonProgress.map((l) => ({
        course: l.courseSlug,
        lesson: l.lessonSlug,
        completedAt: iso(l.completedAt),
        completedDate: day(l.completedDate),
      })),
      courseProgress: data.courseProgress.map((c) => ({
        course: c.courseSlug,
        startedAt: iso(c.startedAt),
        quizAttempts: c.quizAttempts,
        bestScore: c.bestScore,
        completedAt: iso(c.completedAt),
      })),
    },
    notificationPrefs: p && {
      enabled: p.enabled,
      morningEnabled: p.morningEnabled,
      morningTime: p.morningTime,
      bodyEnabled: p.bodyEnabled,
      bodyTime: p.bodyTime,
      nightEnabled: p.nightEnabled,
      nightTime: p.nightTime,
      grimoireEnabled: p.grimoireEnabled,
      grimoireTime: p.grimoireTime,
      weekStart: p.weekStart,
      weekEnd: p.weekEnd,
      monthStart: p.monthStart,
      monthEnd: p.monthEnd,
      lastCall: p.lastCall,
    },
    notificationLog: data.notificationLog.map((n) => ({
      kind: n.kind,
      period: n.periodKey,
      title: n.title,
      body: n.body,
      sentAt: iso(n.sentAt),
      readAt: iso(n.readAt),
    })),
    aiContent: data.aiContent.map((a) => ({
      kind: a.kind,
      periodStart: day(a.periodStart),
      locale: a.locale,
      content: a.payload,
      createdAt: iso(a.createdAt),
    })),
  };
}

export type MyglowExport = ReturnType<typeof buildExport>;
