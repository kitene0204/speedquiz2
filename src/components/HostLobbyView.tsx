import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Maximize2,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
  ArrowUpRight,
  AlertCircle,
} from 'lucide-react';
import type { Participant, QuizSettings } from '../types/quiz';

interface HostLobbyViewProps {
  gasUrl: string;
  participants: Participant[];
  loading: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  settings: QuizSettings;
  onSettingsChange: (next: QuizSettings) => void;
  onRefresh: () => void;
  onDeleteParticipant: (id: string) => Promise<void>;
  onResetAll: () => Promise<void>;
  onRestoreDemo: () => void;
  onStartQuiz: () => void;
  onOpenGuide: () => void;
  onOpenJoin: () => void;
}

const TIMER_OPTIONS = [
  { label: '15초', value: 15 },
  { label: '30초', value: 30 },
  { label: '45초', value: 45 },
  { label: '60초', value: 60 },
  { label: '무제한', value: 0 },
];

export function HostLobbyView({
  gasUrl,
  participants,
  loading,
  error,
  lastSyncedAt,
  settings,
  onSettingsChange,
  onRefresh,
  onDeleteParticipant,
  onResetAll,
  onRestoreDemo,
  onStartQuiz,
  onOpenGuide,
  onOpenJoin,
}: HostLobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [showKeywords, setShowKeywords] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const inviteUrl = (() => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    params.set('mode', 'join');
    if (gasUrl.trim()) {
      params.set('gas', gasUrl.trim());
    }
    return `${base}?${params.toString()}`;
  })();

  useEffect(() => {
    if (!inviteUrl) return;
    let active = true;
    QRCode.toDataURL(inviteUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [inviteUrl]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      onRefresh();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, onRefresh]);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteParticipant(id);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetAll();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  const totalKeywords = participants.reduce(
    (sum, p) => sum + p.keywords.length,
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200/90">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-2">
            <span>
              {gasUrl ? 'Google Sheets (GAS) 실시간 연동 중' : '로컬 체험 모드'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">참가자 {participants.length}명</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">키워드 {totalKeywords}개</span>
            {lastSyncedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">최근 갱신 {lastSyncedAt}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
            진행자 로비
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
            참가자들에게 링크나 QR 코드를 공유해 키워드를 수집하고, 준비되면 스피드
            퀴즈 스테이지를 시작하세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {gasUrl ? 'GAS 연동 설정' : 'Google 시트 연결하기'}
            <ArrowUpRight className="w-4 h-4 text-slate-400" />
          </button>
          <button
            type="button"
            onClick={onStartQuiz}
            disabled={participants.length === 0}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            퀴즈 스테이지 시작 ({participants.length}명)
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column */}
        <div className="lg:col-span-5 space-y-8">
          <section className="bg-white rounded-2xl border border-slate-200/90 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-950">
                  01. 참가자 초대 링크
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {gasUrl
                    ? '참가자가 아래 링크로 접속하면 연결된 Google 시트로 바로 제출됩니다.'
                    : '현재 로컬 체험 모드입니다. 여러 명이 함께하려면 GAS URL을 연결하세요.'}
                </p>
              </div>
              {qrDataUrl && (
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  aria-label="QR 코드 크게 보기"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-col sm:flex-row items-center gap-5">
              <div className="w-32 h-32 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="참가자 초대 QR 코드"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">QR 생성 중</span>
                )}
              </div>

              <div className="flex-1 w-full min-w-0 space-y-3">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 font-mono text-xs text-slate-600 truncate">
                  {inviteUrl}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="flex-1 min-w-[110px] h-10 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        링크 복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        초대 링크 복사
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenJoin}
                    className="h-10 px-3.5 inline-flex items-center justify-center text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    직접 입력 테스트
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-950">
                02. 퀴즈 진행 규칙
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                현장 분위기에 맞게 제한 시간과 키워드 공개 방식을 선택하세요.
              </p>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                라운드당 제한 시간
              </span>
              <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
                {TIMER_OPTIONS.map((opt) => {
                  const active = settings.timerSeconds === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onSettingsChange({ ...settings, timerSeconds: opt.value })
                      }
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                키워드 공개 방식
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    onSettingsChange({ ...settings, revealMode: 'sequential' })
                  }
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.revealMode === 'sequential'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  한 장씩 순차 공개
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSettingsChange({ ...settings, revealMode: 'all' })
                  }
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.revealMode === 'all'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  전체 동시 공개
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                출제 순서
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    onSettingsChange({ ...settings, orderMode: 'shuffle' })
                  }
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.orderMode === 'shuffle'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  랜덤 섞기
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSettingsChange({ ...settings, orderMode: 'chronological' })
                  }
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.orderMode === 'chronological'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  제출 순서대로
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  4지선다 보기 기본 표시
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  인원이 많거나 난이도를 낮추고 싶을 때 후보 4명을 함께 보여줍니다.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showMultipleChoiceByDefault}
                onClick={() =>
                  onSettingsChange({
                    ...settings,
                    showMultipleChoiceByDefault:
                      !settings.showMultipleChoiceByDefault,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  settings.showMultipleChoiceByDefault
                    ? 'bg-blue-600'
                    : 'bg-slate-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    settings.showMultipleChoiceByDefault
                      ? 'translate-x-6'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Live Roster */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-950">
                03. 제출된 참가자 목록
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                화면 공유 중 스포일러를 막기 위해 키워드는 기본적으로 숨겨져 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`h-9 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  autoRefresh
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {autoRefresh ? '10초 자동 갱신 켜짐' : '자동 갱신 꺼짐'}
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                />
                새로고침
              </button>

              <button
                type="button"
                onClick={() => setShowKeywords((v) => !v)}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {showKeywords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    키워드 숨기기
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    미리보기
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mx-6 mt-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {participants.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-base font-semibold text-slate-900">
                {loading
                  ? 'Google 시트에서 참가자 목록을 불러오는 중입니다...'
                  : '아직 제출된 참가자가 없습니다'}
              </p>
              <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
                좌측 초대 링크나 QR 코드를 참가자들에게 공유하거나, 직접 입력 테스트로
                첫 번째 참가자를 등록해 보세요.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenJoin}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  참가자 직접 입력하기
                </button>
                {!gasUrl && (
                  <button
                    type="button"
                    onClick={onRestoreDemo}
                    className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    샘플 5명 복원
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {participants.map((p, index) => (
                <div
                  key={p.id}
                  className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums pt-1 w-6 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-bold text-slate-950">
                          {p.name}
                        </span>
                        {p.subtitle && (
                          <span className="text-xs text-slate-500">
                            {p.subtitle}
                          </span>
                        )}
                      </div>

                      {showKeywords ? (
                        <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                          {p.keywords.join(' · ')}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500 tabular-nums">
                          키워드 {p.keywords.length}개 제출 완료 · 스포일러 방지 숨김
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {p.submittedAt && (
                      <span className="hidden sm:inline text-xs font-mono text-slate-400 tabular-nums">
                        {p.submittedAt.slice(11, 16) || p.submittedAt}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p.id)}
                      aria-label={`${p.name} 삭제`}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {participants.length > 0 && (
            <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                새 세션을 시작하려면 기존 응답을 모두 비울 수 있습니다.
              </span>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-rose-700">
                    정말 모두 삭제할까요?
                  </span>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleConfirmReset}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-md hover:bg-rose-700 transition-colors cursor-pointer"
                  >
                    {resetting ? '삭제 중...' : '전체 삭제 확인'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    취소
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  응답 전체 초기화
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {qrModalOpen && qrDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="참가자 초대 QR 코드"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-8 text-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              aria-label="닫기"
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="text-xs font-semibold text-blue-600 mb-2">
              스마트폰 카메라로 스캔하세요
            </p>
            <h3 className="text-2xl font-extrabold text-slate-950">
              나만의 키워드 입력하기
            </h3>
            <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-4 inline-block">
              <img
                src={qrDataUrl}
                alt="확대된 참가자 초대 QR 코드"
                className="w-64 h-64 object-contain"
              />
            </div>
            <p className="mt-5 text-xs font-mono text-slate-500 break-all">
              {inviteUrl}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
