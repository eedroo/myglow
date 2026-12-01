import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ListChecks } from 'lucide-react';

/** No perfil, só para quem tem o recurso `rotina` (quem chama verifica): a entrada no organizador de rotinas. */
export async function RotinaDoor() {
  const t = await getTranslations('rotina');
  return (
    <Link href="/rotina" className="mg-btn mg-btn--subtle mg-rotina-door">
      <ListChecks size={18} strokeWidth={1.9} aria-hidden="true" />
      {t('doorTitle')}
    </Link>
  );
}
