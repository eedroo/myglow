import type { ReactNode } from 'react';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { RotinaShell } from '@/components/rotina/RotinaShell';
import { hasRotina } from '@/lib/rotina/server';

/** Rotina: mundo próprio (sem TopBar nem BottomNav do MYGLOW), só com o recurso `rotina`; para os outros não existe. */
export default async function RotinaLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/api/session/end');
  if (!session.user.onboarded) redirect('/onboarding');
  if (!(await hasRotina(session.user.id))) notFound();
  return (
    <>
      <ThemeSync theme={session.user.theme} />
      <RotinaShell>{children}</RotinaShell>
    </>
  );
}
