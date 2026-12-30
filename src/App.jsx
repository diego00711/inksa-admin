import { lazy, Suspense, useState, useContext, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { NotificationContext } from './context/NotificationContext';
import { Notifications } from './components/Notifications';
import WakingUpScreen from './components/WakingUpScreen';

// --- Components (NOT lazy) ---
import { AdminLayout } from './pages/AdminLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

// --- Lazy-loaded pages ---
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const UserMetricsPage = lazy(() => import('./pages/UserMetricsPage'));
const ProntidaoPage = lazy(() => import('./pages/ProntidaoPage'));
const RifaPage = lazy(() => import('./pages/RifaPage'));
const CarrinhosPage = lazy(() => import('./pages/CarrinhosPage'));
const PedidosPage = lazy(() => import('./pages/PedidosPage'));
const NuncaPediuPage = lazy(() => import('./pages/NuncaPediuPage'));
const ProspeccaoPage = lazy(() => import('./pages/ProspeccaoPage'));
const UsuariosPage = lazy(() => import('./pages/UsuariosPage').then(m => ({ default: m.UsuariosPage })));
const RestaurantesPage = lazy(() => import('./pages/RestaurantesPage').then(m => ({ default: m.RestaurantesPage })));
const EvaluationsPage = lazy(() => import('./pages/EvaluationsPage'));
const GamificationPage = lazy(() => import('./pages/GamificationPage'));
const BannerManagementPage = lazy(() => import('./pages/BannerManagementPage'));
const CouponsPage = lazy(() => import('./pages/CouponsPage'));
const RewardsManagementPage = lazy(() => import('./pages/RewardsManagementPage'));
const LogsPage = lazy(() => import('./pages/LogsPage'));
const AdminsPage = lazy(() => import('./pages/AdminsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const FinanceDashboard = lazy(() => import('./pages/FinanceDashboard'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const OcorrenciasPage = lazy(() => import('./pages/OcorrenciasPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const IntegrationsPage = lazy(() => import('./pages/IntegrationsPage'));
const FinanceiroPayouts = lazy(() => import('./pages/FinanceiroPayouts'));
const CashDebtsPage = lazy(() => import('./pages/CashDebtsPage'));
const ClubLevelsPage = lazy(() => import('./pages/ClubLevelsPage'));
const ReferralsPage = lazy(() => import('./pages/ReferralsPage'));
const CampanhasPage = lazy(() => import('./pages/CampanhasPage'));
const InksaSocialPage = lazy(() => import('./pages/InksaSocialPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
// Painel de parede do escritório: fica fora do AdminLayout (tela cheia, sem menu)
const TvPage = lazy(() => import('./pages/TvPage'));
// Mapa de parede: irmão do /tv. Aquele responde "quanto", este responde "onde".
const TvMapaPage = lazy(() => import('./pages/TvMapaPage'));

const PageLoader = () => (
  <div className="flex h-screen items-center justify-center bg-gray-50">
    <div className="w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin" />
  </div>
);

function AuthUnauthorizedListener() {
  const { notify } = useContext(NotificationContext);
  const navigate = useNavigate();

  useEffect(() => {
    function handleUnauthorized() {
      notify('Sessão expirada, faça login novamente', 'error', 6000);
      navigate('/login', { replace: true });
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [notify, navigate]);

  return null;
}

function AdminApp() {
  const [serverReady, setServerReady] = useState(false);
  const handleServerReady = useCallback(() => setServerReady(true), []);

  return (
    <>
      <WakingUpScreen onReady={handleServerReady} />
      <AuthUnauthorizedListener />
      <Notifications />
      {serverReady && (
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/tv" element={<TvPage />} />
              <Route path="/tv/mapa" element={<TvMapaPage />} />
              <Route element={<AdminLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/pedidos" element={<PedidosPage />} />
                <Route path="/metricas" element={<UserMetricsPage />} />
                <Route path="/prontidao" element={<ProntidaoPage />} />
                <Route path="/rifa" element={<RifaPage />} />
                <Route path="/carrinhos" element={<CarrinhosPage />} />
                <Route path="/nunca-pediu" element={<NuncaPediuPage />} />
                <Route path="/prospeccao" element={<ProspeccaoPage />} />
                <Route path="/usuarios" element={<UsuariosPage />} />
                <Route path="/restaurantes" element={<RestaurantesPage />} />
                <Route path="/avaliacoes" element={<EvaluationsPage />} />
                <Route path="/gamificacao" element={<GamificationPage />} />
                <Route path="/banners" element={<BannerManagementPage />} />
                <Route path="/cupons" element={<CouponsPage />} />
                <Route path="/recompensas" element={<RewardsManagementPage />} />
                <Route path="/clube" element={<ClubLevelsPage />} />
                <Route path="/indicacoes" element={<ReferralsPage />} />
                <Route path="/campanhas" element={<CampanhasPage />} />
                <Route path="/social" element={<InksaSocialPage />} />
                <Route path="/logs" element={<LogsPage />} />
                <Route path="/admins" element={<AdminsPage />} />
                <Route path="/administradores" element={<AdminsPage />} />
                <Route path="/relatorios" element={<ReportsPage />} />
                <Route path="/financeiro" element={<FinanceDashboard />} />
                <Route path="/financeiro/payouts" element={<FinanceiroPayouts />} />
                <Route path="/financeiro/dividas" element={<CashDebtsPage />} />
                <Route path="/ocorrencias" element={<OcorrenciasPage />} />
                <Route path="/suporte" element={<SupportPage />} />
                <Route path="/configuracoes" element={<SettingsPage />} />
                <Route path="/integracoes" element={<IntegrationsPage />} />
                <Route path="/perfil" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      )}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
          <AdminApp />
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
