import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Plug,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_GAS_URL,
  DEFAULT_SPREADSHEET_ID,
  GAS_CODE_GS,
} from '../constants/gasTemplate';
import { pingGasEndpoint } from '../services/quizApi';

interface GasGuideViewProps {
  gasUrl: string;
  onSaveGasUrl: (url: string) => void;
  onGoToLobby: () => void;
}

const SHEET_COLUMNS = [
  { col: 'A', name: 'ID', desc: '자동 생성되는 고유 식별자 (삭제 시 사용)' },
  { col: 'B', name: '제출시각', desc: '한국 시간 기준 제출 일시 (자동 기록)' },
  { col: 'C', name: '이름', desc: '참가자 이름 또는 닉네임 (정답)' },
  { col: 'D', name: '소속/한마디', desc: '선택 입력 정보 (정답 공개 시 표시)' },
  { col: 'E ~ I', name: '키워드1 ~ 5', desc: '참가자가 제출한 3~5개의 나만의 키워드' },
];

export function GasGuideView({
  gasUrl,
  onSaveGasUrl,
  onGoToLobby,
}: GasGuideViewProps) {
  const [urlInput, setUrlInput] = useState(gasUrl || DEFAULT_GAS_URL);
  const [testing, setTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleTestAndSave = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setTesting(true);

    try {
      const trimmed = urlInput.trim();
      const result = await pingGasEndpoint(trimmed);
      if (result.ok) {
        onSaveGasUrl(trimmed);
        setStatusMessage({
          type: 'success',
          text: `연결 성공 · 시트 '${result.sheetName || '응답'}' · 현재 등록된 참가자 ${result.count ?? 0}명`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: result.error || '연결 확인에 실패했습니다.',
        });
      }
    } finally {
      setTesting(false);
    }
  };

  const handleSwitchToLocal = () => {
    onSaveGasUrl('');
    setStatusMessage({
      type: 'success',
      text: '로컬 체험 모드로 전환했습니다. 시트 데이터를 건드리지 않고 테스트할 수 있습니다.',
    });
  };

  const handleRestoreDefaultUrl = () => {
    setUrlInput(DEFAULT_GAS_URL);
    onSaveGasUrl(DEFAULT_GAS_URL);
    setStatusMessage({
      type: 'success',
      text: '기본 Google Apps Script 웹 앱 URL로 복원했습니다.',
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GAS_CODE_GS);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([GAS_CODE_GS], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'code.gs';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      <div className="pb-6 border-b border-slate-200/90">
        <p className="text-xs font-medium text-slate-500 mb-2">
          Google Sheets · Apps Script 연동 설정
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
          GAS 연동 가이드 및 URL 설정
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 max-w-2xl">
          배포된 Google Apps Script 웹 앱 URL을 연결하면 모든 참가자의 키워드가 실시간으로
          구글 시트에 저장됩니다.
        </p>
      </div>

      {/* Section 1: Live Endpoint Connection */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              01. 웹 앱 URL 연결 및 상태 확인
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              현재 모드:{' '}
              <strong className="text-slate-900 font-semibold">
                {gasUrl ? 'Google Sheets 실시간 연동' : '로컬 체험 모드'}
              </strong>
            </p>
          </div>
          {gasUrl !== DEFAULT_GAS_URL && (
            <button
              type="button"
              onClick={handleRestoreDefaultUrl}
              className="self-start sm:self-auto text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              기본 시트 URL 복원
            </button>
          )}
        </div>

        <form onSubmit={handleTestAndSave} className="space-y-4">
          <div>
            <label
              htmlFor="gas-url-input"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              Apps Script 웹 앱 URL (끝이 /exec 로 끝나는 주소)
            </label>
            <input
              id="gas-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full h-12 px-4 rounded-lg border border-slate-300 font-mono text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {statusMessage && (
            <div
              role="status"
              className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={testing || !urlInput.trim()}
              className="h-11 px-5 inline-flex items-center gap-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plug className="w-4 h-4" />
              {testing ? '연결 확인 중...' : '연결 테스트 및 저장'}
            </button>

            <button
              type="button"
              onClick={handleSwitchToLocal}
              className="h-11 px-4 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              로컬 체험 모드로 전환
            </button>

            <button
              type="button"
              onClick={onGoToLobby}
              className="h-11 px-4 text-sm font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              진행자 로비로 돌아가기
            </button>
          </div>
        </form>
      </section>

      {/* Section 2: Google Sheets Checklist */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-slate-950">
            02. 구글 시트 구조 및 배포 체크리스트
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            연결된 시트 ID:{' '}
            <code className="font-mono text-xs text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
              {DEFAULT_SPREADSHEET_ID}
            </code>{' '}
            · 시트 헤더는 스크립트 실행 시 자동으로 생성됩니다.
          </p>
        </div>

        <ol className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <li className="flex gap-3">
            <span className="font-mono text-xs font-bold text-blue-600 pt-0.5 shrink-0">
              STEP 1
            </span>
            <span>
              구글 시트 상단 메뉴에서{' '}
              <strong className="text-slate-950">확장 프로그램 &gt; Apps Script</strong>
              를 열고 아래의 <code className="font-mono text-xs">code.gs</code> 코드를
              붙여넣어 저장합니다.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-bold text-blue-600 pt-0.5 shrink-0">
              STEP 2
            </span>
            <span>
              상단 함수 목록에서 <strong className="text-slate-950">setupSheet</strong>를
              실행하고 권한을 허용하면 <strong className="text-slate-950">응답</strong>{' '}
              탭과 헤더 9개 열이 자동 생성됩니다.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-bold text-blue-600 pt-0.5 shrink-0">
              STEP 3
            </span>
            <span>
              <strong className="text-slate-950">배포 &gt; 새 배포 &gt; 웹 앱</strong>에서
              실행 주체를 <strong className="text-slate-950">나</strong>, 액세스 권한을{' '}
              <strong className="text-slate-950">모든 사용자</strong>로 배포한 뒤 발급된{' '}
              <code className="font-mono text-xs">/exec</code> 주소를 위 입력창에 저장합니다.
            </span>
          </li>
        </ol>

        <div className="pt-4 border-t border-slate-100 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">열</th>
                <th className="py-2.5 pr-4 font-semibold">헤더 이름 (자동 생성)</th>
                <th className="py-2.5 font-semibold">설명</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SHEET_COLUMNS.map((row) => (
                <tr key={row.col}>
                  <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-slate-500 whitespace-nowrap">
                    {row.col}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="py-2.5 text-slate-600">{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Full code.gs viewer */}
      <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950">
              03. Apps Script 전체 코드 (code.gs)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              동시 제출 충돌 방지(LockService) 및 CORS 우회 JSON 처리가 포함되어 있습니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  복사 완료
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  코드 전체 복사
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadCode}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              code.gs 다운로드
            </button>
          </div>
        </div>

        <pre className="p-6 bg-[#0F172A] text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[480px]">
          <code>{GAS_CODE_GS}</code>
        </pre>
      </section>
    </div>
  );
}
