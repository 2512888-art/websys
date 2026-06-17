import { useEffect, useState } from 'react';
import NotificationBell from './components/NotificationPanel';

export default function AdminMain() {
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

  useEffect(() => {
    const showModal = sessionStorage.getItem('adminInitialPasswordModal') === 'true';
    if (showModal) {
      setIsSecurityModalOpen(true);
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-[#cfe3f8] bg-[#002244] text-white shadow-lg shadow-[#003366]/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <h1
            className="cursor-pointer select-none text-base font-bold tracking-wide transition hover:opacity-80 sm:text-lg"
            onClick={() => {
              window.location.href = '/admin/main';
            }}
            title="교직원 메인으로 이동"
          >
            숙명여대 근로장학 선발 시스템 (교직원)
          </h1>
          {/* GNB 알림 벨: staffEmail을 recipientId로 전달 */}
          <NotificationBell recipientId={sessionStorage.getItem('adminStaffEmail') ?? undefined} />
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <header className="mb-10 text-center">
          <p className="text-sm text-slate-500">교직원 전용 관리 페이지</p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">교직원 메인</h1>
        </header>

        <div className="grid gap-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">환영합니다.</h2>
            <p className="mt-3 text-slate-600">
              초기 비밀번호를 사용 중이면 이 페이지 진입 시 보안 알림이 표시됩니다.
            </p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <p className="text-slate-700">여기서 부서별 관리 기능을 구현하세요.</p>
          </div>
        </div>
      </div>

      {isSecurityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-8 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-amber-600">
                  🔒 보안을 위한 최초 비밀번호 변경
                </p>
                <h2 className="mt-4 text-2xl font-bold text-slate-900">
                  계정 보안 강화 안내
                </h2>
              </div>
              <button
                onClick={() => setIsSecurityModalOpen(false)}
                className="rounded-full bg-slate-100 px-3 py-2 text-slate-500 transition hover:bg-slate-200"
              >
                닫기
              </button>
            </div>

            <div className="mt-6 space-y-4 text-slate-600">
              <p>
                현재 초기 비밀번호를 사용 중입니다. 서비스 안전을 위해 비밀번호를 빠르게 변경하는 것을 권장합니다.
              </p>
              <p>그러나 지금은 변경하지 않고도 계속 사용할 수 있습니다.</p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => setIsSecurityModalOpen(false)}
                className="w-full rounded-2xl bg-slate-900 px-5 py-3 text-white font-semibold transition hover:bg-slate-800"
              >
                다음에 변경하기
              </button>
              <button
                onClick={() => setIsSecurityModalOpen(false)}
                className="w-full rounded-2xl border border-slate-300 bg-white px-5 py-3 text-slate-700 font-semibold transition hover:bg-slate-50"
              >
                비밀번호 변경하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
