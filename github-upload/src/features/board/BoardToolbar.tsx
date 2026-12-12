interface BoardToolbarProps {
  coordinates: boolean;
  onFlip: () => void;
  onToggleCoordinates: () => void;
}

export function BoardToolbar({
  coordinates,
  onFlip,
  onToggleCoordinates,
}: BoardToolbarProps) {
  return (
    <div
      className="board-toolbar"
      role="group"
      aria-label="Herramientas del tablero"
    >
      <button
        type="button"
        onClick={onFlip}
        title="Cambiar orientación del tablero"
      >
        Girar tablero
      </button>
      <button
        type="button"
        aria-pressed={coordinates}
        onClick={onToggleCoordinates}
      >
        Coordenadas
      </button>
    </div>
  );
}
