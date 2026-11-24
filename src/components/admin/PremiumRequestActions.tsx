'use client';

import { useState } from 'react';
import { decidePremiumRequest } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

/** Admin: aceitar (dá o premium e avisa a pessoa) ou recusar um pedido de premium. */
export function PremiumRequestActions({ userId }: { userId: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'approved' | 'declined' | 'error'>('idle');
  const decide = async (approve: boolean) => {
    if (!approve && !window.confirm('Recusar este pedido de premium?')) return;
    setState('busy');
    const r = await decidePremiumRequest(userId, approve).catch(() => ({ ok: false as const, error: '' }));
    setState(r.ok ? (approve ? 'approved' : 'declined') : 'error');
  };
  if (state === 'approved') return <span className="mg-admin__note">Aceite. A pessoa foi avisada.</span>;
  if (state === 'declined') return <span className="mg-admin__note">Recusado.</span>;
  return (
    <div className="mg-admin__actions">
      <Button onClick={() => void decide(true)} disabled={state === 'busy'}>
        Aceitar
      </Button>
      <Button variant="ghost" onClick={() => void decide(false)} disabled={state === 'busy'}>
        Recusar
      </Button>
      {state === 'error' && <span className="mg-admin__note">Não foi possível decidir.</span>}
    </div>
  );
}
