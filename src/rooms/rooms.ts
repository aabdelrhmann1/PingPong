import { Router, type Request, type Response } from 'express';
import type { BallState, PaddleState, ScoringSide } from '../../game/ball.ts';

export interface RoomGameState {
  paddles: {
    left: PaddleState;
    right: PaddleState;
  };
  ball: BallState;
  scores: {
    left: number;
    right: number;
  };
  inputs: {
    left: -1 | 0 | 1;
    right: -1 | 0 | 1;
  };
  running: boolean;
  winner: ScoringSide | null;
}

export interface RoomState {
  sockets: Set<string>;
  sides: Set<'left' | 'right'>;
  game: RoomGameState | null;
}

export const rooms = new Map<string, RoomState>();

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  const availableRooms = Array.from(rooms.entries())
    .filter(([, room]) => room.sockets.size < 2)
    .map(([name, room]) => ({
      name,
      players: room.sockets.size,
      capacity: 2,
      availableSpots: 2 - room.sockets.size,
    }));

  res.json(availableRooms);
});

export default router;