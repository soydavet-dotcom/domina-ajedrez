import { useEffect, useRef } from 'react';
import type { Piece, Role } from 'chessops/types';
import type { EditorTool } from './position';

const roles: { role: Role; label: string }[] = [
  { role: 'king', label: 'Rey' },
  { role: 'queen', label: 'Dama' },
  { role: 'rook', label: 'Torre' },
  { role: 'bishop', label: 'Alfil' },
  { role: 'knight', label: 'Caballo' },
  { role: 'pawn', label: 'Peón' },
];
const pieces = (['white', 'black'] as const).flatMap((color) =>
  roles.map(({ role, label }) => ({
    piece: { color, role },
    label: `${label} ${color === 'white' ? 'blancas' : 'negras'}`,
  })),
);

interface PiecePaletteProps {
  tool: EditorTool;
  onSelect: (tool: EditorTool) => void;
  onDrag: (piece: Piece, event: MouseEvent | TouchEvent) => void;
}

function PieceIcon({ piece }: { piece: Piece }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const icon = document.createElement('piece');
    icon.className = `${piece.color} ${piece.role}`;
    host.current?.replaceChildren(icon);
    return () => icon.remove();
  }, [piece.color, piece.role]);
  return <span className="palette-icon" ref={host} aria-hidden="true" />;
}

export function PiecePalette({ tool, onSelect, onDrag }: PiecePaletteProps) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ onSelect, onDrag });
  latest.current = { onSelect, onDrag };

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const start = (event: MouseEvent | TouchEvent) => {
      if (event instanceof MouseEvent && event.button !== 0) return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>('[data-piece-index]')
          : null;
      const selected = target
        ? pieces[Number(target.dataset.pieceIndex)]
        : undefined;
      if (!selected) return;
      event.preventDefault();
      event.stopPropagation();
      target?.focus({ preventScroll: true });
      latest.current.onSelect(selected.piece);
      latest.current.onDrag(selected.piece, event);
    };
    element.addEventListener('mousedown', start);
    element.addEventListener('touchstart', start, { passive: false });
    return () => {
      element.removeEventListener('mousedown', start);
      element.removeEventListener('touchstart', start);
    };
  }, []);

  return (
    <div
      className="piece-palette cg-wrap cburnett"
      ref={container}
      role="group"
      aria-label="Piezas para colocar"
    >
      {pieces.map(({ piece, label }, index) => (
        <button
          type="button"
          key={`${piece.color}-${piece.role}`}
          data-piece-index={index}
          aria-label={label}
          title={label}
          aria-pressed={
            typeof tool !== 'string' &&
            tool.color === piece.color &&
            tool.role === piece.role
          }
          onClick={() => onSelect(piece)}
        >
          <PieceIcon piece={piece} />
        </button>
      ))}
    </div>
  );
}
