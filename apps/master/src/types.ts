export type PowerType = 'STEAL_HALF' | 'DOUBLE_POINTS' | 'HIDE_TWO' | 'REDUCE_TIME';

export type GameStatus =
  | 'LOBBY' | 'INTRO' | 'QUESTION' | 'REVEAL' | 'SCOREBOARD' | 'PODIUM' | 'FINISHED';

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  connected: boolean;
}

export interface PublicAnswer { id: string; text: string; position: number; }

export interface QuestionView {
  index: number;
  total: number;
  categoryName: string;
  categoryColor: string;
  text: string;
  type: 'SINGLE' | 'MULTIPLE';
  answers: PublicAnswer[];
  timeLimitSec: number;
}

export interface RevealView {
  index: number;
  correctAnswerIds: string[];
  distribution: Record<string, number>;
  leaderboard: PublicPlayer[];
}

export interface Category {
  id: string;
  key: string;
  name: string;
  color: string;
  icon: string;
  _count?: { questions: number };
}

export const POWERS: { key: PowerType; name: string; icon: string }[] = [
  { key: 'DOUBLE_POINTS', name: 'Double', icon: '✖️2️⃣' },
  { key: 'STEAL_HALF', name: 'Vol', icon: '🥷' },
  { key: 'HIDE_TWO', name: 'Brouillard', icon: '🌫️' },
  { key: 'REDUCE_TIME', name: 'Sablier', icon: '⏳' },
];
