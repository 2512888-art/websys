/**
 * NotificationBell
 * GNB 종 아이콘(읽지 않은 배지) + 알림 팝업 패널을 하나로 묶은 컴포넌트.
 *
 * Props:
 *   recipientId {string}  Firebase 알림 수신자 ID.
 *                         전달하지 않으면 목 데이터(MOCK_DATA)로 동작.
 *
 * 구현된 스펙:
 *   GNB-NOTI-01  – 실시간 배지 / 팝업 열기·확인 시 일괄 읽음 처리
 *   COMP-PAGING-01 – 뷰포트 종속 페이지당 개수 (≤640px → 5, 그 외 → 10)
 *                    Edge Guard (첫/마지막 페이지 버튼 비활성화)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection, query, where, orderBy,
  onSnapshot, writeBatch, doc,
} from 'firebase/firestore';
import { db } from '../firebase';

/* ═══════════════════════════════════════════════════════
   목 데이터 — recipientId 미제공 또는 Firebase 연결 실패 시 사용
═══════════════════════════════════════════════════════ */
const MOCK_DATA = [
  {
    id: 'm1', type: '관심부서', isRead: false,
    message: '[관심부서] 장학팀에서 신규 공고를 등록했습니다.',
    createdAt: new Date(Date.now() - 5 * 60_000),
  },
  {
    id: 'm2', type: '마감임박', isRead: false,
    message: '[마감임박] 임시저장된 지원서의 공고 마감이 3일 남았습니다.',
    createdAt: new Date(Date.now() - 30 * 60_000),
  },
  {
    id: 'm3', type: '결과발표', isRead: false,
    message: '[결과발표] 지원하신 공고의 심사가 완료되었습니다 (합격🟢).',
    createdAt: new Date(Date.now() - 60 * 60_000),
  },
  {
    id: 'm4', type: '관심부서', isRead: false,
    message: '[관심부서] 중앙도서관에서 신규 공고를 등록했습니다.',
    createdAt: new Date(Date.now() - 2 * 3_600_000),
  },
  {
    id: 'm5', type: '결과발표', isRead: true,
    message: '[결과발표] 지원하신 공고의 심사가 완료되었습니다 (탈락🔴).',
    createdAt: new Date(Date.now() - 24 * 3_600_000),
  },
  {
    id: 'm6', type: '마감임박', isRead: true,
    message: '[마감임박] 임시저장된 지원서의 공고 마감이 1일 남았습니다.',
    createdAt: new Date(Date.now() - 48 * 3_600_000),
  },
  {
    id: 'm7', type: '관심부서', isRead: true,
    message: '[관심부서] TESOL 행정실에서 신규 공고를 등록했습니다.',
    createdAt: new Date(Date.now() - 72 * 3_600_000),
  },
  {
    id: 'm8', type: '결과발표', isRead: true,
    message: '[결과발표] 지원하신 공고의 심사가 완료되었습니다 (합격🟢).',
    createdAt: new Date(Date.now() - 96 * 3_600_000),
  },
  {
    id: 'm9', type: '마감임박', isRead: true,
    message: '[마감임박] 임시저장된 지원서의 공고 마감이 5일 남았습니다.',
    createdAt: new Date(Date.now() - 120 * 3_600_000),
  },
  {
    id: 'm10', type: '관심부서', isRead: true,
    message: '[관심부서] 국제교류처에서 신규 공고를 등록했습니다.',
    createdAt: new Date(Date.now() - 144 * 3_600_000),
  },
  {
    id: 'm11', type: '결과발표', isRead: true,
    message: '[결과발표] 지원하신 공고의 심사가 완료되었습니다 (합격🟢).',
    createdAt: new Date(Date.now() - 168 * 3_600_000),
  },
  {
    id: 'm12', type: '관심부서', isRead: true,
    message: '[관심부서] 학생처에서 신규 공고를 등록했습니다.',
    createdAt: new Date(Date.now() - 192 * 3_600_000),
  },
];

/* ═══════════════════════════════════════════════════════
   헬퍼
═══════════════════════════════════════════════════════ */

/** Firestore Timestamp / Date / string → 상대 시간 문자열 */
function formatRelTime(raw) {
  if (!raw) return '';
  const d = typeof raw.toDate === 'function' ? raw.toDate() : new Date(raw);
  const diff = Math.max(0, Date.now() - d.getTime());
  const m = Math.floor(diff / 60_000);
  if (m < 1)  return '방금 전';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

/** 알림 type → { icon, bg } */
const TYPE_META = {
  '관심부서': { icon: '🔔', labelColor: 'text-blue-500'   },
  '마감임박': { icon: '⏰', labelColor: 'text-amber-500'  },
  '결과발표': { icon: '📋', labelColor: 'text-purple-500' },
  read:       { icon: '📖', labelColor: 'text-slate-400'  },
  accepted:   { icon: '✅', labelColor: 'text-green-500'  },
  rejected:   { icon: '❌', labelColor: 'text-red-500'    },
  pending:    { icon: '🔶', labelColor: 'text-amber-400'  },
};
const getTypeMeta = (type) => TYPE_META[type] ?? { icon: '🔔', labelColor: 'text-slate-400' };

/* ═══════════════════════════════════════════════════════
   알림 아이템 (컴포넌트 외부 정의 → 매 렌더마다 재생성 방지)
═══════════════════════════════════════════════════════ */
function NotifItem({ notif, isFadingOut, isFadingIn }) {
  const meta = getTypeMeta(notif.type);

  return (
    <div
      /**
       * [애니메이션]
       * isFadingOut: 읽지 않은 섹션에서 사라질 때 → opacity-0 + scale-95 + 위로 이동
       * isFadingIn:  읽은 섹션으로 이동 후 나타날 때 → animate-fadeIn 클래스 적용
       * 기본: transition-all 로 부드러운 전환
       */
      className={[
        'flex items-start gap-3 px-4 py-3',
        'transition-all duration-300 ease-in-out',
        isFadingOut ? 'opacity-0 scale-95 -translate-y-1 pointer-events-none' : 'opacity-100',
        isFadingIn  ? 'animate-fadeIn' : '',
      ].join(' ')}
    >
      <span className={`text-base flex-shrink-0 mt-0.5 ${meta.labelColor}`}>
        {meta.icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-snug text-slate-800 break-words">
          {notif.message}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          {formatRelTime(notif.createdAt)}
        </p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   메인 컴포넌트
═══════════════════════════════════════════════════════ */
export default function NotificationBell({ recipientId }) {
  /* ── 상태 ─────────────────────────────────────────── */
  const [notifications, setNotifications] = useState(MOCK_DATA);
  const [isOpen, setIsOpen]               = useState(false);
  const [currentPage, setCurrentPage]     = useState(1);

  /**
   * COMP-PAGING-01: 뷰포트 크기에 따라 페이지당 아이템 수 결정.
   * 640px 이하 = 모바일 → 5개, 초과 = 데스크톱 → 10개
   */
  const [itemsPerPage, setItemsPerPage] = useState(
    () => window.innerWidth <= 640 ? 5 : 10,
  );

  /**
   * fadingOutIds: 읽지 않은 섹션에서 현재 fade-out 중인 알림 ID 집합
   * fadingInIds:  읽은 섹션에서 현재 fade-in 중인 알림 ID 집합 (이동 직후)
   */
  const [fadingOutIds, setFadingOutIds] = useState(new Set());
  const [fadingInIds,  setFadingInIds]  = useState(new Set());

  const panelRef = useRef(null); // 패널 DOM 참조 (외부 클릭 감지)
  const unsubRef = useRef(null); // Firestore 구독 해제 함수

  /* ── 파생값 ───────────────────────────────────────── */

  /**
   * 정렬 기준: ① 읽지 않음 먼저 → ② 각 그룹 내 최신순
   * 전체 목록을 페이징한 뒤, 페이지 내부에서 읽음/미읽음 분리
   */
  const sortedAll = [...notifications].sort((a, b) => {
    if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
    const ta = (typeof a.createdAt?.toDate === 'function'
      ? a.createdAt.toDate() : new Date(a.createdAt)).getTime();
    const tb = (typeof b.createdAt?.toDate === 'function'
      ? b.createdAt.toDate() : new Date(b.createdAt)).getTime();
    return tb - ta;
  });

  const totalCount = sortedAll.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const pageItems  = sortedAll.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  // 현재 페이지 내 읽음/미읽음 분리
  const unreadPageItems = pageItems.filter(n => !n.isRead);
  const readPageItems   = pageItems.filter(n =>  n.isRead);

  // GNB-NOTI-01: 배지에 표시할 전체 읽지 않은 수
  const totalUnreadCount = notifications.filter(n => !n.isRead).length;

  /* ── 뷰포트 크기 감지 ─────────────────────────────── */
  useEffect(() => {
    /**
     * COMP-PAGING-01: resize 이벤트로 뷰포트 변화 감지.
     * 임계값 변경 시 1페이지로 리셋하여 빈 페이지 표시 방지.
     */
    function handleResize() {
      const next = window.innerWidth <= 640 ? 5 : 10;
      setItemsPerPage(prev => {
        if (prev !== next) setCurrentPage(1);
        return next;
      });
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  /* ── Firebase 실시간 구독 ─────────────────────────── */
  useEffect(() => {
    // recipientId 없으면 목 데이터 유지
    if (!recipientId) return;

    try {
      const q = query(
        collection(db, 'notifications'),
        where('recipientId', '==', recipientId),
        orderBy('createdAt', 'desc'),
      );
      unsubRef.current = onSnapshot(
        q,
        snap => {
          // onSnapshot 발화 → 전체 알림 목록 갱신 (실시간)
          setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        err => {
          console.warn('알림 구독 실패, 목 데이터 유지:', err.message);
        },
      );
    } catch (e) {
      console.warn('onSnapshot 설정 실패:', e.message);
    }

    return () => { unsubRef.current?.(); };
  }, [recipientId]);

  /* ── 외부 클릭 시 패널 닫기 ──────────────────────── */
  useEffect(() => {
    if (!isOpen) return;
    function onOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    // 팝업이 열린 직후 바로 등록하면 열기 클릭이 닫기로 처리될 수 있어
    // setTimeout으로 다음 이벤트 루프에 등록
    const tid = setTimeout(() => document.addEventListener('mousedown', onOutside), 0);
    return () => {
      clearTimeout(tid);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [isOpen]);

  /* ── 일괄 읽음 처리 ───────────────────────────────── */
  /**
   * GNB-NOTI-01 일괄 읽음 처리 흐름:
   *   ① 읽지 않은 ID 목록 수집
   *   ② fadingOutIds 설정 → CSS transition으로 fade-out 시작 (350ms)
   *   ③ 350ms 후: 상태에서 isRead = true 로 일괄 업데이트
   *                → 읽은 섹션으로 이동, fadingInIds로 fade-in 시작
   *   ④ Firebase writeBatch 로 Firestore 동기화 (fire-and-forget)
   *   ⑤ 400ms 후: fadingInIds 정리
   */
  const markAllRead = useCallback(() => {
    const unreadIds = notifications.filter(n => !n.isRead).map(n => n.id);
    if (!unreadIds.length) return;

    // ② fade-out 시작
    setFadingOutIds(new Set(unreadIds));

    setTimeout(() => {
      // ③ 상태 업데이트 (읽음으로 전환)
      setNotifications(prev =>
        prev.map(n => unreadIds.includes(n.id) ? { ...n, isRead: true } : n),
      );
      setFadingOutIds(new Set());
      setFadingInIds(new Set(unreadIds)); // 읽은 섹션에서 fade-in

      // ④ Firebase 동기화 (목 데이터는 'mX' prefix → 스킵)
      const firebaseIds = unreadIds.filter(id => !id.startsWith('m'));
      if (recipientId && firebaseIds.length > 0) {
        try {
          const batch = writeBatch(db);
          firebaseIds.forEach(id =>
            batch.update(doc(db, 'notifications', id), { isRead: true }),
          );
          batch.commit().catch(e =>
            console.warn('알림 읽음 처리 Firestore 실패:', e.message),
          );
        } catch (e) {
          console.warn('writeBatch 실패:', e.message);
        }
      }

      // ⑤ fade-in 애니메이션 종료 후 정리
      setTimeout(() => setFadingInIds(new Set()), 400);
    }, 350); // fade-out 지속 시간과 동일
  }, [notifications, recipientId]);

  /* ── 이벤트 핸들러 ────────────────────────────────── */
  function handleBellClick() {
    if (isOpen) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
      setCurrentPage(1);
      // GNB-NOTI-01: 팝업 여는 순간 일괄 읽음 처리
      markAllRead();
    }
  }

  function handleConfirm() {
    // 확인 버튼: 읽음 처리 후 팝업 닫기
    markAllRead();
    setTimeout(() => setIsOpen(false), 400);
  }

  /* ── 페이지 이동 ──────────────────────────────────── */
  function prevPage() { if (currentPage > 1)           setCurrentPage(p => p - 1); }
  function nextPage() { if (currentPage < totalPages)  setCurrentPage(p => p + 1); }

  /* ── 렌더 ─────────────────────────────────────────── */
  return (
    <div className="relative" ref={panelRef}>

      {/* ── 종 아이콘 버튼 ───────────────────────────── */}
      <button
        onClick={handleBellClick}
        className="relative flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/10 transition-colors"
        aria-label={`알림${totalUnreadCount > 0 ? ` (읽지 않은 알림 ${totalUnreadCount}개)` : ''}`}
      >
        <span className="text-2xl select-none">🔔</span>

        {/* GNB-NOTI-01: 읽지 않은 알림 배지 */}
        {totalUnreadCount > 0 && (
          <span
            className="
              absolute -top-1 -right-1
              min-w-[18px] h-[18px] px-1
              flex items-center justify-center
              bg-red-500 text-white text-[10px] font-bold
              rounded-full leading-none shadow-md
              animate-pulse
            "
          >
            {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
          </span>
        )}
      </button>

      {/* ── 팝업 패널 ─────────────────────────────────── */}
      {isOpen && (
        <div
          className="
            absolute right-0 top-12 z-50
            w-80 sm:w-96
            bg-slate-100 border border-slate-200 rounded-2xl
            shadow-2xl shadow-slate-900/20
            overflow-hidden
            animate-slideIn
          "
        >
          {/* 패널 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white">
            <span className="text-sm font-bold text-slate-700">알림</span>
            <span className="text-xs text-slate-400">
              전체 {totalCount}개
            </span>
          </div>

          {/* ── 읽지 않은 알림 섹션 ───────────────────── */}
          {unreadPageItems.length > 0 && (
            <div className="bg-red-50 border-b border-red-100">
              {/* 섹션 타이틀 */}
              <div className="flex items-center gap-2 px-4 py-2 border-b border-red-100/60">
                <span className="text-[11px] font-bold text-red-500 uppercase tracking-wide">
                  읽지 않은 알림
                </span>
                <span className="ml-auto text-[10px] font-semibold text-red-400 bg-red-100 px-2 py-0.5 rounded-full">
                  {unreadPageItems.length}
                </span>
              </div>

              {/* 아이템 목록 */}
              <div className="divide-y divide-red-100/60">
                {unreadPageItems.map(n => (
                  <NotifItem
                    key={n.id}
                    notif={n}
                    isFadingOut={fadingOutIds.has(n.id)}
                    isFadingIn={false}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ── 읽은 알림 섹션 ────────────────────────── */}
          {readPageItems.length > 0 && (
            <div className="bg-white">
              {/* 섹션 타이틀 */}
              <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-100">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  읽은 알림
                </span>
                <span className="ml-auto text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  {readPageItems.length}
                </span>
              </div>

              {/* 아이템 목록 */}
              <div className="divide-y divide-slate-100">
                {readPageItems.map(n => (
                  <NotifItem
                    key={n.id}
                    notif={n}
                    isFadingOut={false}
                    isFadingIn={fadingInIds.has(n.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ── 빈 상태 ───────────────────────────────── */}
          {!unreadPageItems.length && !readPageItems.length && (
            <div className="py-14 text-center bg-white">
              <p className="text-3xl mb-2">🔕</p>
              <p className="text-sm font-medium text-slate-400">알림이 없습니다.</p>
            </div>
          )}

          {/* ── 페이지네이션 컨트롤러 ─────────────────── */}
          {/**
           * COMP-PAGING-01: 전체 알림 수가 현재 임계값(5 or 10)을 초과할 때만 렌더링.
           * Edge Guard: 첫/마지막 페이지 버튼 opacity-30 + pointer-events-none
           */}
          {totalCount > itemsPerPage && (
            <div className="flex items-center justify-center gap-6 px-4 py-2.5 bg-slate-50 border-t border-slate-200">
              {/* ← 이전 */}
              <button
                onClick={prevPage}
                disabled={currentPage === 1}
                className={[
                  'text-sm font-semibold transition-colors',
                  currentPage === 1
                    ? 'opacity-30 pointer-events-none text-slate-400'
                    : 'text-slate-600 hover:text-slate-900 active:scale-95',
                ].join(' ')}
              >
                ← 이전
              </button>

              {/* 현재 페이지 표시 */}
              <span className="text-xs text-slate-400 font-medium tabular-nums select-none">
                {currentPage} / {totalPages}
              </span>

              {/* 다음 → */}
              <button
                onClick={nextPage}
                disabled={currentPage === totalPages}
                className={[
                  'text-sm font-semibold transition-colors',
                  currentPage === totalPages
                    ? 'opacity-30 pointer-events-none text-slate-400'
                    : 'text-slate-600 hover:text-slate-900 active:scale-95',
                ].join(' ')}
              >
                다음 →
              </button>
            </div>
          )}

          {/* ── 확인 버튼 ─────────────────────────────── */}
          <div className="p-3 bg-slate-100 border-t border-slate-200">
            <button
              onClick={handleConfirm}
              className="
                w-full py-3 rounded-xl
                bg-[#003366] hover:bg-[#002244] active:bg-[#001a33]
                text-white text-sm font-bold
                transition-colors shadow-sm
                focus:outline-none focus:ring-2 focus:ring-[#003366]/40
              "
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
