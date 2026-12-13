import { bestArrow } from '../engine/presentation';
import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { Chessground } from '@lichess-org/chessground';
import type { Piece } from 'chessops/types';
import type { EditorPosition, EditorTool } from '../editor/position';
import {
  analysisStatus,
  legalDestinations,
  type AnalysisState,
} from '../analysis/analysisState';
import type { SquareName } from 'chessops/types';
import { makeSquare, parseSquare } from 'chessops/util';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';

export type GroundApi = ReturnType<typeof Chessground>;

interface ChessBoardProps {
  bestMove?: string | null;
  orientation: 'white' | 'black';
  coordinates: boolean;
  position: EditorPosition;
  editable: boolean;
  tool: EditorTool;
  apiRef: RefObject<GroundApi | null>;
  onBoardChange: (boardFen: string) => void;
  onPlace: (key: string, piece: Piece | null) => void;
  analysis: AnalysisState;
  onMove: (from: SquareName, to: SquareName) => void;
}

export const ChessBoard = memo(function ChessBoard(props: ChessBoardProps) {
  const { orientation, coordinates, position, editable, apiRef, analysis } =
    props;
  const element = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const host = element.current;
    if (!host) return;
    let alive = true;
    const current = latest.current;
    const api = Chessground(host, {
      fen: current.position.boardFen,
      orientation: current.orientation,
      coordinates: current.coordinates,
      viewOnly: false,
      autoCastle: false,
      disableContextMenu: true,
      animation: { enabled: false },
      drawable: { enabled: false, visible: true },
      premovable: { enabled: false },
      movable: {
        free: true,
        color: current.editable ? 'both' : undefined,
        showDests: false,
        rookCastle: false,
        events: {
          after: (from, to) => {
            if (!alive || latest.current.editable) return;
            api.set({
              movable: { color: undefined, dests: new Map() },
              draggable: { enabled: false },
            });
            const origin = parseSquare(from);
            const target = parseSquare(to);
            if (origin !== undefined && target !== undefined)
              latest.current.onMove(makeSquare(origin), makeSquare(target));
          },
        },
      },
      draggable: { enabled: current.editable, deleteOnDropOff: true },
      selectable: { enabled: current.editable },
      events: {
        change: () => {
          if (alive && latest.current.editable)
            latest.current.onBoardChange(api.getFen());
        },
      },
    });
    current.apiRef.current = api;

    const editSquare = (event: MouseEvent | TouchEvent) => {
      const { editable: enabled, tool, onPlace } = latest.current;
      if (!enabled) return;
      const erase = event instanceof MouseEvent && event.button === 2;
      if (event instanceof MouseEvent && event.button !== 0 && !erase) return;
      if (tool === 'move' && !erase) return;
      const point = 'touches' in event ? event.touches[0] : event;
      if (!point) return;
      const key = api.getKeyAtDomPos([point.clientX, point.clientY]);
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      api.cancelMove();
      onPlace(
        key,
        erase || tool === 'erase'
          ? null
          : typeof tool === 'string'
            ? null
            : tool,
      );
    };
    host.addEventListener('mousedown', editSquare, true);
    host.addEventListener('touchstart', editSquare, {
      capture: true,
      passive: false,
    });
    return () => {
      alive = false;
      host.removeEventListener('mousedown', editSquare, true);
      host.removeEventListener('touchstart', editSquare, true);
      api.destroy();
      current.apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    const locked =
      !editable &&
      (analysisStatus(analysis).terminal || Boolean(analysis.pendingPromotion));
    apiRef.current?.set({
      fen: position.boardFen,
      turnColor: position.turn,
      check: !editable && analysis.nodes[analysis.cursor].chess.isCheck(),
      lastMove: editable ? undefined : analysis.nodes[analysis.cursor].lastMove,
      movable: {
        free: editable,
        color: editable ? 'both' : locked ? undefined : position.turn,
        dests: editable ? new Map() : legalDestinations(analysis),
        showDests: !editable,
        rookCastle: false,
      },
      draggable: { enabled: !locked, deleteOnDropOff: editable },
      selectable: { enabled: !locked },
    });
    apiRef.current?.cancelMove();
  }, [apiRef, position.boardFen, position.turn, editable, analysis]);

  useEffect(() => {
    apiRef.current?.set({ orientation, coordinates });
    apiRef.current?.redrawAll();
  }, [apiRef, orientation, coordinates]);

  useEffect(() => {
    apiRef.current?.setAutoShapes(
      editable
        ? []
        : bestArrow(analysis.nodes[analysis.cursor].chess, props.bestMove),
    );
  }, [apiRef, editable, analysis, props.bestMove, orientation]);

  const cursor = useRef<SquareName>('a1');
  const keyboardFocus = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  const announce = (square: SquareName) => {
    const piece = apiRef.current?.state.pieces.get(square);
    const roles = {
      pawn: 'peón',
      knight: 'caballo',
      bishop: 'alfil',
      rook: 'torre',
      queen: 'dama',
      king: 'rey',
    };
    setAnnouncement(
      `${square}: ${piece ? `${roles[piece.role]} ${piece.color === 'white' ? 'blanco' : 'negro'}` : 'vacía'}.`,
    );
    apiRef.current?.setShapes([{ orig: square, brush: 'blue' }]);
  };
  useEffect(() => {
    if (keyboardFocus.current) announce(cursor.current);
  }, [position.boardFen]);
  return (
    <>
      <div
        className="board-host brown cburnett"
        ref={element}
        role="group"
        tabIndex={0}
        aria-describedby="board-keyboard-help"
        aria-label={`Tablero de ${editable ? 'edición' : 'análisis'}. ${orientation === 'white' ? 'Blancas' : 'Negras'} abajo.`}
        onFocus={() => {
          keyboardFocus.current = true;
          announce(cursor.current);
        }}
        onBlur={() => {
          keyboardFocus.current = false;
          apiRef.current?.setShapes([]);
          apiRef.current?.cancelMove();
        }}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.altKey || event.metaKey) return;
          const index = parseSquare(cursor.current)!;
          let file = index % 8,
            rank = Math.floor(index / 8);
          const direction = orientation === 'white' ? 1 : -1;
          if (event.key === 'ArrowRight') file += direction;
          else if (event.key === 'ArrowLeft') file -= direction;
          else if (event.key === 'ArrowUp') rank += direction;
          else if (event.key === 'ArrowDown') rank -= direction;
          else if (event.key === 'Home') {
            file = 0;
            rank = 0;
          } else if (event.key === 'Escape') {
            apiRef.current?.cancelMove();
            setAnnouncement('Selección cancelada.');
            event.preventDefault();
            return;
          } else if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            if (editable) props.onPlace(cursor.current, null);
            return;
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (editable && props.tool !== 'move')
              props.onPlace(
                cursor.current,
                typeof props.tool === 'object' ? props.tool : null,
              );
            else apiRef.current?.selectSquare(cursor.current);
            announce(cursor.current);
            return;
          } else return;
          event.preventDefault();
          cursor.current = makeSquare(
            Math.max(0, Math.min(7, rank)) * 8 + Math.max(0, Math.min(7, file)),
          );
          announce(cursor.current);
        }}
      />
      <p id="board-keyboard-help" className="sr-only">
        Teclado: flechas para recorrer casillas; Inicio para a1; Enter o espacio
        para seleccionar y mover. En Editor, Enter coloca la pieza elegida y
        Suprimir elimina. Escape cancela; Tab sale del tablero.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  );
});
