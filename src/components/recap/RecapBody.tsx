'use client';

import { useTranslations } from 'next-intl';
import { MagicIcon } from '@/components/ui/MagicIcon';
import type { MagicIconName } from '@/lib/icons';
import type { RecapSlideProps } from './RecapSlideView';
import { RecapDelta } from './RecapDelta';

/** Água, alongamento e treino, cada um comparado com o período anterior. */
export function RecapBody({ slide, kind, locale }: RecapSlideProps<'body'>) {
  const t = useTranslations('recap.body');
  const rows: { key: 'water' | 'stretch' | 'workout'; icon: MagicIconName; done: number }[] = [
    { key: 'water', icon: 'water-drop', done: slide.water.done },
    { key: 'stretch', icon: 'stretch', done: slide.stretch.done },
    { key: 'workout', icon: 'dumbbell', done: slide.workout.done },
  ];
  return (
    <div className="mg-recap-body">
      <h2 className="mg-recap-slide__title">{t('title')}</h2>
      <ul className="mg-recap-list">
        {rows
          .filter((r) => r.done > 0 || (slide.prev?.[r.key] ?? 0) > 0)
          .map((r) => (
            <li key={r.key} className="mg-recap-list__item">
              <MagicIcon name={r.icon} size="md" decorative />
              <span className="mg-recap-list__label">{t(r.key)}</span>
              <span className="mg-recap-list__nums">
                <span className="mg-recap-list__value">{t('days', { n: r.done })}</span>
                <RecapDelta current={r.done} prev={slide.prev?.[r.key]} kind={kind} locale={locale} />
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
