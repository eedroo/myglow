'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { setRotinaPlan } from '@/actions/rotina';
import { addDays, compareDates, type DateISO } from '@/lib/dates';
import { daysInRange } from '@/lib/rotina/recurrence';
import type { RotinaItem } from '@/lib/rotina/types';
import { monthOf, monthRange } from '@/lib/weeks';
import { RotinaSheet } from './RotinaSheet';
import { useRotinaLabels } from './useRotinaLabels';

/** Dias que ainda se podem escolher para uma flexível: os do seu período (semana ou mês), de hoje em diante. */
export function planDays(item: Pick<RotinaItem, 'frequency' | 'occurrence'>, today: DateISO): DateISO[] {
  const { year, month } = monthOf(item.occurrence);
  const end = item.frequency === 'WEEKLY' ? addDays(item.occurrence, 6) : monthRange(year, month).to;
  return daysInRange(item.occurrence, end).filter((d) => compareDates(d, today) >= 0);
}

/** Folha "Em que dia?": escolhe um dia do período para a tarefa flexível, ou tira o dia. */
export function RotinaPlanSheet({ item, today, onClose, onError }: { item: RotinaItem | null; today: DateISO; onClose: () => void; onError: (e: string) => void }) {
  const t = useTranslations('rotina');
  const { dayLabel } = useRotinaLabels();
  const [pending, startTransition] = useTransition();

  const choose = (day: DateISO | null) => {
    if (!item) return;
    startTransition(async () => {
      const res = await setRotinaPlan({ taskId: item.taskId, occurrence: item.occurrence, day });
      if (!res.ok) onError(res.error);
      onClose();
    });
  };

  return (
    <RotinaSheet open={item !== null} onClose={onClose} title={t('plan.title')} cancelLabel={t('cancel')}>
      {item && (
        <div className="mg-rotina-plan">
          <p className="mg-rotina-plan__task">{item.title}</p>
          <p className="mg-rotina-form__help">{item.frequency === 'WEEKLY' ? t('plan.hintWeek') : t('plan.hintMonth')}</p>
          <div className="mg-rotina-plan__days">
            {planDays(item, today).map((d) => (
              <button
                key={d}
                type="button"
                disabled={pending}
                aria-pressed={item.planned === d}
                className={item.planned === d ? 'mg-rotina-plan__day mg-rotina-plan__day--on' : 'mg-rotina-plan__day'}
                onClick={() => choose(d)}
              >
                {d === today ? t('today.title') : dayLabel(d)}
              </button>
            ))}
          </div>
          {item.planned && (
            <button type="button" className="mg-rotina-danger" disabled={pending} onClick={() => choose(null)}>
              {t('plan.none')}
            </button>
          )}
        </div>
      )}
    </RotinaSheet>
  );
}
