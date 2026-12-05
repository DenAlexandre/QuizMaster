import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameStatus, PowerType, PublicPlayer, QuestionView, RevealView } from './types';

export interface GameState {
  connected: boolean;
  status: GameStatus | 'DISCONNECTED';
  playerId: string | null;
  error: string | null;
  players: PublicPlayer[];
  question: QuestionView | null;
  remainingSec: number;
  answerLocked: boolean;
  answered: boolean;
  lastAnswerIds: string[];
  reveal: RevealView | null;
  lastPowerHit: { type: PowerType; byNickname: string } | null;
  chosenPower: PowerType | null;
}

const initial: GameState = {
  connected: false,
  status: 'DISCONNECTED',
  playerId: null,
  error: null,
  players: [],
  question: null,
  remainingSec: 0,
  answerLocked: false,
  answered: false,
  lastAnswerIds: [],
  reveal: null,
  lastPowerHit: null,
  chosenPower: null,
};

export function useGame() {
  const socketRef = useRef<Socket | null>(null);
  const pinRef = useRef<string>('');
  const playerIdRef = useRef<string | null>(null);
  const [state, setState] = useState<GameState>(initial);
  const patch = (p: Partial<GameState>) => setState((s) => ({ ...s, ...p }));

  const connect = useCallback(
    (url: string, pin: string, nickname: string, avatar: string) => {
      pinRef.current = pin;
      // reconnexion auto (coupure réseau, mise en veille…)
      const socket = io(url, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 800,
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        patch({ connected: true, error: null });
        if (playerIdRef.current) {
          // RE-connexion : on réassocie le joueur existant (sans recréer)
          socket.emit('player:rejoin', {
            pin,
            playerId: playerIdRef.current,
          });
          return;
        }
        socket.emit(
          'player:join',
          { pin, nickname, avatar },
          (res: { playerId: string } | { error: string }) => {
            if ('error' in res) {
              patch({ error: res.error });
              socket.disconnect();
            } else {
              playerIdRef.current = res.playerId;
              patch({ playerId: res.playerId, status: 'LOBBY' });
            }
          },
        );
      });

      socket.on('connect_error', (e) =>
        patch({ error: 'Connexion impossible : ' + e.message }),
      );
      socket.on('disconnect', () => patch({ connected: false }));

      socket.on('game:state', (st: any) =>
        patch({ status: st.status, players: st.players }),
      );
      socket.on('game:players', ({ players }: any) => patch({ players }));

      socket.on('game:question', (q: QuestionView) =>
        patch({
          status: 'QUESTION',
          question: q,
          remainingSec: q.effectiveTimeSec ?? q.timeLimitSec,
          answerLocked: false,
          answered: false,
          lastAnswerIds: [],
          reveal: null,
          lastPowerHit: null,
        }),
      );
      socket.on('game:tick', ({ remainingSec }: any) => patch({ remainingSec }));
      socket.on('game:lockAnswers', () => patch({ answerLocked: true }));
      socket.on('game:reveal', (r: RevealView) =>
        patch({ status: 'REVEAL', reveal: r, chosenPower: null }),
      );
      socket.on('game:scoreboard', () => patch({ status: 'SCOREBOARD' }));
      socket.on('game:podium', (p: any) =>
        patch({ status: 'PODIUM', players: p.rows.map((r: any) => r.player) }),
      );
      socket.on('player:powerHit', (hit: any) => patch({ lastPowerHit: hit }));
      socket.on('player:powerAck', (ack: any) => {
        if (!ack.ok) patch({ error: ack.message ?? 'Pouvoir refusé', chosenPower: null });
      });
    },
    [],
  );

  const choosePower = useCallback(
    (type: PowerType, targetId?: string) => {
      const s = socketRef.current;
      if (!s || !state.playerId) return;
      s.emit('player:choosePower', {
        pin: pinRef.current,
        playerId: state.playerId,
        type,
        targetId,
      });
      patch({ chosenPower: type });
    },
    [state.playerId],
  );

  const submitAnswer = useCallback(
    (answerIds: string[]) => {
      const s = socketRef.current;
      if (!s || !state.playerId) return;
      s.emit('player:answer', {
        pin: pinRef.current,
        playerId: state.playerId,
        answerIds,
      });
      patch({ answered: true, lastAnswerIds: answerIds });
    },
    [state.playerId],
  );

  const clearError = useCallback(() => patch({ error: null }), []);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  return { state, connect, choosePower, submitAnswer, clearError };
}
