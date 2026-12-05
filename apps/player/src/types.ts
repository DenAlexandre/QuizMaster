// Types partagés côté app Joueur (miroir des contrats backend)

export type PowerType = 'STEAL_HALF' | 'DOUBLE_POINTS' | 'HIDE_TWO' | 'REDUCE_TIME';

export type GameStatus =
  | 'LOBBY'
  | 'INTRO'
  | 'QUESTION'
  | 'REVEAL'
  | 'SCOREBOARD'
  | 'PODIUM'
  | 'FINISHED';

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  connected: boolean;
}

export interface PublicAnswer {
  id: string;
  text: string;
  position: number;
}

export interface QuestionView {
  index: number;
  total: number;
  categoryName: string;
  categoryColor: string;
  text: string;
  type: 'SINGLE' | 'MULTIPLE';
  mediaUrl?: string;
  answers: PublicAnswer[];
  timeLimitSec: number;
  hiddenAnswerIds?: string[];
  effectiveTimeSec?: number;
}

export interface RevealView {
  index: number;
  correctAnswerIds: string[];
  distribution: Record<string, number>;
  leaderboard: PublicPlayer[];
}

export interface PowerDef {
  key: PowerType;
  name: string;
  description: string;
  icon: string;
  needsTarget: boolean;
}

export const POWERS: PowerDef[] = [
  { key: 'DOUBLE_POINTS', name: 'Double', description: 'Tes points ×2 sur cette question', icon: '✖️2️⃣', needsTarget: false },
  { key: 'STEAL_HALF', name: 'Vol', description: 'Vole la moitié des points d’un joueur', icon: '🥷', needsTarget: true },
  { key: 'HIDE_TWO', name: 'Brouillard', description: 'Cache 2 réponses à un joueur', icon: '🌫️', needsTarget: true },
  { key: 'REDUCE_TIME', name: 'Sablier', description: 'Réduit son temps à 5 s', icon: '⏳', needsTarget: true },
];
