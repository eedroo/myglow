'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface RotinaSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Botões do topo (Cancelar à esquerda, acção à direita), como as folhas do iOS. */
  cancelLabel: string;
  action?: { label: string; disabled?: boolean; form: string };
  children: ReactNode;
}

/** Folha modal nativa (`<dialog>`) que sobe de baixo no telemóvel. */
export function RotinaSheet({ open, onClose, title, cancelLabel, action, children }: RotinaSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="mg-rotina-sheet" aria-label={title} onClose={onClose} onCancel={onClose}>
      <div className="mg-rotina-sheet__bar">
        <button type="button" className="mg-rotina-sheet__btn" onClick={onClose}>
          {cancelLabel}
        </button>
        <h2 className="mg-rotina-sheet__title">{title}</h2>
        {action ? (
          <button type="submit" form={action.form} className="mg-rotina-sheet__btn mg-rotina-sheet__btn--strong" disabled={action.disabled}>
            {action.label}
          </button>
        ) : (
          <span className="mg-rotina-sheet__btn" aria-hidden="true" />
        )}
      </div>
      <div className="mg-rotina-sheet__body">{open && children}</div>
    </dialog>
  );
}
