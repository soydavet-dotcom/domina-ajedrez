import { useEffect, useRef, type RefObject } from 'react';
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

export function ChessBoard(props: ChessBoardProps) {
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
      drawable: { enabled: false, visible: false },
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

  return (
    <div
      className="board-host brown cburnett"
      ref={element}
      role="group"
      aria-label={`Tablero de ${editable ? 'edición' : 'análisis'}. ${orientation === 'white' ? 'Blancas' : 'Negras'} abajo.`}
    />
  );
}
