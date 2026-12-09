import type { AppView } from '../types/quiz';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartQuiz: () => void;
  canStartQuiz: boolean;
}

export function TopBar({
  activeView,
  onNavigate,
  onStartQuiz,
  canStartQuiz,
}: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'lobby', label: '진행자 로비' },
    { id: 'join', label: '참가자 입력' },
    { id: 'guide', label: 'GAS 연동 가이드' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('lobby')}
          className="text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          누구일까?
        </button>

        <nav
          aria-label="주요 메뉴"
          className="flex items-center gap-4 sm:gap-7 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'text-slate-950 font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartQuiz}
            disabled={!canStartQuiz}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            퀴즈 시작
          </button>
        </div>
      </div>
    </header>
  );
}
