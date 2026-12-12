import { useEffect, useRef } from 'react';
import type { AnalysisState, PromotionRole } from './analysisState';

const names: Record<PromotionRole, string> = {
  queen: 'Dama',
  rook: 'Torre',
  bishop: 'Alfil',
  knight: 'Caballo',
};

export function PromotionDialog({
  pending,
  onChoose,
  onCancel,
}: {
  pending: AnalysisState['pendingPromotion'];
  onChoose: (role: PromotionRole) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
    else if (!pending && dialog.current?.open) dialog.current.close();
  }, [pending]);
  return (
    <dialog
      className="promotion-dialog"
      ref={dialog}
      aria-labelledby="promotion-heading"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="promotion-heading">Elige la pieza de coronación</h2>
      <p>
        Peón de {pending?.from} a {pending?.to}. La jugada no se confirma hasta
        elegir una pieza.
      </p>
      <div className="promotion-choices">
        {pending?.roles.map((role) => (
          <button type="button" key={role} onClick={() => onChoose(role)}>
            {names[role]}
          </button>
        ))}
      </div>
      <button type="button" onClick={onCancel}>
        Cancelar coronación
      </button>
    </dialog>
  );
}
