import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminMain from './AdminMain';
import ApplicantManagement from './ApplicantManagement';
import EmployeeLogin from './EmployeeLogin';

export default function App() {
  const staffEmail = sessionStorage.getItem('adminStaffEmail');

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<EmployeeLogin />} />
        <Route path="/admin/main" element={<AdminMain />} />
        <Route path="/admin/applicants" element={<ApplicantManagement />} />
        <Route
          path="/"
          element={
            staffEmail ? <Navigate to="/admin/applicants" replace /> : <Navigate to="/login" replace />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
