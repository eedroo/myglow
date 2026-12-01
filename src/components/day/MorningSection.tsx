'use client';

import { useTranslations } from 'next-intl';
import { CheckTile } from '@/components/ui/CheckTile';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { DailyEntryData, DailyField } from '@/types/daily';
import { GuidedSectionButton } from '@/components/guided/GuidedSectionButton';
import { RitualEntry } from '@/components/rituals/RitualEntry';

interface MorningSectionProps {
  data: DailyEntryData;
  setField: <K extends DailyField>(key: K, value: DailyEntryData[K]) => void;
  onTextBlur: () => void;
  sleepGoalMinutes: number;
  current: boolean;
  /** Banimento sugerido pela leitura do dia (placeholder). */
  banishSuggestion?: string;
  /** F9: sono só com consentimento de bem-estar. */
  showSleep?: boolean;
  /** F18: base das rotas do modo guiado deste dia (só hoje e ontem). */
  guidedBase?: string | null;
  /** F19: banimento e ritual só depois de desbloqueados na jornada. */
  showBanish?: boolean;
  showRitual?: boolean;
  /** Dentro da secção recolhível do Hoje: sem cabeçalho próprio (o título e o passo a passo estão na secção). */
  embedded?: boolean;
  /** N5: dia em que o ritual pode ser feito em follow along (hoje e ontem). */
  ritualDate?: string | null;
}

export function MorningSection({
  data,
  setField,
  onTextBlur,
  sleepGoalMinutes,
  current,
  banishSuggestion,
  showSleep = true,
  guidedBase,
  showBanish = true,
  showRitual = true,
  embedded = false,
  ritualDate = null,
}: MorningSectionProps) {
  const t = useTranslations('day');
  return (
    <section className={current ? 'mg-period mg-period--morning mg-period--current' : 'mg-period mg-period--morning'}>
      {!embedded && (
        <SectionHeader
          title={t('morning.title')}
          icon="sun"
          action={guidedBase ? <GuidedSectionButton href={`${guidedBase}/morning`} label={t('guidedMorning')} /> : undefined}
        />
      )}
      {showBanish && (
      <CheckTile
        icon="tea-cup"
        tour="morning-banish"
        label={t('morning.banish')}
        withText
        text={data.morningBanishName}
        textLabel={t('morning.banishName')}
        textPlaceholder={banishSuggestion || t('morning.banishPlaceholder')}
        textMaxLength={80}
        onTextChange={(v) => setField('morningBanishName', v)}
        onTextBlur={onTextBlur}
        checked={data.morningBanishDone}
        checkLabel={t('done')}
        onCheckedChange={(v) => setField('morningBanishDone', v)}
      />
      )}
      {showRitual && (
        <>
          <CheckTile
            icon="lotus"
            label={t('morning.ritual')}
            checked={data.morningRitualDone}
            checkLabel={t('done')}
            onCheckedChange={(v) => setField('morningRitualDone', v)}
          />
          {ritualDate && <RitualEntry date={ritualDate} slot="morning" />}
        </>
      )}
      {showSleep && (
        <CheckTile
          icon="bed"
          label={t('morning.sleep', { hours: sleepGoalMinutes / 60 })}
          checked={data.sleepGoalMet}
          checkLabel={t('done')}
          onCheckedChange={(v) => setField('sleepGoalMet', v)}
        />
      )}
    </section>
  );
}
