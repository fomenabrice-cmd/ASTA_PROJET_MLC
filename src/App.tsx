/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AttendanceProvider } from './context/AttendanceContext';
import { RatingProvider } from './context/RatingSupabaseContext';
import { RegistrationProvider } from './context/RegistrationContext';
import { PreRegistrationProvider } from './context/PreRegistrationContext';
import { Notification, NotificationProvider, useNotifications } from './context/NotificationContext';
import { PedagogyProvider } from './context/PedagogyContext';
import { usePresence } from './hooks/usePresence';
import { ErrorBoundary } from './components/ErrorBoundary';

const DashboardLiveView = lazy(() => import('./views/Dashboard/DashboardLiveView').then(m => ({ default: m.DashboardLiveView })));
const UsersView = lazy(() => import('./views/Users/UsersView').then(m => ({ default: m.UsersView })));
const PedagogyView = lazy(() => import('./views/Pedagogy/PedagogyView').then(m => ({ default: m.PedagogyView })));
const SessionManager = lazy(() => import('./views/Sessions/SessionManager').then(m => ({ default: m.SessionManager })));
const RegistrationValidation = lazy(() => import('./views/Finance/RegistrationValidation').then(m => ({ default: m.RegistrationValidation })));
const PreRegistrationView = lazy(() => import('./views/Admin/PreRegistrationView').then(m => ({ default: m.PreRegistrationView })));
const InternshipView = lazy(() => import('./views/Internships/InternshipView').then(m => ({ default: m.InternshipView })));
const DefenseSessionsView = lazy(() => import('./views/Defenses/DefenseSessionsView').then(m => ({ default: m.DefenseSessionsView })));
const ManageCoursesView = lazy(() => import('./views/Admin/ManageCoursesView').then(m => ({ default: m.ManageCoursesView })));
const ShopOrdersView = lazy(() => import('./views/Admin/ShopOrdersView').then(m => ({ default: m.ShopOrdersView })));
const AttendanceSync = lazy(() => import('./views/Attendance/AttendanceSync').then(m => ({ default: m.AttendanceSync })));
const RatingSystem = lazy(() => import('./views/Ratings/RatingSystem').then(m => ({ default: m.RatingSystem })));
const CoursePurchaseView = lazy(() => import('./views/Finance/CoursePurchaseView').then(m => ({ default: m.CoursePurchaseView })));
const FinanceLiveView = lazy(() => import('./views/Finance/FinanceLiveView').then(m => ({ default: m.FinanceLiveView })));
const RoleSettingsView = lazy(() => import('./views/Admin/RoleSettingsView').then(m => ({ default: m.RoleSettingsView })));
const MyProfileView = lazy(() => import('./views/Profile/MyProfileView').then(m => ({ default: m.MyProfileView })));
const MessagingView = lazy(() => import('./views/Messages/MessagingView').then(m => ({ default: m.MessagingView })));
const TrainerPedagogyView = lazy(() => import('./views/Trainer/TrainerPedagogyView').then(m => ({ default: m.TrainerPedagogyView })));
const LoginView = lazy(() => import('./views/Auth/LoginView').then(m => ({ default: m.LoginView })));
const StudentProfileView = lazy(() => import('./views/Student/StudentProfileView').then(m => ({ default: m.StudentProfileView })));
const LandingView = lazy(() => import('./views/Public/LandingView').then(m => ({ default: m.LandingView })));
const PublicRegistration = lazy(() => import('./views/Public/PublicRegistration').then(m => ({ default: m.PublicRegistration })));
import { User } from './views/Auth/types';
import { ConnectivityBadge } from './components/ui/ConnectivityBadge';
import { loadRoleAccessSettings, fetchRoleAccessFromSupabase, VIEW_CATALOG, type AppViewId } from './lib/roleAccess';
import { MessagingDropdown } from './components/messaging/MessagingDropdown';
import { Modal } from './components/ui/Modal';
import {
  Bell,
  BookCheck,
  BriefcaseBusiness,
  Building2,
  CalendarRange,
  CheckCircle2,
  Clock,
  FileBadge2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  ShoppingCart,
  Star,
  UserPlus,
  Users,
  Wallet,
  X,
  AlertCircle,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getCurrentAppUser, logoutCurrentUser } from './services/authService';
import { isSupabaseConfigured } from './lib/supabase';

type ViewType =
  | 'dashboard'
  | 'users'
  | 'pedagogy'
  | 'finance'
  | 'purchase'
  | 'sessions'
  | 'attendance'
  | 'ratings'
  | 'registration'
  | 'preregistration'
  | 'internships'
  | 'defenses'
  | 'manage_courses'
  | 'shop_orders'
  | 'messaging'
  | 'myprofile'
  | 'settings';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authBootstrapping, setAuthBootstrapping] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const currentView = (location.pathname.replace('/', '') || 'dashboard') as ViewType;
  const setCurrentView = (v: ViewType) => navigate('/' + v);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 768);
  const [isPublicRegistration, setIsPublicRegistration] = useState(false);
  const [isLandingMode, setIsLandingMode] = useState(true);

  useEffect(() => {
    let alive = true;

    const restoreSession = async () => {
      try {
        // Sync role access settings from DB at startup
        await fetchRoleAccessFromSupabase();
        
        const nextUser = await getCurrentAppUser();
        if (alive) {
          setUser(nextUser as User | null);
        }
      } catch {
        if (alive) {
          setUser(null);
        }
      } finally {
        if (alive) {
          setAuthBootstrapping(false);
        }
      }
    };

    restoreSession();
    return () => {
      alive = false;
    };
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl border border-red-100 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
            <ShieldAlert className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="mb-2 text-xl font-bold text-slate-900">Configuration Requise</h1>
          <p className="mb-6 text-slate-600">
            Les variables d'environnement Supabase sont manquantes. Veuillez configurer 
            <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-red-600">VITE_SUPABASE_URL</code> et 
            <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-red-600">VITE_SUPABASE_ANON_KEY</code> 
            dans les paramètres de l'application.
          </p>
          <div className="rounded-lg bg-slate-50 p-4 text-left text-sm text-slate-500">
            <p className="font-semibold text-slate-700 mb-1">Comment corriger :</p>
            <ol className="list-decimal ml-4 space-y-1">
              <li>Ouvrez le menu <strong>Paramètres</strong></li>
              <li>Allez dans <strong>Secrets & Variables</strong></li>
              <li>Ajoutez les clés manquantes</li>
              <li>L'application redémarrera automatiquement</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <NotificationProvider>
      <NotificationAuthSync role={user?.role ?? null} />
      <RegistrationProvider>
        <PedagogyProvider>
          <PreRegistrationProvider>
            <AttendanceProvider>
              <RatingProvider>
                {authBootstrapping ? (
                  <div className="flex min-h-screen items-center justify-center bg-slate-50">
                    <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-slate-600 shadow-sm">
                      Verification de la session...
                    </div>
                  </div>
                ) : isPublicRegistration ? (
                  <Suspense fallback={<div>Loading...</div>}>
                    <PublicRegistration onBackToLogin={() => {
                      setIsPublicRegistration(false);
                      setIsLandingMode(false);
                    }} />
                  </Suspense>
                ) : !user ? (
                  <Suspense fallback={<div>Loading...</div>}>
                    {isLandingMode ? (
                      <LandingView 
                        onStartAuth={() => setIsLandingMode(false)} 
                        onStartRegistration={() => {
                          setIsLandingMode(false);
                          setIsPublicRegistration(true);
                        }} 
                      />
                    ) : (
                      <LoginView 
                        onLogin={(nextUser) => setUser(nextUser)} 
                        onPublicRegistration={() => setIsPublicRegistration(true)} 
                      />
                    )}
                  </Suspense>
                ) : (
                  <AppLayout
                    user={user}
                    setUser={setUser}
                    currentView={currentView}
                    setCurrentView={setCurrentView}
                    isSidebarOpen={isSidebarOpen}
                    setIsSidebarOpen={setIsSidebarOpen}
                  />
                )}
              </RatingProvider>
            </AttendanceProvider>
          </PreRegistrationProvider>
        </PedagogyProvider>
      </RegistrationProvider>
    </NotificationProvider>
  );
}

function NotificationAuthSync({ role }: { role: User['role'] | null }) {
  const { setActiveRole } = useNotifications();

  useEffect(() => {
    setActiveRole(role);
  }, [role, setActiveRole]);

  return null;
}

interface AppLayoutProps {
  user: User;
  setUser: (user: User | null) => void;
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
}

function AppLayout({
  user,
  setUser,
  currentView,
  setCurrentView,
  isSidebarOpen,
  setIsSidebarOpen,
}: AppLayoutProps) {
  usePresence(Boolean(user));
  const { t, i18n } = useTranslation();
  const { notifications, unreadCount, markAsRead, clearAll, setToastActionHandler, loading: notificationsLoading, error: notificationsError } = useNotifications();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMessagingOpen, setIsMessagingOpen] = useState(false);
  const [isNotificationsHistoryOpen, setIsNotificationsHistoryOpen] = useState(false);
  const [roleAccessVersion, setRoleAccessVersion] = useState(0);
  const [viewKey, setViewKey] = useState(0);
  const isSuperadmin = user.email.trim().toLowerCase() === (import.meta.env.VITE_SUPERADMIN_EMAIL || '').toLowerCase();

  useEffect(() => {
    const handleRoleAccessUpdate = () => setRoleAccessVersion((value) => value + 1);
    window.addEventListener('asta:role-access-updated', handleRoleAccessUpdate as EventListener);
    return () => window.removeEventListener('asta:role-access-updated', handleRoleAccessUpdate as EventListener);
  }, []);

  const navItems = useMemo(
    () => getNavItems(t, user.role, user.email, user.customRoleKey, roleAccessVersion),
    [roleAccessVersion, t, user.customRoleKey, user.email, user.role]
  );
  const allowedViews = useMemo(() => new Set(navItems.map((item) => item.id)), [navItems]);

  useEffect(() => {
    if (currentView === 'myprofile') {
      return;
    }
    if (!allowedViews.has(currentView)) {
      setCurrentView(navItems[0]?.id ?? 'dashboard');
    }
  }, [allowedViews, currentView, navItems, setCurrentView]);

  const handleNotificationClick = useCallback((notification: Notification) => {
    markAsRead(notification.id);

    let destination: ViewType = notification.targetView || 'dashboard';
    if (!notification.targetView) {
      const text = `${notification.title} ${notification.message}`.toLowerCase();
      if (text.includes('inscription')) {
        destination = 'registration';
      } else if (text.includes('paiement')) {
        destination = 'finance';
      } else if (text.includes('cours')) {
        destination = 'pedagogy';
      }
    }

    setCurrentView(allowedViews.has(destination) ? destination : 'dashboard');
    setIsNotificationsOpen(false);
    setIsNotificationsHistoryOpen(false);
  }, [allowedViews, markAsRead, setCurrentView]);

  const handleClearNotifications = () => {
    clearAll();
    setIsNotificationsOpen(false);
    setIsNotificationsHistoryOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logoutCurrentUser();
    } catch {
      // No-op: we still clear local auth state.
    } finally {
      setUser(null);
    }
  };

  useEffect(() => {
    setToastActionHandler(() => (notification) => {
      handleNotificationClick(notification);
    });

    return () => {
      setToastActionHandler(null);
    };
  }, [handleNotificationClick, setToastActionHandler]);

  const renderView = () => {
    return (
      <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={
            user.role === 'student' ? <StudentProfileView user={user} /> :
            user.role === 'personnel' && user.customRoleKey === 'trainer' ? <TrainerPedagogyView user={user} /> :
            <DashboardLiveView />
          } />
          <Route path="/preregistration" element={<PreRegistrationView />} />
          <Route path="/users" element={<UsersView currentUserRole={user.role} currentUserEmail={user.email} currentUserCenterId={user.centerId || undefined} />} />
          <Route path="/sessions" element={<SessionManager user={user} />} />
          <Route path="/attendance" element={<AttendanceSync user={user} />} />
          <Route path="/registration" element={<RegistrationValidation />} />
          <Route path="/ratings" element={<RatingSystem user={user} />} />
          <Route path="/pedagogy" element={<PedagogyView />} />
          <Route path="/purchase" element={<CoursePurchaseView />} />
          <Route path="/finance" element={<FinanceLiveView />} />
          <Route path="/internships" element={<InternshipView currentUser={{ role: user.role, name: user.name }} />} />
          <Route path="/defenses" element={<DefenseSessionsView currentUser={{ role: user.role, name: user.name }} />} />
          <Route path="/manage_courses" element={<ManageCoursesView />} />
          <Route path="/shop_orders" element={<ShopOrdersView />} />
          <Route path="/messaging" element={<MessagingView user={user} />} />
          <Route path="/settings" element={<RoleSettingsView />} />
          <Route path="/myprofile" element={
            <MyProfileView
              user={user}
              onUserUpdated={(nextUser) => setUser(nextUser)}
              onBack={() => setCurrentView('dashboard')}
            />
          } />
          <Route path="*" element={<DashboardLiveView />} />
        </Routes>
      </Suspense>
    );
  };

  return (
    <div className="flex min-h-screen font-sans text-slate-900">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm md:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        className={`${
          isSidebarOpen ? 'w-72 translate-x-0' : 'w-72 -translate-x-full md:w-20 md:translate-x-0'
        } fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-slate-900 text-slate-400 transition-all duration-300 md:relative`}
      >
        <div className="flex items-center justify-between p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-[100px] w-[100px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg shadow-blue-900/20">
              <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
            </div>
            {isSidebarOpen || window.innerWidth < 768 ? (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xl font-bold tracking-tight text-white">
                ASTA TRAINING ACADEMY
              </motion.span>
            ) : null}
          </div>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 md:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-2 px-4 py-6 custom-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setCurrentView(item.id);
                if (window.innerWidth < 768) {
                  setIsSidebarOpen(false);
                }
              }}
              className={`group flex w-full items-center gap-4 rounded-xl px-4 py-3 transition-all ${
                currentView === item.id
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20'
                  : 'hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <item.icon size={22} className={currentView === item.id ? 'text-white' : 'transition-colors group-hover:text-blue-400'} />
                {item.id === 'messaging' && (
                  <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-slate-900"></span>
                  </span>
                )}
              </div>
              {isSidebarOpen || window.innerWidth < 768 ? <span className="font-medium">{item.label}</span> : null}
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-4 rounded-xl px-4 py-3 text-slate-500 transition-all hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut size={22} />
            {isSidebarOpen || window.innerWidth < 768 ? <span className="font-medium">{t('common.logout')}</span> : null}
          </button>
        </div>
      </aside>

      <main className="flex h-screen flex-1 flex-col overflow-hidden bg-slate-50">
        <header className="z-40 flex h-20 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8 overflow-x-auto custom-scrollbar">
          <div className="flex shrink-0 items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"
            >
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-6">
            <div className="flex items-center gap-2 border-r border-slate-200 pr-6">
              <button
                onClick={() => i18n.changeLanguage('fr')}
                className={`px-2 py-1 text-xs font-bold rounded transition-colors ${i18n.language === 'fr' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                FR
              </button>
              <button
                onClick={() => i18n.changeLanguage('en')}
                className={`px-2 py-1 text-xs font-bold rounded transition-colors ${i18n.language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                EN
              </button>
            </div>
            <ConnectivityBadge />
            <div className="flex items-center gap-2 border-l border-slate-200 pl-6">
              <button
                onClick={() => setViewKey((prev) => prev + 1)}
                title={t('common.refresh', { defaultValue: 'Actualiser les données' })}
                className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600 active:scale-95"
              >
                <RefreshCw size={20} />
              </button>
              <div className="relative">
                <button
                  onClick={() => setIsMessagingOpen(!isMessagingOpen)}
                  title={t('common.messaging', { defaultValue: 'Messagerie' })}
                  className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600"
                >
                  <MessageSquare size={20} />
                  <span className="absolute right-2 top-2 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white"></span>
                  </span>
                </button>
                <AnimatePresence>
                  {isMessagingOpen && (
                    <Modal
                      isOpen={isMessagingOpen}
                      onClose={() => setIsMessagingOpen(false)}
                      title={t('common.messaging', { defaultValue: 'Messagerie' })}
                    >
                      <MessagingDropdown
                        centerId={user.centerId || ''}
                        onClose={() => setIsMessagingOpen(false)}
                        onViewAll={() => setCurrentView('messaging')}
                      />
                    </Modal>
                  )}
                </AnimatePresence>
              </div>
              <div className="relative">
                <button
                  onClick={() => setIsNotificationsOpen(true)}
                  className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"
                >
                  <Bell size={20} />
                  {unreadCount > 0 ? (
                    <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-red-500 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                <Modal
                  isOpen={isNotificationsOpen}
                  onClose={() => setIsNotificationsOpen(false)}
                  title={t('common.notifications')}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-xs font-medium text-slate-500 italic">Dernières alertes reçues</p>
                      <button onClick={handleClearNotifications} className="text-xs font-medium text-blue-600 hover:underline">
                        {t('common.clear_all')}
                      </button>
                    </div>
                    
                    <div className="space-y-2">
                      {notificationsLoading ? (
                        <div className="p-8 text-center">
                          <p className="text-sm italic text-slate-400">{t('common.loading_notifications')}</p>
                        </div>
                      ) : notificationsError ? (
                        <div className="p-8 text-center text-red-500 text-sm">
                          {notificationsError}
                        </div>
                      ) : notifications.length > 0 ? (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`flex cursor-pointer gap-4 rounded-2xl p-4 transition-all hover:bg-slate-50 border border-transparent hover:border-slate-100 ${
                              !notification.read ? 'bg-blue-50/50' : 'bg-white'
                            }`}
                            onClick={() => handleNotificationClick(notification)}
                          >
                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              notification.type === 'success' ? 'bg-emerald-100 text-emerald-600' :
                              notification.type === 'error' ? 'bg-red-100 text-red-600' :
                              notification.type === 'warning' ? 'bg-amber-100 text-amber-600' :
                              'bg-blue-100 text-blue-600'
                            }`}>
                              {notification.type === 'success' ? <CheckCircle2 size={18} /> : 
                               notification.type === 'error' || notification.type === 'warning' ? <AlertCircle size={18} /> :
                               notification.type === 'clock' ? <Clock size={18} /> : <Bell size={18} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-slate-900 text-sm mb-0.5">{notification.title}</p>
                              <p className="text-xs text-slate-500 line-clamp-2">{notification.message}</p>
                              <p className="mt-2 text-[10px] font-medium text-slate-400">
                                {new Date(notification.timestamp).toLocaleTimeString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                            {!notification.read && <div className="mt-4 h-2 w-2 rounded-full bg-blue-500" />}
                          </div>
                        ))
                      ) : (
                        <div className="p-12 text-center text-slate-400">
                          <Bell className="mx-auto mb-4 opacity-20" size={48} />
                          <p className="text-sm italic">{t('common.no_notifications')}</p>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 text-center">
                      <button
                        onClick={() => {
                          setIsNotificationsOpen(false);
                          setIsNotificationsHistoryOpen(true);
                        }}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors uppercase tracking-widest"
                      >
                        {t('common.see_all_history')}
                      </button>
                    </div>
                  </div>
                </Modal>
              </div>
            </div>

            <button
              onClick={() => setCurrentView('myprofile')}
              className="flex items-center gap-3 border-l border-slate-200 pl-6 text-left transition-opacity hover:opacity-80 shrink-0"
            >
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold text-slate-900">{user.name}</p>
                <p className="text-xs capitalize text-slate-500">{getRoleLabel(t, user.role, user.email, user.customRoleLabel)}</p>
              </div>
              <div className="h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-slate-200 shadow-sm">
                <img src={user.avatar || `https://picsum.photos/seed/${user.id}/100/100`} alt="Avatar" className="h-full w-full object-cover" />
              </div>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-slate-50/50 p-4 md:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentView}-${viewKey}`}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {isNotificationsHistoryOpen ? (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNotificationsHistoryOpen(false)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              className="relative max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 p-6">
                <div>
                  <h3 className="text-2xl font-black text-slate-900">{t('common.notification_history')}</h3>
                  <p className="text-sm text-slate-500">{t('common.notification_hint')}</p>
                </div>
                <button onClick={() => setIsNotificationsHistoryOpen(false)} className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {notificationsLoading ? (
                  <div className="p-10 text-center text-slate-500">{t('common.loading_notifications')}</div>
                ) : notificationsError ? (
                  <div className="p-10 text-center text-red-500">{notificationsError}</div>
                ) : notifications.length > 0 ? (
                  notifications.map((notification) => (
                    <button
                      key={`history-${notification.id}`}
                      onClick={() => handleNotificationClick(notification)}
                      className="flex w-full items-start gap-4 border-b border-slate-100 p-5 text-left transition-colors hover:bg-slate-50"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          notification.type === 'success'
                            ? 'bg-emerald-100 text-emerald-600'
                            : notification.type === 'error'
                              ? 'bg-red-100 text-red-600'
                              : notification.type === 'warning'
                                ? 'bg-amber-100 text-amber-600'
                                : 'bg-blue-100 text-blue-600'
                        }`}
                      >
                        {notification.type === 'success' ? <CheckCircle2 size={16} /> : null}
                        {notification.type === 'error' ? <AlertCircle size={16} /> : null}
                        {notification.type === 'warning' ? <AlertCircle size={16} /> : null}
                        {notification.type === 'clock' ? <Clock size={16} /> : null}
                        {notification.type === 'info' ? <Bell size={16} /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900">{notification.title}</p>
                        <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
                        <p className="mt-2 text-xs text-slate-400">
                          {new Date(notification.timestamp).toLocaleString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      {!notification.read ? <div className="mt-2 h-2.5 w-2.5 rounded-full bg-blue-500" /> : null}
                    </button>
                  ))
                ) : (
                  <div className="p-10 text-center text-slate-500">
                    <Bell className="mx-auto mb-2 text-slate-300" size={34} />
                    {t('common.no_notifications')}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 p-4">
                <Button variant="outline" onClick={() => setIsNotificationsHistoryOpen(false)}>
                  {t('common.close')}
                </Button>
                <Button onClick={handleClearNotifications} className="bg-red-600 text-white hover:bg-red-700">
                  {t('common.clear_all')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function getNavItems(
  t: any,
  role: User['role'],
  email?: string,
  customRoleKey?: string | null,
  _roleAccessVersion?: number
): Array<{ id: ViewType; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> {
  const settings = loadRoleAccessSettings();
  const roleKey = email?.trim().toLowerCase() === (import.meta.env.VITE_SUPERADMIN_EMAIL || '').toLowerCase() ? 'superadmin' : customRoleKey || role;
  const visibleViews = new Set<AppViewId>(settings.visibility[roleKey] || settings.visibility.student || ['dashboard', 'myprofile']);
  const iconMap: Record<AppViewId, React.ComponentType<{ size?: number; className?: string }>> = {
    dashboard: LayoutDashboard,
    preregistration: UserPlus,
    users: Users,
    sessions: CalendarRange,
    attendance: BookCheck,
    registration: ShieldAlert,
    ratings: Star,
    pedagogy: GraduationCap,
    internships: BriefcaseBusiness,
    defenses: FileBadge2,
    manage_courses: ShoppingCart,
    shop_orders: ShoppingCart,
    messaging: MessageSquare,
    purchase: Wallet,
    finance: Wallet,
    myprofile: LayoutDashboard,
    settings: ShieldAlert,
  };

  return VIEW_CATALOG.filter((view) => visibleViews.has(view.id)).map((view) => ({
    id: view.id as ViewType,
    label: t(`navigation.${view.id}`, { defaultValue: view.label }),
    icon: iconMap[view.id],
  }));
}

function getRoleLabel(t: any, role: User['role'], email?: string, customRoleLabel?: string | null) {
  if (email && import.meta.env.VITE_SUPERADMIN_EMAIL && email.toLowerCase() === import.meta.env.VITE_SUPERADMIN_EMAIL.toLowerCase()) {
    return t('common.roles.superadmin');
  }
  if (customRoleLabel) {
    return customRoleLabel;
  }
  switch (role) {
    case 'admin':
      return t('common.roles.admin');
    case 'secretary':
      return t('common.roles.secretary');
    case 'personnel':
      return t('common.roles.personnel');
    case 'intern':
      return t('common.roles.intern');
    case 'student':
      return t('common.roles.student');
    default:
      return role;
  }
}
