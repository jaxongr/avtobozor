import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuthStore } from '@/store/auth';
import AppLayout from '@/components/layout/AppLayout';

const LoginPage = lazy(() => import('@/pages/login/LoginPage'));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const ListingsPage = lazy(() => import('@/pages/listings/ListingsPage'));
const PaymentsPage = lazy(() => import('@/pages/payments/PaymentsPage'));
const SmsStudioPage = lazy(() => import('@/pages/sms/SmsStudioPage'));
const MonitoringPage = lazy(() => import('@/pages/monitoring/MonitoringPage'));
const ServicesPage = lazy(() => import('@/pages/services/ServicesPage'));
const AnalyticsPage = lazy(() => import('@/pages/analytics/AnalyticsPage'));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'));

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

const Loading = () => (
  <div style={{ display: 'grid', placeItems: 'center', height: '100vh' }}>
    <Spin size="large" />
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="listings" element={<ListingsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="sms" element={<SmsStudioPage />} />
          <Route path="monitoring" element={<MonitoringPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
