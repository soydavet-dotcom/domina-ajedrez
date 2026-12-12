import { describe, expect, it } from 'vitest';
import { Chess } from 'chessops/chess';
import { parseFen, INITIAL_FEN, makeFen } from 'chessops/fen';

describe('dependencia Chessops', () => {
  it('valida y conserva la posición inicial', () => {
    const setup = parseFen(INITIAL_FEN).unwrap();
    const position = Chess.fromSetup(setup).unwrap();
    expect(makeFen(position.toSetup())).toBe(INITIAL_FEN);
    expect(position.isCheck()).toBe(false);
  });

  it('rechaza una posición sin reyes', () => {
    const setup = parseFen('8/8/8/8/8/8/8/8 w - - 0 1').unwrap();
    expect(Chess.fromSetup(setup).isErr).toBe(true);
  });
});
