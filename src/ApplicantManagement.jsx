import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';

const departmentMap = {
  'scholarship@sookmyung.ac.kr': '학생지원과',
  'library@sookmyung.ac.kr': '중앙도서관',
  'tesol@sookmyung.ac.kr': 'TESOL 행정팀',
};

const applicationStatusOptions = [
  { label: '보류', value: 'pending', className: 'bg-amber-100 text-amber-800 ring-amber-200' },
  { label: '합격', value: 'accepted', className: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
  { label: '불합격', value: 'rejected', className: 'bg-rose-100 text-rose-800 ring-rose-200' },
];

const normalizeDate = (value) => {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const normalizeDeadline = (value) => {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();

  if (typeof value === 'string') {
    const fullMatch = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
    const shortMatch = /^([0-9]{2})-([0-9]{2})-([0-9]{2})$/.exec(value);
    if (fullMatch) return new Date(`${fullMatch[1]}-${fullMatch[2]}-${fullMatch[3]}T23:59:59`);
    if (shortMatch) return new Date(`20${shortMatch[1]}-${shortMatch[2]}-${shortMatch[3]}T23:59:59`);
  }

  return normalizeDate(value);
};

const getTodayStart = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const isActiveAnnouncement = (announcement) => {
  const deadline = normalizeDeadline(announcement.deadline ?? announcement.deadlineAt ?? announcement.endDate);
  if (announcement.isClosed || announcement.closed || announcement.status === 'closed' || announcement.isActive === false) {
    return false;
  }
  return !deadline || deadline >= getTodayStart();
};

const normalizeSlot = (slot) => {
  if (slot == null) return '';
  if (typeof slot === 'string' || typeof slot === 'number') return String(slot);

  const day = slot.dayIndex ?? slot.day ?? slot.weekday ?? slot.dayOfWeek;
  const hour = slot.hour ?? slot.time ?? slot.period ?? slot.startHour;
  return `${day}-${hour}`;
};

const calculateTimeMatchScore = (preferredTimetable, availableTimetable) => {
  if (!Array.isArray(preferredTimetable) || preferredTimetable.length === 0) return 0;
  if (!Array.isArray(availableTimetable) || availableTimetable.length === 0) return 0;

  const preferredSlots = new Set(preferredTimetable.map(normalizeSlot));
  return availableTimetable.reduce((score, slot) => {
    return preferredSlots.has(normalizeSlot(slot)) ? score + 1 : score;
  }, 0);
};

const formatDate = (value) => {
  const date = normalizeDate(value);
  if (!date) return '-';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
};

const getRowsPerPage = () => {
  const width = window.innerWidth;
  if (width >= 1280) return 10;
  if (width >= 1024) return 8;
  return 6;
};

const getApplicationStatus = (item) => item.selectionStatus ?? item.applicationStatus ?? item.status ?? 'pending';
const getReadState = (item) => Boolean(item.read ?? item.isRead ?? item.viewedAt);
const getSubmittedAt = (item) => normalizeDate(item.submittedAt ?? item.createdAt ?? item.appliedAt) ?? new Date(0);
const getAvailableTimetable = (item) =>
  item.availableTimetable ?? item.availableTimes ?? item.timetable ?? item.studentTimetable ?? [];

export default function ApplicantManagement() {
  const staffEmail = sessionStorage.getItem('adminStaffEmail') || 'scholarship@sookmyung.ac.kr';
  const departmentTitle = departmentMap[staffEmail] || '관리자';
  const location = useLocation();
  const navigate = useNavigate();

  const [announcements, setAnnouncements] = useState([]);
  const [applications, setApplications] = useState([]);
  const [filters, setFilters] = useState({ announcementIds: [], statuses: applicationStatusOptions.map((item) => item.value) });
  const [isSortingByScore, setIsSortingByScore] = useState(false);
  const [isAnnouncementDropdownOpen, setIsAnnouncementDropdownOpen] = useState(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(() => getRowsPerPage());
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const routeSelectedAnnouncementIds = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const values = [
      params.get('announcementId'),
      params.get('announcementTitle'),
      location.state?.announcementId,
      location.state?.announcementTitle,
    ];
    if (Array.isArray(location.state?.announcementIds)) values.push(...location.state.announcementIds);
    return values.filter(Boolean);
  }, [location.search, location.state]);

  useEffect(() => {
    const handleResize = () => {
      setRowsPerPage(getRowsPerPage());
      setPage(1);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const announcementQuery = query(collection(db, 'announcements'), where('department', '==', staffEmail));
        const applicationQuery = query(collection(db, 'applications'), where('department', '==', staffEmail));
        const [announcementSnapshot, applicationSnapshot] = await Promise.all([
          getDocs(announcementQuery),
          getDocs(applicationQuery),
        ]);

        const activeAnnouncements = announcementSnapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter(isActiveAnnouncement)
          .sort((a, b) => getSubmittedAt(b) - getSubmittedAt(a));

        const announcementIdSet = new Set(activeAnnouncements.map((item) => item.id));
        const applicationRows = applicationSnapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((item) => announcementIdSet.has(item.announcementId));

        setAnnouncements(activeAnnouncements);
        setApplications(applicationRows);
      } catch (error) {
        console.error('Failed to load applicant management data:', error);
        setErrorMessage('지원자 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [staffEmail]);

  useEffect(() => {
    if (announcements.length === 0) return;

    const routeMatchedIds = announcements
      .filter((announcement) => {
        return routeSelectedAnnouncementIds.some((value) => value === announcement.id || value === announcement.title);
      })
      .map((announcement) => announcement.id);

    setFilters((prev) => {
      if (prev.announcementIds.length > 0) return prev;
      return {
        ...prev,
        announcementIds: routeMatchedIds.length > 0 ? routeMatchedIds : announcements.map((item) => item.id),
      };
    });
  }, [announcements, routeSelectedAnnouncementIds]);

  const announcementMap = useMemo(() => {
    return new Map(announcements.map((announcement) => [announcement.id, announcement]));
  }, [announcements]);

  const filteredApplications = useMemo(() => {
    const selectedAnnouncementSet = new Set(filters.announcementIds);
    const selectedStatusSet = new Set(filters.statuses);

    const rows = applications
      .filter((item) => selectedAnnouncementSet.has(item.announcementId))
      .filter((item) => selectedStatusSet.has(getApplicationStatus(item)))
      .map((item) => {
        const announcement = announcementMap.get(item.announcementId);
        const preferredTimetable = Array.isArray(announcement?.preferredTimetable) ? announcement.preferredTimetable : [];
        const hasPreferredTimetable = preferredTimetable.length > 0;

        return {
          ...item,
          read: getReadState(item),
          status: getApplicationStatus(item),
          announcementTitle: announcement?.title ?? item.announcementTitle ?? '제목 없는 공고',
          hasPreferredTimetable,
          timeMatchScore: hasPreferredTimetable
            ? calculateTimeMatchScore(preferredTimetable, getAvailableTimetable(item))
            : 0,
          submittedAtValue: getSubmittedAt(item),
        };
      });

    return rows.sort((a, b) => {
      const readPriority = Number(a.read) - Number(b.read);
      if (readPriority !== 0) return readPriority;

      if (isSortingByScore) {
        const scoreDiff = b.timeMatchScore - a.timeMatchScore;
        if (scoreDiff !== 0) return scoreDiff;
      }

      return b.submittedAtValue - a.submittedAtValue;
    });
  }, [applications, announcementMap, filters, isSortingByScore]);

  const pagination = useMemo(() => {
    const total = filteredApplications.length;
    const maxPage = Math.max(1, Math.ceil(total / rowsPerPage));
    const currentPage = Math.min(page, maxPage);
    const startIndex = (currentPage - 1) * rowsPerPage;

    return {
      total,
      maxPage,
      currentPage,
      pagedRows: filteredApplications.slice(startIndex, startIndex + rowsPerPage),
    };
  }, [filteredApplications, page, rowsPerPage]);

  useEffect(() => {
    if (page > pagination.maxPage) setPage(pagination.maxPage);
  }, [page, pagination.maxPage]);

  const toggleAnnouncement = (id) => {
    setFilters((prev) => ({
      ...prev,
      announcementIds: prev.announcementIds.includes(id)
        ? prev.announcementIds.filter((item) => item !== id)
        : [...prev.announcementIds, id],
    }));
    setPage(1);
  };

  const toggleStatus = (status) => {
    setFilters((prev) => ({
      ...prev,
      statuses: prev.statuses.includes(status)
        ? prev.statuses.filter((item) => item !== status)
        : [...prev.statuses, status],
    }));
    setPage(1);
  };

  const logout = () => {
    sessionStorage.removeItem('adminStaffEmail');
    sessionStorage.removeItem('adminInitialPasswordModal');
    navigate('/login');
  };

  const selectedAnnouncementLabel =
    filters.announcementIds.length === announcements.length
      ? '전체 공고'
      : `${filters.announcementIds.length}개 공고`;
  const selectedStatusLabel =
    filters.statuses.length === applicationStatusOptions.length ? '전체 상태' : `${filters.statuses.length}개 상태`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-[#cfe3f8] bg-[#002244] text-white shadow-lg shadow-[#003366]/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <h1
            className="cursor-pointer select-none text-base font-bold tracking-wide transition hover:opacity-80 sm:text-lg"
            onClick={() => navigate('/admin/main')}
            title="교직원 메인으로 이동"
          >
            숙명여대 근로장학 선발 시스템 (교직원)
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-blue-50">{departmentTitle}</span>
            <button
              type="button"
              aria-label="알림"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-lg transition hover:bg-white/20"
            >
              🔔
            </button>
            <button type="button" onClick={logout} className="font-semibold text-blue-50 underline-offset-4 hover:underline">
              로그아웃
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-7 lg:px-8">
        <section className="mb-5 flex flex-col gap-2">
          <p className="text-sm font-semibold text-[#1763a6]">Applicant Management</p>
          <h2 className="text-2xl font-black text-slate-950">지원자 관리</h2>
        </section>

        <section className="mb-5 rounded-lg border border-[#cfe3f8] bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-col gap-3 md:flex-row">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsAnnouncementDropdownOpen((open) => !open)}
                  className="flex min-w-[260px] items-center justify-between gap-4 rounded-md border border-[#b8d6f2] bg-[#f8fbff] px-4 py-2.5 text-left text-sm font-semibold text-[#003366] transition hover:border-[#003366]"
                >
                  <span>ㅁ 공고 제목 별 필터: {selectedAnnouncementLabel}</span>
                  <span aria-hidden="true">▾</span>
                </button>
                {isAnnouncementDropdownOpen && (
                  <div className="absolute left-0 z-20 mt-2 max-h-72 w-full overflow-auto rounded-lg border border-[#cfe3f8] bg-white p-3 shadow-xl">
                    {announcements.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-slate-500">진행 중인 공고가 없습니다.</p>
                    ) : (
                      announcements.map((announcement) => (
                        <label key={announcement.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-blue-50">
                          <input
                            type="checkbox"
                            checked={filters.announcementIds.includes(announcement.id)}
                            onChange={() => toggleAnnouncement(announcement.id)}
                            className="h-4 w-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                          />
                          <span className="truncate text-sm text-slate-700">{announcement.title}</span>
                        </label>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsStatusDropdownOpen((open) => !open)}
                  className="flex min-w-[220px] items-center justify-between gap-4 rounded-md border border-[#b8d6f2] bg-[#f8fbff] px-4 py-2.5 text-left text-sm font-semibold text-[#003366] transition hover:border-[#003366]"
                >
                  <span>ㅁ 상태 별 필터: {selectedStatusLabel}</span>
                  <span aria-hidden="true">▾</span>
                </button>
                {isStatusDropdownOpen && (
                  <div className="absolute left-0 z-20 mt-2 w-full rounded-lg border border-[#cfe3f8] bg-white p-3 shadow-xl">
                    {applicationStatusOptions.map((option) => (
                      <label key={option.value} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-blue-50">
                        <input
                          type="checkbox"
                          checked={filters.statuses.includes(option.value)}
                          onChange={() => toggleStatus(option.value)}
                          className="h-4 w-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                        />
                        <span className="text-sm text-slate-700">{option.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <label className="flex w-full items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 md:w-auto">
              <span>ㅁ 시간표 매칭 점수 높은 순</span>
              <input
                type="checkbox"
                checked={isSortingByScore}
                onChange={(event) => {
                  setIsSortingByScore(event.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
              />
            </label>
          </div>
        </section>

        <section className="mb-3 grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-lg border border-[#d8e8f8] bg-white px-4 py-3">
            <p className="text-slate-500">활성 공고</p>
            <p className="mt-1 text-xl font-black text-[#003366]">{announcements.length}개</p>
          </div>
          <div className="rounded-lg border border-[#d8e8f8] bg-white px-4 py-3">
            <p className="text-slate-500">필터 적용 지원자</p>
            <p className="mt-1 text-xl font-black text-[#003366]">{filteredApplications.length}명</p>
          </div>
          <div className="rounded-lg border border-[#d8e8f8] bg-white px-4 py-3">
            <p className="text-slate-500">페이지당 노출</p>
            <p className="mt-1 text-xl font-black text-[#003366]">{rowsPerPage}행</p>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-[#cfe3f8] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[920px]">
              <div className="flex bg-[#eff6ff] text-xs font-black uppercase tracking-wide text-[#003366]">
                <div className="min-w-0 flex-1 px-4 py-3">공고 제목</div>
                <div className="w-[96px] shrink-0 px-4 py-3">읽음 여부</div>
                <div className="w-[110px] shrink-0 px-4 py-3">상태</div>
                <div className="w-[150px] shrink-0 px-4 py-3">시간표 매칭 점수</div>
                <div className="w-[170px] shrink-0 px-4 py-3">지원자명 (학번)</div>
                <div className="w-[120px] shrink-0 px-4 py-3">지원서 보기</div>
              </div>

              {isLoading && <div className="px-4 py-16 text-center text-sm text-slate-500">지원자 데이터를 불러오는 중입니다...</div>}
              {!isLoading && errorMessage && <div className="px-4 py-16 text-center text-sm text-rose-600">{errorMessage}</div>}
              {!isLoading && !errorMessage && pagination.pagedRows.length === 0 && (
                <div className="px-4 py-16 text-center text-sm text-slate-500">선택된 필터에 해당하는 지원자가 없습니다.</div>
              )}

              {!isLoading &&
                !errorMessage &&
                pagination.pagedRows.map((item) => {
                  const statusOption = applicationStatusOptions.find((option) => option.value === item.status);

                  return (
                    <div key={item.id} className="flex min-h-[72px] items-center border-t border-slate-200 text-sm text-slate-700 hover:bg-slate-50">
                      <div className="min-w-0 flex-1 px-4 py-3">
                        <p className="overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-slate-950">
                          {item.announcementTitle}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">지원 등록일 {formatDate(item.submittedAtValue)}</p>
                      </div>
                      <div className="w-[96px] shrink-0 px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                            item.read ? 'bg-violet-100 text-violet-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {item.read ? '🟣 읽음' : '🔴 읽지 않음'}
                        </span>
                      </div>
                      <div className="w-[110px] shrink-0 px-4 py-3">
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${statusOption?.className ?? 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                          {statusOption?.label ?? '보류'}
                        </span>
                      </div>
                      <div className="w-[150px] shrink-0 px-4 py-3 font-bold text-[#003366]">
                        {item.hasPreferredTimetable ? item.timeMatchScore : '-'}
                      </div>
                      <div className="w-[170px] shrink-0 px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.applicantName ?? item.studentName ?? item.name ?? '이름 없음'}</p>
                        <p className="mt-1 text-xs text-slate-500">{item.studentId ?? item.studentNumber ?? '-'}</p>
                      </div>
                      <div className="w-[120px] shrink-0 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/applicant/${item.id}`)}
                          className="rounded-md bg-[#003366] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#001f3d]"
                        >
                          보기
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#cfe3f8] bg-slate-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              전체 {pagination.total}명 · {pagination.currentPage} / {pagination.maxPage} 페이지
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.currentPage === 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                ← 이전
              </button>
              <button
                type="button"
                disabled={pagination.currentPage === pagination.maxPage}
                onClick={() => setPage((prev) => Math.min(pagination.maxPage, prev + 1))}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                다음 →
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
