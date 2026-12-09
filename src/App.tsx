import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { HostLobbyView } from './components/HostLobbyView';
import { ParticipantJoinView } from './components/ParticipantJoinView';
import { HostQuizStage } from './components/HostQuizStage';
import { GasGuideView } from './components/GasGuideView';
import {
  deleteParticipant,
  fetchParticipants,
  getStoredGasUrl,
  isValidGasUrl,
  resetAllParticipants,
  restoreDemoParticipants,
  setStoredGasUrl,
} from './services/quizApi';
import type { AppView, Participant, QuizSettings } from './types/quiz';

const DEFAULT_SETTINGS: QuizSettings = {
  timerSeconds: 30,
  revealMode: 'sequential',
  orderMode: 'shuffle',
  showMultipleChoiceByDefault: false,
};

function getInitialRouteState(): {
  view: AppView;
  isStandaloneJoin: boolean;
  initialGasUrl: string;
} {
  if (typeof window === 'undefined') {
    return {
      view: 'lobby',
      isStandaloneJoin: false,
      initialGasUrl: getStoredGasUrl(),
    };
  }

  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  const gasParam = params.get('gas')?.trim() || '';

  const resolvedGasUrl = isValidGasUrl(gasParam)
    ? gasParam
    : getStoredGasUrl();

  if (modeParam === 'join') {
    return {
      view: 'join',
      isStandaloneJoin: true,
      initialGasUrl: resolvedGasUrl,
    };
  }

  return {
    view: 'lobby',
    isStandaloneJoin: false,
    initialGasUrl: resolvedGasUrl,
  };
}

export default function App() {
  const initial = getInitialRouteState();

  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [isStandaloneJoin] = useState<boolean>(initial.isStandaloneJoin);
  const [gasUrl, setGasUrl] = useState<string>(initial.initialGasUrl);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_SETTINGS);

  const syncParticipants = useCallback(async (targetGasUrl: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchParticipants(targetGasUrl);
      setParticipants(list);
      const now = new Date();
      setLastSyncedAt(
        `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '참가자 데이터를 불러오지 못했습니다.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isStandaloneJoin) {
      syncParticipants(gasUrl);
    }
  }, [gasUrl, isStandaloneJoin, syncParticipants]);

  const handleSaveGasUrl = (nextUrl: string) => {
    setStoredGasUrl(nextUrl);
    setGasUrl(nextUrl);
  };

  const handleParticipantSubmitted = (created: Participant) => {
    setParticipants((prev) => {
      if (prev.some((p) => p.id === created.id)) return prev;
      return [...prev, created];
    });
  };

  const handleDeleteParticipant = async (id: string) => {
    setError(null);
    try {
      await deleteParticipant(gasUrl, id);
      setParticipants((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '참가자 삭제에 실패했습니다.'
      );
    }
  };

  const handleResetAll = async () => {
    setError(null);
    try {
      await resetAllParticipants(gasUrl);
      setParticipants([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '전체 초기화에 실패했습니다.'
      );
    }
  };

  const handleRestoreDemo = () => {
    const restored = restoreDemoParticipants();
    setParticipants(restored);
  };

  const handleStartQuiz = () => {
    if (participants.length === 0) return;
    setActiveView('stage');
  };

  // Fullscreen Host Quiz Stage
  if (activeView === 'stage') {
    return (
      <HostQuizStage
        participants={participants}
        settings={settings}
        onExit={() => {
          setActiveView('lobby');
          syncParticipants(gasUrl);
        }}
      />
    );
  }

  // Distraction-free standalone Participant Join screen (via ?mode=join QR/link)
  if (isStandaloneJoin) {
    return (
      <div className="min-h-screen bg-[#F6F8FB]">
        <ParticipantJoinView
          gasUrl={gasUrl}
          isStandalone
          onSubmitted={handleParticipantSubmitted}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex flex-col">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view === 'lobby') {
            syncParticipants(gasUrl);
          }
        }}
        onStartQuiz={handleStartQuiz}
        canStartQuiz={participants.length > 0}
      />

      <main className="flex-1">
        {activeView === 'lobby' && (
          <HostLobbyView
            gasUrl={gasUrl}
            participants={participants}
            loading={loading}
            error={error}
            lastSyncedAt={lastSyncedAt}
            settings={settings}
            onSettingsChange={setSettings}
            onRefresh={() => syncParticipants(gasUrl)}
            onDeleteParticipant={handleDeleteParticipant}
            onResetAll={handleResetAll}
            onRestoreDemo={handleRestoreDemo}
            onStartQuiz={handleStartQuiz}
            onOpenGuide={() => setActiveView('guide')}
            onOpenJoin={() => setActiveView('join')}
          />
        )}

        {activeView === 'join' && (
          <ParticipantJoinView
            gasUrl={gasUrl}
            isStandalone={false}
            onSubmitted={handleParticipantSubmitted}
            onGoToLobby={() => {
              setActiveView('lobby');
              syncParticipants(gasUrl);
            }}
          />
        )}

        {activeView === 'guide' && (
          <GasGuideView
            gasUrl={gasUrl}
            onSaveGasUrl={handleSaveGasUrl}
            onGoToLobby={() => {
              setActiveView('lobby');
              syncParticipants(gasUrl);
            }}
          />
        )}
      </main>
    </div>
  );
}
