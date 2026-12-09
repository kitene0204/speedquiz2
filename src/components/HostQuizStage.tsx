import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  ListChecks,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  Participant,
  QuizSettings,
  RoundOutcome,
  RoundResult,
} from '../types/quiz';
import { soundFx } from '../utils/sound';

interface HostQuizStageProps {
  participants: Participant[];
  settings: QuizSettings;
  onExit: () => void;
}

type StagePhase = 'PLAYING' | 'REVEALED' | 'SUMMARY';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildChoiceOptions(
  all: Participant[],
  current: Participant
): Participant[] {
  const others = shuffleArray(all.filter((p) => p.id !== current.id)).slice(
    0,
    3
  );
  return shuffleArray([current, ...others]);
}

export function HostQuizStage({
  participants,
  settings,
  onExit,
}: HostQuizStageProps) {
  const [deck, setDeck] = useState<Participant[]>(() =>
    settings.orderMode === 'shuffle'
      ? shuffleArray(participants)
      : [...participants]
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<StagePhase>('PLAYING');
  const [revealedCount, setRevealedCount] = useState(() => {
    const first = deck[0];
    if (!first) return 0;
    return settings.revealMode === 'all' ? first.keywords.length : 1;
  });

  const [timeLeft, setTimeLeft] = useState(settings.timerSeconds);
  const [timerRunning, setTimerRunning] = useState(settings.timerSeconds > 0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [showChoices, setShowChoices] = useState(
    settings.showMultipleChoiceByDefault
  );
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [wrongChoiceIds, setWrongChoiceIds] = useState<string[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [results, setResults] = useState<RoundResult[]>([]);

  const currentParticipant = deck[currentIndex];
  const lastTickSecondRef = useRef<number | null>(null);

  const choices = useMemo(() => {
    if (!currentParticipant) return [];
    return buildChoiceOptions(participants, currentParticipant);
  }, [participants, currentParticipant]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundFx.enabled = next;
      return next;
    });
  };

  useEffect(() => {
    if (phase !== 'PLAYING' || !timerRunning) return;

    const interval = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);

      if (settings.timerSeconds > 0) {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            soundFx.playTimeUp();
            return 0;
          }
          const next = prev - 1;
          if (next <= 5 && lastTickSecondRef.current !== next) {
            lastTickSecondRef.current = next;
            soundFx.playTick(next <= 3);
          }
          return next;
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, timerRunning, settings.timerSeconds]);

  const loadRound = useCallback(
    (nextIndex: number, targetDeck: Participant[]) => {
      const nextPerson = targetDeck[nextIndex];
      if (!nextPerson) {
        setPhase('SUMMARY');
        return;
      }
      setCurrentIndex(nextIndex);
      setPhase('PLAYING');
      setRevealedCount(
        settings.revealMode === 'all' ? nextPerson.keywords.length : 1
      );
      setTimeLeft(settings.timerSeconds);
      setTimerRunning(settings.timerSeconds > 0);
      setElapsedSeconds(0);
      setShowChoices(settings.showMultipleChoiceByDefault);
      setSelectedChoiceId(null);
      setWrongChoiceIds([]);
      lastTickSecondRef.current = null;
      soundFx.playCardReveal(0);
    },
    [settings]
  );

  const handleRevealNextKeyword = useCallback(() => {
    if (!currentParticipant || phase !== 'PLAYING') return;
    if (revealedCount < currentParticipant.keywords.length) {
      soundFx.playCardReveal(revealedCount);
      setRevealedCount((c) => c + 1);
    } else {
      setPhase('REVEALED');
      setTimerRunning(false);
      soundFx.playRevealAnswer();
    }
  }, [currentParticipant, phase, revealedCount]);

  const handleRevealAnswerNow = useCallback(() => {
    if (!currentParticipant || phase !== 'PLAYING') return;
    setRevealedCount(currentParticipant.keywords.length);
    setPhase('REVEALED');
    setTimerRunning(false);
    soundFx.playRevealAnswer();
  }, [currentParticipant, phase]);

  const handleRecordAndAdvance = useCallback(
    (outcome: RoundOutcome) => {
      if (!currentParticipant) return;
      if (outcome === 'correct') {
        soundFx.playCorrect();
      } else if (outcome === 'pass') {
        soundFx.playPass();
      }

      const entry: RoundResult = {
        participant: currentParticipant,
        outcome,
        revealedCount,
        elapsedSeconds,
      };

      setResults((prev) => {
        const filtered = prev.filter(
          (r) => r.participant.id !== currentParticipant.id
        );
        return [...filtered, entry];
      });

      if (currentIndex + 1 >= deck.length) {
        setPhase('SUMMARY');
      } else {
        loadRound(currentIndex + 1, deck);
      }
    },
    [
      currentParticipant,
      revealedCount,
      elapsedSeconds,
      currentIndex,
      deck,
      loadRound,
    ]
  );

  const handleChoiceClick = (choice: Participant) => {
    if (!currentParticipant || phase !== 'PLAYING') return;
    setSelectedChoiceId(choice.id);
    if (choice.id === currentParticipant.id) {
      handleRevealAnswerNow();
    } else {
      soundFx.playPass();
      setWrongChoiceIds((prev) =>
        prev.includes(choice.id) ? prev : [...prev, choice.id]
      );
    }
  };

  const handleRestartGame = () => {
    const freshDeck =
      settings.orderMode === 'shuffle'
        ? shuffleArray(participants)
        : [...participants];
    setDeck(freshDeck);
    setResults([]);
    loadRound(0, freshDeck);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (phase === 'PLAYING') {
        if (e.code === 'Space') {
          e.preventDefault();
          handleRevealNextKeyword();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleRevealAnswerNow();
        } else if (e.key.toLowerCase() === 't' && settings.timerSeconds > 0) {
          e.preventDefault();
          setTimerRunning((r) => !r);
        }
      } else if (phase === 'REVEALED') {
        if (e.key.toLowerCase() === 'o') {
          e.preventDefault();
          handleRecordAndAdvance('correct');
        } else if (e.key.toLowerCase() === 'x') {
          e.preventDefault();
          handleRecordAndAdvance('pass');
        } else if (e.code === 'ArrowRight' || e.code === 'Space') {
          e.preventDefault();
          handleRecordAndAdvance('unscored');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    settings.timerSeconds,
    handleRevealNextKeyword,
    handleRevealAnswerNow,
    handleRecordAndAdvance,
  ]);

  const correctCount = results.filter((r) => r.outcome === 'correct').length;
  const passCount = results.filter((r) => r.outcome === 'pass').length;

  if (phase === 'SUMMARY' || !currentParticipant) {
    const scoredTotal = correctCount + passCount;
    const accuracy =
      scoredTotal > 0 ? Math.round((correctCount / scoredTotal) * 100) : null;

    return (
      <div className="min-h-screen bg-[#0B1221] text-slate-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-slate-800">
            <div>
              <p className="text-xs font-semibold text-blue-400 tracking-wide mb-2">
                스피드 퀴즈 종료
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                라운드 최종 결과
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRestartGame}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                다시 플레이
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2.5 text-sm font-semibold text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                로비로 돌아가기
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-400">진행한 라운드</span>
              <p className="mt-2 text-3xl font-extrabold text-white tabular-nums font-mono">
                {results.length}
              </p>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <span className="text-xs text-emerald-400">정답</span>
              <p className="mt-2 text-3xl font-extrabold text-emerald-400 tabular-nums font-mono">
                {correctCount}
              </p>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <span className="text-xs text-amber-400">패스</span>
              <p className="mt-2 text-3xl font-extrabold text-amber-400 tabular-nums font-mono">
                {passCount}
              </p>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-400">정답률</span>
              <p className="mt-2 text-3xl font-extrabold text-white tabular-nums font-mono">
                {accuracy !== null ? `${accuracy}%` : '—'}
              </p>
            </div>
          </div>

          <div className="mt-8 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800">
              <h2 className="text-sm font-bold text-white">
                전체 참가자 키워드 다시 보기
              </h2>
            </div>
            <div className="divide-y divide-slate-800/80">
              {results.map((item, idx) => (
                <div
                  key={item.participant.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-4">
                    <span className="font-mono text-xs text-slate-500 tabular-nums pt-1">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-bold text-white">
                          {item.participant.name}
                        </span>
                        {item.participant.subtitle && (
                          <span className="text-xs text-slate-400">
                            {item.participant.subtitle}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-300">
                        {item.participant.keywords.join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold shrink-0 tabular-nums">
                    <span className="text-slate-400">
                      공개 {item.revealedCount}/{item.participant.keywords.length}
                    </span>
                    {item.outcome === 'correct' && (
                      <span className="text-emerald-400">정답</span>
                    )}
                    {item.outcome === 'pass' && (
                      <span className="text-amber-400">패스</span>
                    )}
                    {item.outcome === 'unscored' && (
                      <span className="text-slate-400">완료</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalKeywords = currentParticipant.keywords.length;
  const allKeywordsRevealed = revealedCount >= totalKeywords;
  const isTimeUp = settings.timerSeconds > 0 && timeLeft === 0;
  const isUrgent = settings.timerSeconds > 0 && timeLeft > 0 && timeLeft <= 5;
  const timerPercent =
    settings.timerSeconds > 0
      ? Math.max(0, Math.min(100, (timeLeft / settings.timerSeconds) * 100))
      : 100;

  return (
    <div className="min-h-screen bg-[#0B1221] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/90 bg-[#0E172A]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              로비
            </button>
            <span className="text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-white tabular-nums whitespace-nowrap">
              라운드 {String(currentIndex + 1).padStart(2, '0')} /{' '}
              {String(deck.length).padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {settings.timerSeconds > 0 ? (
              <>
                <span
                  className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight ${
                    isTimeUp
                      ? 'text-rose-400'
                      : isUrgent
                        ? 'text-amber-400'
                        : 'text-white'
                  }`}
                >
                  00:{String(timeLeft).padStart(2, '0')}
                </span>
                <span
                  className={`hidden sm:inline text-xs font-semibold ${
                    isTimeUp
                      ? 'text-rose-400'
                      : isUrgent
                        ? 'text-amber-400'
                        : timerRunning
                          ? 'text-slate-400'
                          : 'text-slate-500'
                  }`}
                >
                  {isTimeUp
                    ? '시간 종료'
                    : isUrgent
                      ? '마감 임박'
                      : timerRunning
                        ? '진행 중'
                        : '일시정지'}
                </span>
                {phase === 'PLAYING' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      aria-label={timerRunning ? '타이머 일시정지' : '타이머 재개'}
                      className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    >
                      {timerRunning ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimeLeft((t) => t + 10);
                        if (!timerRunning) setTimerRunning(true);
                      }}
                      className="px-2 py-1 text-xs font-mono font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      +10초
                    </button>
                  </div>
                )}
              </>
            ) : (
              <span className="text-xs font-semibold text-slate-400">
                제한 시간 없음
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold tabular-nums text-slate-300">
              <span className="text-emerald-400">정답 {correctCount}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-400">패스 {passCount}</span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? '효과음 끄기' : '효과음 켜기'}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>
        </div>

        {settings.timerSeconds > 0 && (
          <div className="h-1 w-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ease-out ${
                isTimeUp
                  ? 'bg-rose-500'
                  : isUrgent
                    ? 'bg-amber-400'
                    : 'bg-blue-500'
              }`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col justify-center">
        <div className="text-center mb-8 sm:mb-10">
          {phase === 'REVEALED' ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-sm font-semibold text-emerald-400 mb-2">
                정답 공개
              </p>
              <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-white">
                {currentParticipant.name}
              </h1>
              {currentParticipant.subtitle && (
                <p className="mt-3 text-lg text-slate-300 font-medium">
                  {currentParticipant.subtitle}
                </p>
              )}
            </motion.div>
          ) : (
            <div>
              <p className="text-sm font-medium text-slate-400 mb-2 tabular-nums">
                공개된 키워드 {revealedCount} / {totalKeywords}
              </p>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                이 키워드의 주인공은 누구일까요?
              </h1>
            </div>
          )}
        </div>

        <div
          className={`grid gap-4 sm:gap-5 ${
            totalKeywords <= 3
              ? 'grid-cols-1 md:grid-cols-3'
              : totalKeywords === 4
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {currentParticipant.keywords.map((keyword, idx) => {
            const isVisible = idx < revealedCount || phase === 'REVEALED';
            const isNextReveal = idx === revealedCount && phase === 'PLAYING';

            if (isVisible) {
              return (
                <motion.div
                  key={`${currentParticipant.id}-kw-${idx}`}
                  initial={{ opacity: 0, y: 12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className={`rounded-2xl p-6 sm:p-8 min-h-[140px] sm:min-h-[164px] flex flex-col justify-between ${
                    phase === 'REVEALED'
                      ? 'bg-slate-900 border border-emerald-500/40 text-white'
                      : 'bg-white text-slate-950 shadow-lg'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      phase === 'REVEALED'
                        ? 'text-emerald-400'
                        : 'text-blue-600'
                    }`}
                  >
                    KEYWORD 0{idx + 1}
                  </span>
                  <p className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug break-keep">
                    {keyword}
                  </p>
                </motion.div>
              );
            }

            return (
              <button
                key={`${currentParticipant.id}-hidden-${idx}`}
                type="button"
                onClick={() => {
                  if (phase === 'PLAYING') {
                    soundFx.playCardReveal(idx);
                    setRevealedCount(Math.max(revealedCount, idx + 1));
                  }
                }}
                className={`rounded-2xl p-6 sm:p-8 min-h-[140px] sm:min-h-[164px] flex flex-col justify-between text-left border transition-all cursor-pointer ${
                  isNextReveal
                    ? 'bg-slate-800/80 border-blue-500/50 hover:bg-slate-800 hover:border-blue-400'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span className="font-mono text-xs font-bold text-slate-500 tabular-nums">
                  KEYWORD 0{idx + 1}
                </span>
                <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-400">
                  <Plus className="w-4 h-4" />
                  <span>클릭하여 힌트 공개</span>
                </div>
              </button>
            );
          })}
        </div>

        {showChoices && choices.length > 1 && (
          <div className="mt-8 pt-7 border-t border-slate-800/80">
            <p className="text-xs font-semibold text-slate-400 mb-3 text-center">
              4지선다 후보 (클릭하면 정답 여부를 바로 확인할 수 있습니다)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {choices.map((candidate, idx) => {
                const isWrong = wrongChoiceIds.includes(candidate.id);
                const isCorrectRevealed =
                  phase === 'REVEALED' &&
                  candidate.id === currentParticipant.id;
                const isSelected = selectedChoiceId === candidate.id;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    disabled={phase === 'REVEALED' || isWrong}
                    onClick={() => handleChoiceClick(candidate)}
                    className={`h-14 px-4 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isCorrectRevealed
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                        : isWrong
                          ? 'bg-slate-900/40 border-slate-800 text-slate-600 line-through cursor-not-allowed'
                          : isSelected
                            ? 'bg-slate-800 border-blue-500 text-white'
                            : 'bg-slate-900/90 border-slate-700/80 text-slate-100 hover:border-blue-500 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-semibold text-base truncate">
                      {idx + 1}. {candidate.name}
                    </span>
                    {isCorrectRevealed && (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    {isWrong && <X className="w-4 h-4 text-slate-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/90 bg-[#0E172A]/95">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {participants.length > 1 && (
              <button
                type="button"
                onClick={() => setShowChoices((v) => !v)}
                className={`h-11 px-4 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  showChoices
                    ? 'bg-slate-800 border-blue-500/60 text-blue-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <ListChecks className="w-4 h-4" />
                {showChoices ? '4지선다 숨기기' : '4지선다 힌트'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {phase === 'PLAYING' ? (
              <>
                {!allKeywordsRevealed && (
                  <button
                    type="button"
                    onClick={handleRevealNextKeyword}
                    className="h-12 px-6 text-sm sm:text-base font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-500 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    다음 키워드 공개 ({revealedCount + 1}/{totalKeywords})
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRevealAnswerNow}
                  className={`h-12 px-6 text-sm sm:text-base font-bold rounded-xl active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    allKeywordsRevealed
                      ? 'text-slate-950 bg-emerald-400 hover:bg-emerald-300'
                      : 'text-white bg-slate-800 border border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  정답 공개
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleRecordAndAdvance('correct')}
                  className="h-12 px-6 text-sm sm:text-base font-bold text-slate-950 bg-emerald-400 rounded-xl hover:bg-emerald-300 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-5 h-5" />
                  정답! (+1)
                </button>
                <button
                  type="button"
                  onClick={() => handleRecordAndAdvance('pass')}
                  className="h-12 px-5 text-sm sm:text-base font-bold text-amber-200 bg-amber-500/15 border border-amber-500/40 rounded-xl hover:bg-amber-500/25 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <SkipForward className="w-4 h-4" />
                  패스
                </button>
                <button
                  type="button"
                  onClick={() => handleRecordAndAdvance('unscored')}
                  className="h-12 px-5 text-sm sm:text-base font-semibold text-white bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {currentIndex + 1 >= deck.length ? '최종 결과' : '다음 사람'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          <p className="hidden lg:block text-xs text-slate-500 whitespace-nowrap">
            Space: 공개 · Enter: 정답 · O/X: 채점
          </p>
        </div>
      </footer>
    </div>
  );
}
