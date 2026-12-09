import { DEFAULT_GAS_URL } from '../constants/gasTemplate';
import type { Participant } from '../types/quiz';

const GAS_URL_STORAGE_KEY = 'speedquiz_gas_url_v2';
const LOCAL_MODE_SENTINEL = '__LOCAL_DEMO__';
const LOCAL_DATA_STORAGE_KEY = 'speedquiz_local_participants_v1';

export const DEFAULT_DEMO_PARTICIPANTS: Participant[] = [
  {
    id: 'demo-1',
    name: '김민준',
    subtitle: '프로덕트 디자인',
    keywords: ['새벽 6시 러닝', '아이스 아메리카노 하루 3잔', '부산 토박이', '고양이 집사'],
    submittedAt: '2026-12-08 09:12:04',
  },
  {
    id: 'demo-2',
    name: '이서연',
    subtitle: '프론트엔드 개발',
    keywords: ['민트초코 극호', '일본 라멘 투어', '기계식 키보드 수집', 'MBTI ENFP', '클라이밍 입문'],
    submittedAt: '2026-12-08 09:14:21',
  },
  {
    id: 'demo-3',
    name: '박도현',
    subtitle: '데이터 분석',
    keywords: ['주말 등산러', '보드게임 마스터', '매운 음식 못 먹음'],
    submittedAt: '2026-12-08 09:16:45',
  },
  {
    id: 'demo-4',
    name: '최지우',
    subtitle: '마케팅 팀',
    keywords: ['필름 카메라', 'LP 바 단골', '제주도 한 달 살기', '배드민턴 동호회'],
    submittedAt: '2026-12-08 09:18:10',
  },
  {
    id: 'demo-5',
    name: '정우성',
    subtitle: '백엔드 개발',
    keywords: ['홈베이킹 스콘 장인', '야구 직관 팬', '강아지 이름은 보리', '자취 7년 차'],
    submittedAt: '2026-12-08 09:20:33',
  },
];

export function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' ||
        parsed.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

export function getStoredGasUrl(): string {
  try {
    const stored = localStorage.getItem(GAS_URL_STORAGE_KEY);
    if (stored === null) {
      return DEFAULT_GAS_URL;
    }
    if (stored === LOCAL_MODE_SENTINEL) {
      return '';
    }
    return stored;
  } catch {
    return DEFAULT_GAS_URL;
  }
}

export function setStoredGasUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.setItem(GAS_URL_STORAGE_KEY, LOCAL_MODE_SENTINEL);
    } else {
      localStorage.setItem(GAS_URL_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

function readLocalParticipants(): Participant[] {
  try {
    const raw = localStorage.getItem(LOCAL_DATA_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        LOCAL_DATA_STORAGE_KEY,
        JSON.stringify(DEFAULT_DEMO_PARTICIPANTS)
      );
      return [...DEFAULT_DEMO_PARTICIPANTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_DEMO_PARTICIPANTS];
  } catch {
    return [...DEFAULT_DEMO_PARTICIPANTS];
  }
}

function writeLocalParticipants(list: Participant[]): void {
  try {
    localStorage.setItem(LOCAL_DATA_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function restoreDemoParticipants(): Participant[] {
  const fresh = [...DEFAULT_DEMO_PARTICIPANTS];
  writeLocalParticipants(fresh);
  return fresh;
}

export async function pingGasEndpoint(
  gasUrl: string
): Promise<{ ok: boolean; sheetName?: string; count?: number; error?: string }> {
  if (!isValidGasUrl(gasUrl)) {
    return {
      ok: false,
      error: '올바른 Google Apps Script 웹 앱 URL(https://script.google.com/macros/s/.../exec)을 입력해 주세요.',
    };
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${gasUrl.trim()}${separator}action=ping`, {
      method: 'GET',
      redirect: 'follow',
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `서버 응답 오류 (HTTP ${res.status}). 웹 앱 배포 시 액세스 권한을 "모든 사용자"로 설정했는지 확인해 주세요.`,
      };
    }

    const data = await res.json();
    if (!data.ok) {
      return { ok: false, error: data.error || '연결 확인에 실패했습니다.' };
    }

    return {
      ok: true,
      sheetName: data.sheetName,
      count: typeof data.count === 'number' ? data.count : 0,
    };
  } catch {
    return {
      ok: false,
      error: 'GAS 웹 앱에 연결할 수 없습니다. URL 끝이 /exec인지, 배포 권한이 "모든 사용자"인지 확인해 주세요.',
    };
  }
}

export async function fetchParticipants(gasUrl: string): Promise<Participant[]> {
  if (!gasUrl.trim()) {
    return readLocalParticipants();
  }

  const separator = gasUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${gasUrl.trim()}${separator}action=list&t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`참가자 목록을 불러오지 못했습니다 (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Google 시트에서 데이터를 읽는 중 오류가 발생했습니다.');
  }

  return Array.isArray(data.participants) ? data.participants : [];
}

export async function submitParticipant(
  gasUrl: string,
  payload: { name: string; subtitle: string; keywords: string[] }
): Promise<Participant> {
  const cleanName = payload.name.trim();
  const cleanSubtitle = payload.subtitle.trim();
  const cleanKeywords = payload.keywords
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .slice(0, 5);

  if (!cleanName) {
    throw new Error('이름을 입력해 주세요.');
  }
  if (cleanKeywords.length < 3 || cleanKeywords.length > 5) {
    throw new Error('키워드는 3개에서 5개 사이로 입력해 주세요.');
  }

  if (!gasUrl.trim()) {
    const now = new Date();
    const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newEntry: Participant = {
      id: `local-${Math.random().toString(36).slice(2, 9)}`,
      name: cleanName,
      subtitle: cleanSubtitle,
      keywords: cleanKeywords,
      submittedAt: formatted,
    };
    const existing = readLocalParticipants();
    writeLocalParticipants([...existing, newEntry]);
    return newEntry;
  }

  // Use text/plain;charset=utf-8 to avoid CORS preflight OPTIONS on Google Apps Script
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'submit',
      name: cleanName,
      subtitle: cleanSubtitle,
      keywords: cleanKeywords,
    }),
  });

  if (!res.ok) {
    throw new Error(`제출에 실패했습니다 (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '구글 시트 저장 중 오류가 발생했습니다.');
  }

  return data.participant;
}

export async function deleteParticipant(
  gasUrl: string,
  id: string
): Promise<void> {
  if (!gasUrl.trim()) {
    const existing = readLocalParticipants();
    writeLocalParticipants(existing.filter((p) => p.id !== id));
    return;
  }

  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'delete',
      id,
    }),
  });

  if (!res.ok) {
    throw new Error(`삭제에 실패했습니다 (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '삭제 처리 중 오류가 발생했습니다.');
  }
}

export async function resetAllParticipants(gasUrl: string): Promise<void> {
  if (!gasUrl.trim()) {
    writeLocalParticipants([]);
    return;
  }

  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'reset',
    }),
  });

  if (!res.ok) {
    throw new Error(`초기화에 실패했습니다 (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '초기화 처리 중 오류가 발생했습니다.');
  }
}
