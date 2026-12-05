import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameStatus, PowerType, PublicPlayer, QuestionView, RevealView } from './types';

export interface MasterState {
  connected: boolean;
  url: string;
  pin: string | null;
  status: GameStatus | 'IDLE';
  players: PublicPlayer[];
  categoryKeys: string[];
  question: QuestionView | null;
  reveal: RevealView | null;
  error: string | null;
}

const initial: MasterState = {
  connected: false,
  url: '',
  pin: null,
  status: 'IDLE',
  players: [],
  categoryKeys: [],
  question: null,
  reveal: null,
  error: null,
};

export function useMaster() {
  const socketRef = useRef<Socket | null>(null);
  const pinRef = useRef<string | null>(null);
  const [state, setState] = useState<MasterState>(initial);
  const patch = (p: Partial<MasterState>) => setState((s) => ({ ...s, ...p }));

  const createGame = useCallback(
    (url: string, questionCount: number, categoryKeys: string[]) => {
      const socket = io(url, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 800,
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        patch({ connected: true, url, error: null });
        if (pinRef.current) {
          // RE-connexion : on re-synchronise sans recréer de partie
          socket.emit('master:rejoin', { pin: pinRef.current });
          return;
        }
        socket.emit(
          'master:create',
          { questionCount, categoryKeys },
          (res: { pin: string; gameId: string }) => {
            pinRef.current = res.pin;
            patch({ pin: res.pin, status: 'LOBBY', categoryKeys });
          },
        );
      });
      socket.on('connect_error', (e) =>
        patch({ error: 'Connexion impossible : ' + e.message }),
      );
      socket.on('disconnect', () => patch({ connected: false }));

      socket.on('game:state', (st: any) =>
        patch({ status: st.status, players: st.players, categoryKeys: st.categoryKeys }),
      );
      socket.on('game:players', ({ players }: any) => patch({ players }));
      socket.on('game:question', (q: QuestionView) =>
        patch({ status: 'QUESTION', question: q, reveal: null }),
      );
      socket.on('game:reveal', (r: RevealView) =>
        patch({ status: 'REVEAL', reveal: r, players: r.leaderboard }),
      );
      socket.on('game:scoreboard', () => patch({ status: 'SCOREBOARD' }));
      socket.on('game:podium', (p: any) =>
        patch({ status: 'PODIUM', players: p.rows.map((r: any) => r.player) }),
      );
    },
    [],
  );

  // Les actions utilisent le pin courant via une ref (toujours à jour)
  const action = useCallback((event: string, extra: any = {}) => {
    socketRef.current?.emit(event, { pin: pinRef.current, ...extra });
  }, []);

  const setCategories = useCallback(
    (keys: string[]) => {
      patch({ categoryKeys: keys });
      action('master:setCategories', { categoryKeys: keys });
    },
    [action],
  );

  return {
    state,
    createGame,
    setCategories,
    start: () => action('master:start'),
    nextQuestion: () => action('master:nextQuestion'),
    reveal: () => action('master:reveal'),
    showScoreboard: () => action('master:showScoreboard'),
    showPodium: () => action('master:showPodium'),
    grantPower: (ownerId: string, type: PowerType) =>
      action('master:grantPower', { ownerId, type }),
    kickPlayer: (playerId: string) => action('master:kickPlayer', { playerId }),
  };
}

export function useCategories(url: string, trigger: boolean) {
  const [cats, setCats] = useState<any[]>([]);
  useEffect(() => {
    if (!trigger) return;
    const base = url.replace(/\/$/, '');
    fetch(`${base}/api/categories`)
      .then((r) => r.json())
      .then(setCats)
      .catch(() => setCats([]));
  }, [url, trigger]);
  return cats;
}
