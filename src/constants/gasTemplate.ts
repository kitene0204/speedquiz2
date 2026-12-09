export const DEFAULT_SPREADSHEET_ID =
  '1kjv1HVmZLRW0bjycyBWTvctG5-wGu9MnXgRsxW9LLuI';

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbzAb5uJ0A56hJFIAsVlic133J0DmU-NrviP-4RJ73_oUcilVOpyOwB5EVIl8F81ZA02PA/exec';

export const GAS_CODE_GS = `/**
 * 누구일까? 키워드 스피드 퀴즈 — Google Apps Script 백엔드 (code.gs)
 * 연결된 시트 ID: ${DEFAULT_SPREADSHEET_ID}
 */

const SPREADSHEET_ID = '${DEFAULT_SPREADSHEET_ID}';
const SHEET_NAME = '응답';
const HEADERS = [
  'ID',
  '제출시각',
  '이름',
  '소속/한마디',
  '키워드1',
  '키워드2',
  '키워드3',
  '키워드4',
  '키워드5',
];

/**
 * 최초 1회 실행(선택): '응답' 시트와 헤더 서식을 즉시 생성합니다.
 * (실행하지 않아도 첫 요청이 들어올 때 자동으로 헤더가 생성됩니다.)
 */
function setupSheet() {
  const sheet = getOrCreateSheet_();
  styleHeader_(sheet);
  Logger.log('헤더 세팅 완료: ' + sheet.getName());
}

function getSpreadsheet_() {
  return SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  const firstRow =
    sheet.getLastRow() > 0
      ? sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0]
      : [];
  const hasHeader = String(firstRow[0] || '').trim() === HEADERS[0];

  if (sheet.getLastRow() === 0 || !hasHeader) {
    if (sheet.getLastRow() > 0 && !hasHeader) {
      sheet.insertRowBefore(1);
    }
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    styleHeader_(sheet);
  }

  return sheet;
}

function styleHeader_(sheet) {
  sheet.setFrozenRows(1);
  sheet
    .getRange(1, 1, 1, HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#0F172A')
    .setFontColor('#FFFFFF')
    .setHorizontalAlignment('center');

  const widths = [110, 160, 120, 160, 150, 150, 150, 150, 150];
  widths.forEach(function (w, idx) {
    sheet.setColumnWidth(idx + 1, w);
  });
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * GET 요청: ?action=ping (연결 확인) / ?action=list (참가자 목록 조회)
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'list';
    const sheet = getOrCreateSheet_();

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        sheetName: sheet.getName(),
        count: Math.max(0, sheet.getLastRow() - 1),
      });
    }

    if (action === 'list') {
      return jsonResponse_({
        ok: true,
        participants: readParticipants_(sheet),
      });
    }

    return jsonResponse_({ ok: false, error: '지원하지 않는 GET action입니다.' });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

/**
 * POST 요청 (CORS 프리플라이트 방지를 위해 text/plain JSON 수신)
 * - submit: 참가자 키워드 3~5개 추가
 * - delete: 특정 ID 행 삭제
 * - reset:  전체 응답 초기화 (헤더 유지)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);

    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || 'submit';
    const sheet = getOrCreateSheet_();

    if (action === 'submit') {
      const name = String(body.name || '').trim();
      const subtitle = String(body.subtitle || '').trim();
      const keywords = (Array.isArray(body.keywords) ? body.keywords : [])
        .map(function (k) {
          return String(k || '').trim();
        })
        .filter(function (k) {
          return k.length > 0;
        })
        .slice(0, 5);

      if (!name) {
        return jsonResponse_({ ok: false, error: '이름을 입력해 주세요.' });
      }
      if (keywords.length < 3 || keywords.length > 5) {
        return jsonResponse_({
          ok: false,
          error: '키워드는 3~5개 사이로 입력해 주세요.',
        });
      }

      const id = Utilities.getUuid().slice(0, 8);
      const now = Utilities.formatDate(
        new Date(),
        Session.getScriptTimeZone() || 'Asia/Seoul',
        'yyyy-MM-dd HH:mm:ss'
      );

      sheet.appendRow([
        id,
        now,
        name,
        subtitle,
        keywords[0] || '',
        keywords[1] || '',
        keywords[2] || '',
        keywords[3] || '',
        keywords[4] || '',
      ]);

      return jsonResponse_({
        ok: true,
        participant: {
          id: id,
          submittedAt: now,
          name: name,
          subtitle: subtitle,
          keywords: keywords,
        },
      });
    }

    if (action === 'delete') {
      const targetId = String(body.id || '').trim();
      const lastRow = sheet.getLastRow();
      if (targetId && lastRow > 1) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === targetId) {
            sheet.deleteRow(i + 2);
            return jsonResponse_({ ok: true, deleted: true });
          }
        }
      }
      return jsonResponse_({ ok: true, deleted: false });
    }

    if (action === 'reset') {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.deleteRows(2, lastRow - 1);
      }
      return jsonResponse_({ ok: true, cleared: true });
    }

    return jsonResponse_({ ok: false, error: '지원하지 않는 POST action입니다.' });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  } finally {
    lock.releaseLock();
  }
}

function readParticipants_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const list = [];

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const name = String(row[2] || '').trim();
    const keywords = [row[4], row[5], row[6], row[7], row[8]]
      .map(function (k) {
        return String(k || '').trim();
      })
      .filter(function (k) {
        return k.length > 0;
      });

    if (name && keywords.length > 0) {
      list.push({
        id: String(row[0] || '').trim() || 'row-' + (i + 2),
        submittedAt: String(row[1] || '').trim(),
        name: name,
        subtitle: String(row[3] || '').trim(),
        keywords: keywords,
      });
    }
  }
  return list;
}
`;
