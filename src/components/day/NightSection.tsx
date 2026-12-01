'use client';

import { useTranslations } from 'next-intl';
import { CheckTile } from '@/components/ui/CheckTile';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { DailyEntryData, DailyField } from '@/types/daily';
import { GuidedSectionButton } from '@/components/guided/GuidedSectionButton';
import { RitualEntry } from '@/components/rituals/RitualEntry';

interface NightSectionProps {
  data: DailyEntryData;
  setField: <K extends DailyField>(key: K, value: DailyEntryData[K]) => void;
  onTextBlur: () => void;
  current: boolean;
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

export function NightSection({ data, setField, onTextBlur, current, guidedBase, showBanish = true, showRitual = true, embedded = false, ritualDate = null }: NightSectionProps) {
  const t = useTranslations('day');
  return (
    <section className={current ? 'mg-period mg-period--night mg-period--current' : 'mg-period mg-period--night'}>
      {!embedded && (
        <SectionHeader
          title={t('night.title')}
          icon="moon-crescent"
          action={guidedBase ? <GuidedSectionButton href={`${guidedBase}/night`} label={t('guidedNight')} /> : undefined}
        />
      )}
      {showBanish && (
      <CheckTile
        icon="feather"
        label={t('night.banish')}
        withText
        text={data.nightBanishName}
        textLabel={t('night.banishName')}
        textPlaceholder={t('night.banishPlaceholder')}
        textMaxLength={80}
        onTextChange={(v) => setField('nightBanishName', v)}
        onTextBlur={onTextBlur}
        checked={data.nightBanishDone}
        checkLabel={t('done')}
        onCheckedChange={(v) => setField('nightBanishDone', v)}
      />
      )}
      {showRitual && (
        <>
          <CheckTile
            icon="crystal-ball"
            label={t('night.ritual')}
            checked={data.nightRitualDone}
            checkLabel={t('done')}
            onCheckedChange={(v) => setField('nightRitualDone', v)}
          />
          {ritualDate && <RitualEntry date={ritualDate} slot="night" />}
        </>
      )}
    </section>
  );
}
