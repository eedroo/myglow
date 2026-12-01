import type { ReactNode } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ChevronLeft } from 'lucide-react';
import { RotinaNav } from './RotinaNav';

/** O "mundo" da Rotina: fundo agrupado, voltar ao MYGLOW no topo e navegação própria em baixo. */
export async function RotinaShell({ children }: { children: ReactNode }) {
  const t = await getTranslations('rotina');
  return (
    <div className="mg-rotina">
      <a href="#main" className="mg-visually-hidden">
        {t('skip')}
      </a>
      <header className="mg-rotina__top">
        <Link href="/today" className="mg-rotina__back">
          <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
          {t('backToApp')}
        </Link>
      </header>
      <main id="main" className="mg-rotina__main">
        {children}
      </main>
      <RotinaNav
        label={t('nav.label')}
        labels={{ today: t('nav.today'), week: t('nav.week'), month: t('nav.month'), lists: t('nav.lists') }}
      />
    </div>
  );
}
