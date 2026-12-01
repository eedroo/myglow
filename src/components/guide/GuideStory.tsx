'use client';

import { useCallback, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { SlidePlayer, type Slide } from '@/components/slides/SlidePlayer';
import { RecapDelta } from '@/components/recap/RecapDelta';
import { RecapCountUp } from '@/components/recap/RecapCountUp';
import { PROJECT_ICONS } from '@/lib/icons';
import type { AppLocale } from '@/i18n/locales';
import type { GuideNumbers } from '@/lib/guide/input';
import { guideNumberRows } from '@/lib/guide/numbers';
import type { GuideReportPayload } from '@/lib/guide/schema';

interface GuideStoryProps {
  kind: 'WEEK' | 'MONTH';
  report: GuideReportPayload;
  numbers: { current: GuideNumbers; previous: GuideNumbers } | null;
  locale: AppLocale;
  /** Cabeçalho do período (ex.: "Semana 3–9 nov."). */
  eyebrow: string;
  /** Endereço da mesma leitura em texto (`?view=text`); fechar vai para lá. */
  textHref: string;
  /** Fim: "Esta leitura ajudou?" e planear o período seguinte (vêm do servidor). */
  feedback: ReactNode;
  nextPlan: ReactNode;
}

/** Texto revelado palavra a palavra (o leitor de ecrã lê a frase inteira). */
function Words({ text, className }: { text: string; className: string }) {
  return (
    <p className={className} aria-label={text}>
      {text.split(/\s+/).map((w, i) => (
        // Atraso em cascata: ajuste pontual por palavra.
        <span key={i} className="mg-guide-story__word" style={{ ['--i' as string]: i }} aria-hidden="true">
          {w}{' '}
        </span>
      ))}
    </p>
  );
}

/**
 * O Guia em slides (N4): cenas com entrada desfocada e em escala, revelação em cascata e uma aurora de fundo
 * que muda de lugar a cada slide. Toque, deslizar e teclado do `SlidePlayer`; sem avanço automático.
 */
export function GuideStory({ kind, report, numbers, locale, eyebrow, textHref, feedback, nextPlan }: GuideStoryProps) {
  const t = useTranslations('guide');
  const tp = useTranslations('projects.areas');
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const close = useCallback(() => router.push(textHref), [router, textHref]);
  const period = kind === 'WEEK' ? 'week' : 'month';
  const name = t('name');

  const scene = (id: string, title: string, body: ReactNode, eyebrowText?: string): Slide => ({
    id,
    interactive: false,
    title,
    content: (
      <section className={`mg-guide-story__scene mg-guide-story__scene--${id}`}>
        {eyebrowText && <span className="mg-guide-story__eyebrow">{eyebrowText}</span>}
        <h2 className="mg-guide-story__title">{title}</h2>
        {body}
      </section>
    ),
  });

  const items = (list: { title: string; detail: string }[]) => (
    <ul className="mg-guide-story__list">
      {list.map((x) => (
        <li key={x.title} className="mg-guide-story__item">
          <h3 className="mg-guide-story__item-title">{x.title}</h3>
          <p className="mg-guide-story__item-text">{x.detail}</p>
        </li>
      ))}
    </ul>
  );

  const slides: Slide[] = [
    {
      id: 'opening',
      interactive: false,
      title: name,
      content: (
        <section className="mg-guide-story__scene mg-guide-story__scene--opening">
          <span className="mg-guide-story__eyebrow">{eyebrow}</span>
          <h2 className="mg-guide-story__title mg-guide-story__title--hero">{name}</h2>
          <Words text={report.opening} className="mg-guide-story__words" />
        </section>
      ),
    },
  ];

  if (numbers) {
    const rows = guideNumberRows(numbers.current, numbers.previous);
    if (rows.length) {
      slides.push(
        scene(
          'numbers',
          t(`story.numbers.${period}`),
          <ul className="mg-guide-story__list mg-guide-story__list--rows">
            {rows.map((r) => (
              <li key={r.key} className="mg-guide-story__row">
                <span className="mg-guide-story__row-label">{t(`story.rows.${r.key}`)}</span>
                <span className="mg-guide-story__row-nums">
                  <span className="mg-guide-story__value">
                    {r.decimals ? (
                      new Intl.NumberFormat(locale, { maximumFractionDigits: r.decimals }).format(r.current ?? 0)
                    ) : r.of ? (
                      t('story.count', { done: r.current ?? 0, of: r.of })
                    ) : (
                      <RecapCountUp value={r.current ?? 0} locale={locale} />
                    )}
                  </span>
                  <RecapDelta current={r.current} prev={r.prev} kind={kind} locale={locale} decimals={r.decimals ?? 0} />
                </span>
              </li>
            ))}
          </ul>,
        ),
      );
    }
  }

  if (report.comparison) {
    slides.push(scene('comparison', t(`report.comparison.${period}`), <Words text={report.comparison} className="mg-guide-story__words mg-guide-story__words--sm" />));
  }
  slides.push(scene('continue', t('report.continue'), items(report.continue)));
  slides.push(scene('improve', t('report.improve'), items(report.improve)));
  if (report.patterns.length) {
    slides.push(
      scene(
        'patterns',
        t('report.patterns'),
        <ul className="mg-guide-story__list">
          {report.patterns.map((x) => (
            <li key={x.text} className="mg-guide-story__item">
              <p className="mg-guide-story__item-text">{x.text}</p>
            </li>
          ))}
        </ul>,
      ),
    );
  }
  if (report.areas.length) {
    slides.push(
      scene(
        'areas',
        t('report.areas'),
        <ul className="mg-guide-story__list">
          {report.areas.map((a) => (
            <li key={a.area} className="mg-guide-story__item">
              <span className="mg-guide-story__area">
                <MagicIcon name={PROJECT_ICONS[a.area]} size="sm" decorative />
                <span className="mg-guide-story__item-title">{tp(a.area)}</span>
                <span className="mg-guide-story__status">{t(`report.status.${a.status}`)}</span>
              </span>
              <p className="mg-guide-story__item-text">{a.observed}</p>
            </li>
          ))}
        </ul>,
      ),
    );
  }
  if (report.next?.length) {
    slides.push(
      scene(
        'next',
        t(`report.next.${period}`),
        <ol className="mg-guide-story__list">
          {report.next.map((n) => (
            <li key={n.title} className="mg-guide-story__item mg-guide-story__item--target">
              <span className="mg-guide-story__target">{n.target}</span>
              <h3 className="mg-guide-story__item-title">{n.title}</h3>
              <p className="mg-guide-story__item-text">{n.why}</p>
            </li>
          ))}
        </ol>,
      ),
    );
  }
  slides.push(
    scene(
      'focuses',
      t('report.focuses'),
      <ol className="mg-guide-story__list">
        {report.focuses.map((f, i) => (
          <li key={f.title} className="mg-guide-story__item mg-guide-story__item--focus">
            <span className="mg-guide-story__number" aria-hidden="true">{i + 1}</span>
            <h3 className="mg-guide-story__item-title">{f.title}</h3>
            <p className="mg-guide-story__item-text">{f.why}</p>
            <p className="mg-guide-story__item-text">{t('report.action', { action: f.action })}</p>
          </li>
        ))}
      </ol>,
    ),
  );
  slides.push({
    id: 'end',
    interactive: false,
    title: t('story.closing'),
    content: (
      <section className="mg-guide-story__scene mg-guide-story__scene--end">
        <Words text={report.encouragement} className="mg-guide-story__words" />
        <div className="mg-guide-story__end">
          {feedback}
          {nextPlan}
          <Link href={textHref} className="mg-guide-story__text-link">
            {t('story.textView')}
          </Link>
        </div>
      </section>
    ),
  });

  return (
    <SlidePlayer
      theme="guide"
      className={`mg-guide-story mg-guide-story--at-${index % 4}`}
      label={t('story.label', { name })}
      closeLabel={t('story.close')}
      labels={{ prev: t('story.prev'), next: t('story.next'), back: t('story.prev'), skip: t('story.next'), continue: t('story.next') }}
      index={index}
      onIndexChange={setIndex}
      onClose={close}
      slides={slides}
      backdrop={
        <div className="mg-guide-story__aurora" aria-hidden="true">
          <span className="mg-guide-story__blob mg-guide-story__blob--a" />
          <span className="mg-guide-story__blob mg-guide-story__blob--b" />
          <span className="mg-guide-story__blob mg-guide-story__blob--c" />
        </div>
      }
    />
  );
}
