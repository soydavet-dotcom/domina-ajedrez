import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import {
  emptyPosition,
  initialPosition,
  placePiece,
  positionFen,
  validatePosition,
} from '../features/editor/position';

describe('FEN y validación del editor', () => {
  it('genera y valida la posición inicial con todos sus metadatos', () => {
    expect(positionFen(initialPosition())).toBe(INITIAL_FEN);
    expect(validatePosition(initialPosition())).toEqual([]);
  });

  it('permite editar un tablero vacío y señala ambos reyes ausentes', () => {
    const position = emptyPosition();
    expect(positionFen(position)).toBe('8/8/8/8/8/8/8/8 w - - 0 1');
    expect(validatePosition(position)).toEqual([
      'Falta el rey blanco.',
      'Falta el rey negro.',
    ]);
  });

  it('permite reyes duplicados en el borrador y los rechaza para análisis', () => {
    const position = placePiece(initialPosition(), 'e4', {
      color: 'white',
      role: 'king',
    });
    expect(validatePosition(position)).toContain('Hay más de un rey blanco.');
    expect(positionFen(position)).toContain('4K3');
  });

  it.each(['a1', 'h8'])(
    'rechaza peones en %s sin promoverlos automáticamente',
    (square) => {
      const position = placePiece(initialPosition(), square, {
        color: 'white',
        role: 'pawn',
      });
      expect(
        validatePosition(position).some((error) =>
          error.includes('peones en posiciones inválidas'),
        ),
      ).toBe(true);
    },
  );

  it('reemplaza y elimina piezas sin modificar la posición anterior', () => {
    const before = initialPosition();
    const replaced = placePiece(before, 'a1', {
      color: 'black',
      role: 'queen',
    });
    expect(replaced.boardFen.endsWith('qNBQKBNR')).toBe(true);
    expect(before.boardFen.endsWith('RNBQKBNR')).toBe(true);
    expect(placePiece(replaced, 'a1', null).boardFen.endsWith('1NBQKBNR')).toBe(
      true,
    );
  });

  it('conserva y denuncia derechos inconsistentes en lugar de borrarlos', () => {
    const position = placePiece(initialPosition(), 'h1', null);
    expect(positionFen(position).split(' ')[2]).toBe('KQkq');
    expect(
      validatePosition(position).some((error) =>
        error.includes('enroque corto de blancas es inconsistente'),
      ),
    ).toBe(true);
    expect(
      validatePosition({
        ...position,
        castling: { ...position.castling, K: false },
      }),
    ).toEqual([]);
  });

  it('los derechos de enroque no exigen que el camino esté libre', () => {
    expect(validatePosition(initialPosition())).toEqual([]);
  });

  it('delega en Chessops la incompatibilidad entre jaque y turno', () => {
    const position = { ...emptyPosition(), boardFen: '4k3/8/8/8/8/8/4R3/4K3' };
    expect(
      validatePosition(position).some((error) =>
        error.includes('jaque es incompatible'),
      ),
    ).toBe(true);
    expect(validatePosition({ ...position, turn: 'black' })).toEqual([]);
  });

  it('acepta la casilla al paso tras un avance doble aunque no haya un capturador', () => {
    const position = {
      ...emptyPosition(),
      boardFen: '4k3/8/8/8/4P3/8/8/4K3',
      turn: 'black' as const,
      epSquare: 'e3',
    };
    expect(validatePosition(position)).toEqual([]);
    expect(positionFen(position)).toBe('4k3/8/8/8/4P3/8/8/4K3 b - e3 0 1');
  });

  it('denuncia casilla al paso incompatible y contador incompatible sin normalizarlos', () => {
    const position = { ...initialPosition(), epSquare: 'e3', halfmoves: 7 };
    const errors = validatePosition(position);
    expect(
      errors.some((error) =>
        error.includes('captura al paso es inconsistente'),
      ),
    ).toBe(true);
    expect(
      errors.some((error) => error.includes('medias jugadas igual a cero')),
    ).toBe(true);
    expect(positionFen(position)).toContain('e3 7 1');
  });

  it('rechaza contadores negativos, fraccionarios o números de jugada cero', () => {
    expect(
      validatePosition({ ...initialPosition(), halfmoves: -1 }).length,
    ).toBeGreaterThan(0);
    expect(
      validatePosition({ ...initialPosition(), halfmoves: 1.5 }).length,
    ).toBeGreaterThan(0);
    expect(
      validatePosition({ ...initialPosition(), fullmoves: 0 }).length,
    ).toBeGreaterThan(0);
  });
});
