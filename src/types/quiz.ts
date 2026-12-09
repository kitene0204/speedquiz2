export interface Participant {
  id: string;
  name: string;
  subtitle: string;
  keywords: string[];
  submittedAt: string;
}

export type RevealMode = 'sequential' | 'all';
export type OrderMode = 'shuffle' | 'chronological';

export interface QuizSettings {
  timerSeconds: number; // 0 means unlimited
  revealMode: RevealMode;
  orderMode: OrderMode;
  showMultipleChoiceByDefault: boolean;
}

export type RoundOutcome = 'correct' | 'pass' | 'unscored';

export interface RoundResult {
  participant: Participant;
  outcome: RoundOutcome;
  revealedCount: number;
  elapsedSeconds: number;
}

export type AppView = 'lobby' | 'join' | 'guide' | 'stage';

export interface ConnectionStatus {
  mode: 'gas' | 'local';
  gasUrl: string;
}
