'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { premiumRequestState, requestPremium, type PremiumRequestState } from '@/actions/premium';
import { Button } from '@/components/ui/Button';

/** "Pedir o premium": envia o pedido aos admins e mostra o estado (enviado, à espera ou já activo). */
export function PremiumRequestButton() {
  const t = useTranslations('premium.request');
  const [state, setState] = useState<PremiumRequestState | 'error' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void premiumRequestState()
      .then((s) => alive && s && setState(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (state === 'sent' || state === 'pending' || state === 'premium') {
    return (
      <p className="mg-premium-request__status" role="status">
        {t(state)}
      </p>
    );
  }
  return (
    <div className="mg-premium-request">
      <Button
        loading={busy}
        onClick={async () => {
          setBusy(true);
          const res = await requestPremium().catch(() => null);
          setBusy(false);
          setState(res?.ok ? res.data : 'error');
        }}
      >
        {t('request')}
      </Button>
      {state === 'error' && (
        <p className="mg-premium-request__status" role="alert">
          {t('error')}
        </p>
      )}
    </div>
  );
}
