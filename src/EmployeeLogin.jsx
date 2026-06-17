import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT.appspot.com',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const departmentOptions = [
  { label: '소속부서', value: '' },
  { label: '장학팀', value: 'scholarship@sookmyung.ac.kr' },
  { label: '중앙도서관', value: 'library@sookmyung.ac.kr' },
  { label: 'TESOL 행정실', value: 'tesol@sookmyung.ac.kr' },
];

const INITIAL_PASSWORD = 'Sookmyung!';

export default function EmployeeLogin() {
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(''), 4500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleStudentLogin = () => {
    navigate('/login');
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setToastMessage('');

    if (!department) {
      setToastMessage('소속부서를 선택해주세요.');
      return;
    }
    if (!password) {
      setToastMessage('비밀번호를 입력해주세요.');
      passwordRef.current?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      await signInWithEmailAndPassword(auth, department, password);

      if (password === INITIAL_PASSWORD) {
        sessionStorage.setItem('adminInitialPasswordModal', 'true');
      } else {
        sessionStorage.removeItem('adminInitialPasswordModal');
      }

      navigate('/admin/main');
    } catch (error) {
      setToastMessage('비밀번호가 일치하지 않습니다. 다시 확인해 주세요.');
      setPassword('');
      passwordRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 py-8 px-8 text-center">
            <h1 className="text-lg font-semibold text-slate-800">
              숙명여대 국가근로장학생 선발 시스템
            </h1>
          </div>

          <div className="px-8 py-10">
            {toastMessage && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {toastMessage}
              </div>
            )}

            <div className="mb-8 rounded-3xl border border-slate-200 bg-slate-50 p-6">
              <h2 className="text-xl font-semibold text-slate-900 mb-6">교직원 로그인</h2>

              <label className="block text-sm font-medium text-slate-600 mb-2">
                소속부서
              </label>
              <div className="relative mb-6">
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="appearance-none w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 pr-10 text-slate-800 shadow-sm focus:border-slate-400 focus:outline-none"
                >
                  {departmentOptions.map((item) => (
                    <option key={item.value || 'empty'} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
                  ▼
                </span>
              </div>

              <label className="block text-sm font-medium text-slate-600 mb-2">
                비밀번호
              </label>
              <input
                ref={passwordRef}
                type="password"
                placeholder="비밀번호"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-slate-900 shadow-sm focus:border-slate-400 focus:outline-none"
              />
            </div>

            <button
              onClick={handleLogin}
              disabled={isSubmitting}
              className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-white font-semibold shadow-md transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? '로그인 중...' : '로그인'}
            </button>

            <button
              onClick={handleStudentLogin}
              type="button"
              className="mt-4 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-slate-700 font-semibold transition hover:bg-slate-50"
            >
              학생 로그인
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
