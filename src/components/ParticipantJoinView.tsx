import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Send,
  Trash2,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { submitParticipant } from '../services/quizApi';
import type { Participant } from '../types/quiz';

interface ParticipantJoinViewProps {
  gasUrl: string;
  isStandalone: boolean;
  onSubmitted: (participant: Participant) => void;
  onGoToLobby?: () => void;
}

const KEYWORD_PLACEHOLDERS = [
  '예: 아이스 아메리카노 하루 3잔',
  '예: 고양이 두 마리 집사',
  '예: 주말마다 한강 러닝',
  '예: 민트초코 극호',
  '예: 부산 출신 / MBTI ENFP',
];

const INSPIRATION_TOPICS = [
  {
    title: '취향 · 음식',
    examples: '민트초코 극호, 매운 음식 못 먹음, 평양냉면 마니아, 디카페인파',
  },
  {
    title: '취미 · 루틴',
    examples: '새벽 러닝, 클라이밍, 필름 카메라, 홈베이킹, 보드게임',
  },
  {
    title: '경험 · TMI',
    examples: '제주 한 달 살기, 자취 7년 차, 야구 직관 팬, 쌍둥이 형제',
  },
];

export function ParticipantJoinView({
  gasUrl,
  isStandalone,
  onSubmitted,
  onGoToLobby,
}: ParticipantJoinViewProps) {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [keywords, setKeywords] = useState<string[]>(['', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<Participant | null>(null);

  const filledCount = keywords.filter((k) => k.trim().length > 0).length;
  const canSubmit = name.trim().length > 0 && filledCount >= 3 && !submitting;

  const handleKeywordChange = (index: number, value: string) => {
    setKeywords((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    if (error) setError(null);
  };

  const handleAddKeyword = () => {
    if (keywords.length >= 5) return;
    setKeywords((prev) => [...prev, '']);
  };

  const handleRemoveKeyword = (index: number) => {
    if (keywords.length <= 3) return;
    setKeywords((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const cleanedKeywords = keywords.map((k) => k.trim()).filter(Boolean);

    if (!trimmedName) {
      setError('이름 또는 닉네임을 입력해 주세요.');
      return;
    }

    if (cleanedKeywords.length < 3) {
      setError('나를 설명하는 키워드를 최소 3개 이상 입력해 주세요.');
      return;
    }

    const uniqueCheck = new Set(cleanedKeywords.map((k) => k.toLowerCase()));
    if (uniqueCheck.size !== cleanedKeywords.length) {
      setError('중복된 키워드가 있습니다. 서로 다른 키워드로 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitParticipant(gasUrl, {
        name: trimmedName,
        subtitle: subtitle.trim(),
        keywords: cleanedKeywords,
      });
      setSubmittedData(created);
      onSubmitted(created);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '제출 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setName('');
    setSubtitle('');
    setKeywords(['', '', '']);
    setSubmittedData(null);
    setError(null);
  };

  if (submittedData) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10">
          <div className="flex items-center gap-3 text-emerald-700 mb-4">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span className="text-sm font-semibold">제출 완료</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {submittedData.name}님의 키워드가 등록되었습니다
          </h1>
          <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
            진행자 화면에 안전하게 전달되었습니다. 퀴즈가 시작될 때까지 다른 참가자에게
            키워드를 비밀로 유지해 주세요.
          </p>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="flex items-baseline justify-between mb-4">
              <span className="text-xs font-semibold text-slate-500">
                제출한 키워드 ({submittedData.keywords.length}개)
              </span>
              {submittedData.subtitle && (
                <span className="text-xs text-slate-500">
                  {submittedData.subtitle}
                </span>
              )}
            </div>
            <ol className="space-y-2.5">
              {submittedData.keywords.map((kw, idx) => (
                <li
                  key={`${kw}-${idx}`}
                  className="flex items-center gap-3 py-2.5 px-3.5 bg-slate-50 rounded-lg text-slate-900 font-medium text-sm sm:text-base"
                >
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    0{idx + 1}
                  </span>
                  <span>{kw}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              다른 참가자 추가 입력
            </button>
            {!isStandalone && onGoToLobby && (
              <button
                type="button"
                onClick={onGoToLobby}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                진행자 로비로 이동
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {isStandalone && (
        <div className="mb-8 pb-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <span
            className="text-xl font-extrabold tracking-tight text-slate-950"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            누구일까?
          </span>
          <span className="text-xs font-medium text-slate-500">
            {gasUrl ? 'Google 시트 실시간 연동' : '로컬 체험 모드'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left column: Clear briefing & keyword ideas */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <p className="text-xs font-medium text-slate-500 mb-3">
            참가자 키워드 등록 · 소요 시간 약 1분
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 leading-tight">
            나를 설명하는 키워드 3~5개를 적어주세요
          </h1>
          <p className="mt-4 text-slate-600 text-base leading-relaxed">
            입력한 키워드는 진행자 화면에서 순서대로 공개됩니다. 너무 뻔하지도, 너무
            어렵지도 않은 나만의 특징을 적을수록 퀴즈가 더 재밌어집니다.
          </p>

          <div className="mt-8 pt-8 border-t border-slate-200/80 space-y-5">
            <h2 className="text-sm font-bold text-slate-900">
              어떤 키워드를 적을지 고민된다면
            </h2>
            {INSPIRATION_TOPICS.map((topic, idx) => (
              <div key={topic.title} className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  0{idx + 1}. {topic.title}
                </p>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {topic.examples}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: High-clarity form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="participant-name"
                  className="block text-sm font-semibold text-slate-900 mb-2"
                >
                  이름 또는 닉네임 <span className="text-rose-600">*</span>
                </label>
                <input
                  id="participant-name"
                  type="text"
                  required
                  maxLength={30}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="예: 김민준"
                  className="w-full h-12 px-4 rounded-lg border border-slate-300 bg-white text-slate-950 placeholder:text-slate-400 text-base focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-subtitle"
                  className="block text-sm font-semibold text-slate-900 mb-2"
                >
                  소속 / 한 마디 <span className="text-slate-400 font-normal">(선택)</span>
                </label>
                <input
                  id="participant-subtitle"
                  type="text"
                  maxLength={40}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="예: 디자인팀 · 정답 공개 시 표시"
                  className="w-full h-12 px-4 rounded-lg border border-slate-300 bg-white text-slate-950 placeholder:text-slate-400 text-base focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    나만의 키워드 <span className="text-rose-600">*</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    1번부터 순서대로 공개됩니다. 초반엔 살짝 어렵게, 뒤로 갈수록 결정적인 힌트를 적어보세요.
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                  입력 {filledCount} / {keywords.length}개
                </span>
              </div>

              <div className="space-y-3">
                {keywords.map((value, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <span className="w-7 text-center font-mono text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                      0{idx + 1}
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={value}
                      onChange={(e) => handleKeywordChange(idx, e.target.value)}
                      placeholder={KEYWORD_PLACEHOLDERS[idx]}
                      aria-label={`키워드 ${idx + 1}`}
                      className="flex-1 h-12 px-4 rounded-lg border border-slate-300 bg-white text-slate-950 placeholder:text-slate-400 text-base focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
                    />
                    {keywords.length > 3 && idx >= 3 ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(idx)}
                        aria-label={`키워드 ${idx + 1} 삭제`}
                        className="h-12 w-11 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="w-0 sm:w-0" />
                    )}
                  </div>
                ))}
              </div>

              {keywords.length < 5 && (
                <button
                  type="button"
                  onClick={handleAddKeyword}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 py-1.5 px-2 -ml-2 rounded-md hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  키워드 추가하기 ({keywords.length}/5)
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-xs text-slate-500">
                {gasUrl
                  ? '제출 시 연결된 Google 시트에 즉시 기록됩니다.'
                  : '현재 로컬 체험 모드입니다. 제출 내역은 이 브라우저에 저장됩니다.'}
              </p>
              <button
                type="submit"
                disabled={!canSubmit}
                className="h-12 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                {submitting ? '전송 중...' : '키워드 제출하기'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
