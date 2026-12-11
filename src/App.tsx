import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  MotionConfig,
  useReducedMotion,
} from 'motion/react';
import {
  Bell,
  ChevronDown,
  Compass,
  Home,
  LogIn,
  LogOut,
  Plane,
  Plus,
  Search,
  Settings,
  User,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { CelebrationBurst } from './components/CelebrationBurst';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlightClubLogo } from './components/FlightClubLogo';
import { GeraldMascot } from './components/GeraldMascot';
import { InteractiveSkyBackground } from './components/InteractiveSkyBackground';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastOptions, useFlightClubStore } from './hooks/useFlightClubStore';
import { COPY } from './lib/copy';
import { triggerHaptic } from './lib/haptics';
import { I18nProvider, useI18n } from './lib/i18n';
import { getPageSlideVariants } from './lib/motion';
import { normalizeTheme } from './lib/themes';
import { AuthPage } from './pages/AuthPage';
import { BookingPage } from './pages/BookingPage';
import { BoutDetailPage, BoutTab } from './pages/BoutDetailPage';
import { BoutFormPage } from './pages/BoutFormPage';
import { DashboardPage } from './pages/DashboardPage';
import { FlightNavigationPage } from './pages/FlightNavigationPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import {
  ClaimsOverviewPage,
  GeneralHelpPage,
  MorePage,
  PlacesBeenPage,
  ReceiptsOverviewPage,
  RulesPage,
} from './pages/GlobalPages';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';
import { NotificationsPage } from './pages/NotificationsPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SharedPlanPage } from './pages/SharedPlanPage';
import { SavedTraveler } from './types/booking';
import { TextSizeOption } from './types/flightClub';

type AppRoute =
  | { page: 'landing' }
  | { page: 'auth'; mode: 'signin' | 'signup' }
  | { page: 'forgot_password' }
  | { page: 'onboarding' }
  | { page: 'terms' }
  | { page: 'privacy' }
  | { page: 'bouts' }
  | { page: 'search' }
  | {
      page: 'book';
      originIata?: string;
      destinationIata?: string;
      date?: string;
      travelers?: number;
      rebookForBoutId?: string;
      travelerId?: string;
      autosearch?: boolean;
    }
  | { page: 'navigate' }
  | { page: 'bout_new' }
  | { page: 'bout_edit'; boutId: string }
  | { page: 'bout'; boutId: string; tab?: BoutTab }
  | { page: 'claims' }
  | { page: 'receipts' }
  | { page: 'notifications' }
  | { page: 'settings' }
  | { page: 'rules' }
  | { page: 'places' }
  | { page: 'more' }
  | { page: 'help' }
  | { page: 'shared_plan'; encodedPlan: string }
  | { page: 'not_found' };

const VALID_TABS: BoutTab[] = [
  'overview',
  'navigation',
  'game_plan',
  'killing_time',
  'help',
  'claim',
  'receipts',
];

const PUBLIC_PAGES = new Set<AppRoute['page']>([
  'landing',
  'auth',
  'forgot_password',
  'terms',
  'privacy',
  'rules',
  'shared_plan',
]);

function parseRoute(pathname: string, search = ''): AppRoute {
  if (pathname === '/' || pathname === '') return { page: 'landing' };
  if (pathname === '/shared-plan') {
    const params = new URLSearchParams(search);
    return { page: 'shared_plan', encodedPlan: params.get('p') || '' };
  }
  if (pathname === '/auth') {
    const params = new URLSearchParams(search);
    const mode = params.get('mode') === 'signup' ? 'signup' : 'signin';
    return { page: 'auth', mode };
  }
  if (pathname === '/forgot-password') return { page: 'forgot_password' };
  if (pathname === '/onboarding') return { page: 'onboarding' };
  if (pathname === '/terms') return { page: 'terms' };
  if (pathname === '/privacy') return { page: 'privacy' };
  if (pathname === '/bouts') return { page: 'bouts' };
  if (pathname === '/search') return { page: 'search' };
  if (pathname === '/book') {
    const params = new URLSearchParams(search);
    const rawTravelers = Number(params.get('travelers'));
    return {
      page: 'book',
      originIata: params.get('from')?.toUpperCase() || undefined,
      destinationIata: params.get('to')?.toUpperCase() || undefined,
      date: params.get('date') || undefined,
      travelers:
        Number.isFinite(rawTravelers) && rawTravelers >= 1
          ? Math.min(9, Math.round(rawTravelers))
          : undefined,
      rebookForBoutId: params.get('rebookFor') || undefined,
      travelerId: params.get('travelerId') || undefined,
      autosearch: params.get('autosearch') === '1',
    };
  }
  if (pathname === '/navigate') return { page: 'navigate' };
  if (pathname === '/bouts/new') return { page: 'bout_new' };
  if (pathname.startsWith('/bouts/') && pathname.endsWith('/edit')) {
    const boutId = decodeURIComponent(
      pathname.slice('/bouts/'.length, -'/edit'.length)
    );
    if (boutId) return { page: 'bout_edit', boutId };
  }
  if (pathname.startsWith('/bouts/')) {
    const boutId = decodeURIComponent(pathname.slice('/bouts/'.length));
    if (boutId) {
      const params = new URLSearchParams(search);
      const rawTab = params.get('tab') as BoutTab | null;
      const tab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : undefined;
      return { page: 'bout', boutId, tab };
    }
  }
  if (pathname === '/claims') return { page: 'claims' };
  if (pathname === '/receipts') return { page: 'receipts' };
  if (pathname === '/notifications') return { page: 'notifications' };
  if (pathname === '/settings') return { page: 'settings' };
  if (pathname === '/rules') return { page: 'rules' };
  if (pathname === '/places') return { page: 'places' };
  if (pathname === '/more') return { page: 'more' };
  if (pathname === '/help') return { page: 'help' };
  return { page: 'not_found' };
}

function getRouteDepth(r: AppRoute): number {
  switch (r.page) {
    case 'landing':
      return 0;
    case 'auth':
    case 'terms':
    case 'privacy':
    case 'rules':
    case 'shared_plan':
    case 'onboarding':
    case 'bouts':
    case 'search':
    case 'book':
    case 'navigate':
      return 1;
    case 'forgot_password':
    case 'bout_new':
    case 'claims':
    case 'receipts':
    case 'places':
    case 'notifications':
    case 'more':
    case 'help':
    case 'settings':
      return 2;
    case 'bout':
      return 3;
    case 'bout_edit':
      return 4;
    default:
      return 2;
  }
}

function getRouteTransitionKey(r: AppRoute): string {
  switch (r.page) {
    case 'bout':
      return `bout-${r.boutId}`;
    case 'bout_edit':
      return `bout-edit-${r.boutId}`;
    case 'auth':
      return `auth-${r.mode}`;
    default:
      return r.page;
  }
}

function FlightClubShell() {
  const reducedMotion = Boolean(useReducedMotion());
  const {
    user,
    profile,
    authReady,
    isGuest,
    linkedProviders,
    pendingGuestMigration,
    migratingGuestData,
    signInWithGoogle,
    signInWithEmail,
    createAccountWithEmail,
    sendResetEmail,
    enterGuestMode,
    signOutUser,
    deleteAccountAndData,
    completeOnboarding,
    resolveGuestMigration,
    refreshProfileFromStore,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.search)
  );
  const [navDirection, setNavDirection] = useState<number>(1);
  const [minSplashElapsed, setMinSplashElapsed] = useState<boolean>(
    () => parseRoute(window.location.pathname, window.location.search).page === 'shared_plan'
  );
  const [intendedPath, setIntendedPath] = useState<string | null>(null);
  const [previewTextSize, setPreviewTextSize] =
    useState<TextSizeOption | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmHeaderSignOut, setConfirmHeaderSignOut] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undoLabel?: string;
    onUndo?: () => void;
  } | null>(null);
  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const prevSignedInRef = useRef(false);
  const historyIdxRef = useRef<number>(
    typeof window !== 'undefined' &&
      window.history.state &&
      typeof (window.history.state as { fcIdx?: unknown }).fcIdx === 'number'
      ? (window.history.state as { fcIdx: number }).fcIdx
      : 0
  );
  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;

  const isPermanentUser = Boolean(user && !user.isAnonymous);
  const isGuestMode = isGuest || Boolean(user?.isAnonymous);
  const hasAccess = Boolean(user || isGuest);

  const showToast = useCallback(
    (message: string, toastOptions?: ToastOptions) => {
      setToast({
        message,
        undoLabel: toastOptions?.undoLabel,
        onUndo: toastOptions?.onUndo,
      });
      if (toastOptions?.celebrationTitle) {
        setCelebration({
          title: toastOptions.celebrationTitle,
          subtitle: toastOptions.celebrationSubtitle,
        });
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(
        () => {
          setToast(null);
        },
        toastOptions?.onUndo ? 6500 : 4500
      );
    },
    []
  );

  const {
    state,
    dataReady,
    usingOfflineSnapshot,
    refreshingBoutIds,
    cooldownUntilByBoutId,
    quotaPausedNotice,
    loadSampleDisaster,
    saveBout,
    deleteBout,
    updateBout,
    refreshBoutFlightStatus,
    summonOpponent,
    updateChatMessages,
    markNotificationRead,
    markAllNotificationsRead,
    updateSettings,
    saveOrderSummary,
    clearAllData,
  } = useFlightClubStore({
    uid: isPermanentUser && user ? user.uid : null,
    isGuest: isGuestMode,
    onToast: showToast,
    onProfileSnapshot: refreshProfileFromStore,
  });

  // Minimum 3s splash display timer (or longer if auth/profile/data still loading)
  useEffect(() => {
    if (minSplashElapsed) return;
    const timer = window.setTimeout(() => {
      setMinSplashElapsed(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [minSplashElapsed]);

  const navigate = useCallback((path: string) => {
    const [pathname, rawSearch] = path.split('?');
    const search = rawSearch ? `?${rawSearch}` : '';
    const targetFull = `${pathname}${search}`;
    const nextRoute = parseRoute(pathname, search);
    const currentDepth = getRouteDepth(routeRef.current);
    const nextDepth = getRouteDepth(nextRoute);
    setNavDirection(nextDepth < currentDepth ? -1 : 1);

    if (`${window.location.pathname}${window.location.search}` !== targetFull) {
      const nextIdx = historyIdxRef.current + 1;
      historyIdxRef.current = nextIdx;
      window.history.pushState({ fcIdx: nextIdx }, '', targetFull);
    }
    setRoute(nextRoute);
    setNotificationsOpen(false);
    setUserMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sync 5-theme palette (data-theme attribute + dark class for Night) and base text size
  const resolvedTheme = normalizeTheme(state.settings.theme);
  const isDarkTheme = resolvedTheme === 'night';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    if (resolvedTheme === 'night') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const sizeMap = {
      normal: '18px',
      large: '20px',
      xlarge: '22px',
    } as const;
    const effectiveSize = previewTextSize ?? state.settings.textSize ?? 'normal';
    root.style.fontSize = sizeMap[effectiveSize];
  }, [resolvedTheme, state.settings.textSize, previewTextSize]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (!window.history.state ||
        typeof (window.history.state as { fcIdx?: unknown }).fcIdx !== 'number')
    ) {
      window.history.replaceState(
        { ...(window.history.state || {}), fcIdx: historyIdxRef.current },
        ''
      );
    }

    const onPopState = (e: PopStateEvent) => {
      const nextIdx =
        e.state && typeof (e.state as { fcIdx?: unknown }).fcIdx === 'number'
          ? (e.state as { fcIdx: number }).fcIdx
          : null;
      const nextRoute = parseRoute(
        window.location.pathname,
        window.location.search
      );
      if (nextIdx !== null) {
        setNavDirection(nextIdx < historyIdxRef.current ? -1 : 1);
        historyIdxRef.current = nextIdx;
      } else {
        setNavDirection(
          getRouteDepth(nextRoute) <= getRouteDepth(routeRef.current) ? -1 : 1
        );
      }
      setRoute(nextRoute);
      setNotificationsOpen(false);
      setUserMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('gmp-quota-exceeded', onQuota);
    };
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Route protection & post-login / onboarding routing
  useEffect(() => {
    if (!authReady) return;

    if (!hasAccess) {
      prevSignedInRef.current = false;
      if (!PUBLIC_PAGES.has(route.page)) {
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (currentFull && currentFull !== '/' && currentFull !== '/onboarding') {
          setIntendedPath(currentFull);
        }
        navigate('/');
      }
      return;
    }

    if (isPermanentUser) {
      if (!profile) return;
      const justSignedIn = !prevSignedInRef.current;
      prevSignedInRef.current = true;

      if (!profile.onboardingCompleted) {
        if (
          route.page !== 'onboarding' &&
          route.page !== 'terms' &&
          route.page !== 'privacy'
        ) {
          navigate('/onboarding');
        }
        return;
      }

      if (
        justSignedIn ||
        route.page === 'auth' ||
        route.page === 'forgot_password' ||
        route.page === 'onboarding'
      ) {
        const target = intendedPath || '/bouts';
        setIntendedPath(null);
        navigate(target);
      }
    }
  }, [
    authReady,
    hasAccess,
    isPermanentUser,
    profile,
    route.page,
    intendedPath,
    navigate,
  ]);

  const activeBout = useMemo(() => {
    if (route.page === 'bout' || route.page === 'bout_edit') {
      return state.bouts.find((b) => b.id === route.boutId) ?? null;
    }
    return null;
  }, [route, state.bouts]);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const handleEnterGuest = async () => {
    await enterGuestMode();
    const target = intendedPath || '/bouts';
    setIntendedPath(null);
    navigate(target);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setPreviewTextSize(null);
    setIntendedPath(null);
    navigate('/');
    showToast('You have signed out.');
  };

  const displayName =
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Account';
  const shortName = displayName.split(/\s+/)[0] || displayName;
  const photoURL = profile?.photoURL || user?.photoURL || undefined;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const appDataReady =
    authReady &&
    (!isPermanentUser ||
      (Boolean(profile) && dataReady) ||
      route.page === 'terms' ||
      route.page === 'privacy' ||
      route.page === 'shared_plan');

  const showSplash =
    route.page !== 'shared_plan' && (!minSplashElapsed || !appDataReady);

  const pageVariants = useMemo(
    () => getPageSlideVariants(reducedMotion),
    [reducedMotion]
  );
  const routeKey = getRouteTransitionKey(route);

  return (
    <I18nProvider language={state.settings.language || 'en'}>
      <LocalizedAppChrome
        hasAccess={hasAccess}
        isGuestMode={isGuestMode}
        isPermanentUser={isPermanentUser}
        isOffline={isOffline}
        isDarkTheme={isDarkTheme}
        showSplash={showSplash}
        route={route}
        routeKey={routeKey}
        navDirection={navDirection}
        pageVariants={pageVariants}
        reducedMotion={reducedMotion}
        user={user}
        profile={profile}
        state={state}
        dataReady={dataReady}
        usingOfflineSnapshot={usingOfflineSnapshot}
        activeBout={activeBout}
        unreadCount={unreadCount}
        displayName={displayName}
        shortName={shortName}
        photoURL={photoURL}
        initials={initials}
        linkedProviders={linkedProviders}
        notificationsOpen={notificationsOpen}
        setNotificationsOpen={setNotificationsOpen}
        userMenuOpen={userMenuOpen}
        setUserMenuOpen={setUserMenuOpen}
        notifRef={notifRef}
        userMenuRef={userMenuRef}
        mapsQuotaExceeded={mapsQuotaExceeded}
        setMapsQuotaExceeded={setMapsQuotaExceeded}
        quotaPausedNotice={quotaPausedNotice}
        refreshingBoutIds={refreshingBoutIds}
        cooldownUntilByBoutId={cooldownUntilByBoutId}
        confirmHeaderSignOut={confirmHeaderSignOut}
        setConfirmHeaderSignOut={setConfirmHeaderSignOut}
        pendingGuestMigration={pendingGuestMigration}
        migratingGuestData={migratingGuestData}
        resolveGuestMigration={resolveGuestMigration}
        toast={toast}
        setToast={setToast}
        celebration={celebration}
        setCelebration={setCelebration}
        navigate={navigate}
        showToast={showToast}
        signInWithGoogle={signInWithGoogle}
        signInWithEmail={signInWithEmail}
        createAccountWithEmail={createAccountWithEmail}
        sendResetEmail={sendResetEmail}
        handleEnterGuest={handleEnterGuest}
        handleSignOut={handleSignOut}
        enterGuestMode={enterGuestMode}
        loadSampleDisaster={loadSampleDisaster}
        saveBout={saveBout}
        deleteBout={deleteBout}
        updateBout={updateBout}
        refreshBoutFlightStatus={refreshBoutFlightStatus}
        summonOpponent={summonOpponent}
        updateChatMessages={updateChatMessages}
        markNotificationRead={markNotificationRead}
        markAllNotificationsRead={markAllNotificationsRead}
        updateSettings={updateSettings}
        saveOrderSummary={saveOrderSummary}
        clearAllData={clearAllData}
        deleteAccountAndData={deleteAccountAndData}
        completeOnboarding={completeOnboarding}
        setPreviewTextSize={setPreviewTextSize}
        intendedPath={intendedPath}
        setIntendedPath={setIntendedPath}
      />
    </I18nProvider>
  );
}

function LocalizedAppChrome(props: {
  hasAccess: boolean;
  isGuestMode: boolean;
  isPermanentUser: boolean;
  isOffline: boolean;
  isDarkTheme: boolean;
  showSplash: boolean;
  route: AppRoute;
  routeKey: string;
  navDirection: number;
  pageVariants: ReturnType<typeof getPageSlideVariants>;
  reducedMotion: boolean;
  user: ReturnType<typeof useAuth>['user'];
  profile: ReturnType<typeof useAuth>['profile'];
  state: ReturnType<typeof useFlightClubStore>['state'];
  dataReady: boolean;
  usingOfflineSnapshot: boolean;
  activeBout: ReturnType<typeof useFlightClubStore>['state']['bouts'][number] | null;
  unreadCount: number;
  displayName: string;
  shortName: string;
  photoURL: string | undefined;
  initials: string;
  linkedProviders: ReturnType<typeof useAuth>['linkedProviders'];
  notificationsOpen: boolean;
  setNotificationsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  userMenuOpen: boolean;
  setUserMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notifRef: React.RefObject<HTMLDivElement | null>;
  userMenuRef: React.RefObject<HTMLDivElement | null>;
  mapsQuotaExceeded: boolean;
  setMapsQuotaExceeded: React.Dispatch<React.SetStateAction<boolean>>;
  quotaPausedNotice: string | null;
  refreshingBoutIds: Record<string, boolean>;
  cooldownUntilByBoutId: Record<string, number>;
  confirmHeaderSignOut: boolean;
  setConfirmHeaderSignOut: React.Dispatch<React.SetStateAction<boolean>>;
  pendingGuestMigration: ReturnType<typeof useAuth>['pendingGuestMigration'];
  migratingGuestData: boolean;
  resolveGuestMigration: ReturnType<typeof useAuth>['resolveGuestMigration'];
  toast: { message: string; undoLabel?: string; onUndo?: () => void } | null;
  setToast: React.Dispatch<
    React.SetStateAction<{
      message: string;
      undoLabel?: string;
      onUndo?: () => void;
    } | null>
  >;
  celebration: { title: string; subtitle?: string } | null;
  setCelebration: React.Dispatch<
    React.SetStateAction<{ title: string; subtitle?: string } | null>
  >;
  navigate: (path: string) => void;
  showToast: (message: string, toastOptions?: ToastOptions) => void;
  signInWithGoogle: ReturnType<typeof useAuth>['signInWithGoogle'];
  signInWithEmail: ReturnType<typeof useAuth>['signInWithEmail'];
  createAccountWithEmail: ReturnType<typeof useAuth>['createAccountWithEmail'];
  sendResetEmail: ReturnType<typeof useAuth>['sendResetEmail'];
  handleEnterGuest: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  enterGuestMode: ReturnType<typeof useAuth>['enterGuestMode'];
  loadSampleDisaster: ReturnType<typeof useFlightClubStore>['loadSampleDisaster'];
  saveBout: ReturnType<typeof useFlightClubStore>['saveBout'];
  deleteBout: ReturnType<typeof useFlightClubStore>['deleteBout'];
  updateBout: ReturnType<typeof useFlightClubStore>['updateBout'];
  refreshBoutFlightStatus: ReturnType<
    typeof useFlightClubStore
  >['refreshBoutFlightStatus'];
  summonOpponent: ReturnType<typeof useFlightClubStore>['summonOpponent'];
  updateChatMessages: ReturnType<typeof useFlightClubStore>['updateChatMessages'];
  markNotificationRead: ReturnType<typeof useFlightClubStore>['markNotificationRead'];
  markAllNotificationsRead: ReturnType<
    typeof useFlightClubStore
  >['markAllNotificationsRead'];
  updateSettings: ReturnType<typeof useFlightClubStore>['updateSettings'];
  saveOrderSummary: ReturnType<typeof useFlightClubStore>['saveOrderSummary'];
  clearAllData: ReturnType<typeof useFlightClubStore>['clearAllData'];
  deleteAccountAndData: ReturnType<typeof useAuth>['deleteAccountAndData'];
  completeOnboarding: ReturnType<typeof useAuth>['completeOnboarding'];
  setPreviewTextSize: React.Dispatch<
    React.SetStateAction<TextSizeOption | null>
  >;
  intendedPath: string | null;
  setIntendedPath: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const {
    hasAccess,
    isGuestMode,
    isPermanentUser,
    isOffline,
    isDarkTheme,
    showSplash,
    route,
    routeKey,
    navDirection,
    pageVariants,
    reducedMotion,
    user,
    profile,
    state,
    dataReady,
    usingOfflineSnapshot,
    activeBout,
    unreadCount,
    displayName,
    shortName,
    photoURL,
    initials,
    linkedProviders,
    notificationsOpen,
    setNotificationsOpen,
    userMenuOpen,
    setUserMenuOpen,
    notifRef,
    userMenuRef,
    mapsQuotaExceeded,
    setMapsQuotaExceeded,
    quotaPausedNotice,
    refreshingBoutIds,
    cooldownUntilByBoutId,
    confirmHeaderSignOut,
    setConfirmHeaderSignOut,
    pendingGuestMigration,
    migratingGuestData,
    resolveGuestMigration,
    toast,
    setToast,
    celebration,
    setCelebration,
    navigate,
    showToast,
    signInWithGoogle,
    signInWithEmail,
    createAccountWithEmail,
    sendResetEmail,
    handleEnterGuest,
    handleSignOut,
    enterGuestMode,
    loadSampleDisaster,
    saveBout,
    deleteBout,
    updateBout,
    refreshBoutFlightStatus,
    summonOpponent,
    updateChatMessages,
    markNotificationRead,
    markAllNotificationsRead,
    updateSettings,
    saveOrderSummary,
    clearAllData,
    deleteAccountAndData,
    completeOnboarding,
    setPreviewTextSize,
    intendedPath,
    setIntendedPath,
  } = props;
  const { t } = useI18n();

  return (
    <div
      className={`min-h-screen flex flex-col relative bg-[var(--fc-bg)] text-[var(--fc-text)] ${
        hasAccess ? 'pb-24 md:pb-0' : ''
      }`}
    >
      {/* Subtle interactive animated background behind all pages */}
      <InteractiveSkyBackground isDark={isDarkTheme} />

      {/* Initial animated Splash Screen */}
      <SplashScreen visible={showSplash} isDark={isDarkTheme} />

      {/* Celebration animation after saves / rebooking choice */}
      <CelebrationBurst
        visible={Boolean(celebration)}
        title={celebration?.title || ''}
        subtitle={celebration?.subtitle}
        onDismiss={() => setCelebration(null)}
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 min-h-[60px] py-1.5 bg-[var(--fc-surface)]/90 backdrop-blur-md border-b border-[var(--fc-border)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Flight Club Home"
          className="min-h-[48px] px-2 inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-primary)] rounded-lg"
        >
          {showSplash ? (
            <span className="inline-block w-[132px] h-8" aria-hidden="true" />
          ) : (
            <FlightClubLogo variant="header" layoutId="fc-brand-logo" />
          )}
        </button>

        {/* Desktop Primary Nav (shown when signed in or guest) */}
        {hasAccess && route.page !== 'shared_plan' && (
          <nav
            className="hidden md:flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)]"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => navigate('/bouts')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                route.page === 'bouts' ||
                route.page === 'bout' ||
                route.page === 'bout_new' ||
                route.page === 'bout_edit'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              {t.nav.trips}
            </button>
            <button
              type="button"
              onClick={() => navigate('/search')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                route.page === 'search'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.search}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/book')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                route.page === 'book'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              <Plane className="w-4 h-4" aria-hidden="true" />
              <span>Book flight</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/navigate')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                route.page === 'navigate'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Flight guide</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/claims')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                route.page === 'claims'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              {COPY.nav.claims}
            </button>
            <button
              type="button"
              onClick={() => navigate('/rules')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                route.page === 'rules'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              {COPY.nav.tips}
            </button>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className={`min-h-[48px] px-3 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                route.page === 'settings'
                  ? 'bg-[var(--fc-tint-bg)] text-[var(--fc-primary)] border border-[var(--fc-tint-border)] font-bold'
                  : 'text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              {t.nav.profile}
            </button>
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {hasAccess && route.page !== 'shared_plan' ? (
            <>
              {/* Updates Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((o) => !o)}
                  aria-label={`${COPY.notifications.title} (${unreadCount} unread)`}
                  className="min-h-[48px] px-3 py-2 flex items-center gap-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold"
                >
                  <Bell className="w-4 h-4" />
                  <span className="hidden lg:inline">
                    {COPY.notifications.title}
                  </span>
                  {unreadCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--fc-accent)] text-[var(--fc-accent-fg)] font-mono text-xs font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl shadow-2xl overflow-hidden z-50">
                    <div className="px-4 py-3 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--fc-text)]">
                        {COPY.notifications.title}
                      </span>
                      <div className="flex items-center gap-2">
                        {state.notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="min-h-[48px] px-2 text-xs font-bold text-[var(--fc-primary)] hover:underline"
                          >
                            {COPY.notifications.markAllRead}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            navigate('/notifications');
                          }}
                          className="min-h-[48px] px-2 text-xs font-semibold text-[var(--fc-muted)] hover:underline"
                        >
                          See all
                        </button>
                      </div>
                    </div>

                    {state.notifications.length === 0 ? (
                      <div className="p-5 flex items-center gap-3">
                        <GeraldMascot size="sm" mood="gentle" />
                        <p className="text-sm text-[var(--fc-muted)]">
                          {COPY.notifications.empty}
                        </p>
                      </div>
                    ) : (
                      <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--fc-border)]">
                        {state.notifications.slice(0, 8).map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(n.id);
                                setNotificationsOpen(false);
                                if (n.boutId) navigate(`/bouts/${n.boutId}`);
                              }}
                              className={`w-full min-h-[48px] text-left p-3.5 hover:bg-[var(--fc-surface-alt)] transition-colors ${
                                !n.read ? 'bg-[var(--fc-tint-bg)]' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-[var(--fc-text)]">
                                  {n.title}
                                </span>
                                {!n.read && (
                                  <span className="text-xs font-bold text-[var(--fc-primary)]">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[var(--fc-muted)] mt-1 leading-relaxed">
                                {n.message}
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Add Trip Button */}
              <button
                type="button"
                onClick={() => navigate('/bouts/new')}
                className="hidden sm:inline-flex min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold rounded-xl items-center gap-1.5 whitespace-nowrap shrink-0 transition-opacity"
              >
                <Plus className="w-4 h-4" />
                <span>{COPY.nav.newTrip}</span>
              </button>

              {/* Top-Corner User Account Menu */}
              {isPermanentUser && user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setUserMenuOpen((o) => !o)}
                    className="min-h-[48px] px-2.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-text)]"
                  >
                    {photoURL ? (
                      <img
                        src={photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-[var(--fc-border)] shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-8 h-8 rounded-full bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-[var(--fc-primary)] text-xs font-bold flex items-center justify-center shrink-0"
                      >
                        {initials || 'FC'}
                      </span>
                    )}
                    <span className="max-w-[110px] truncate">{shortName}</span>
                    <ChevronDown className="w-4 h-4 text-[var(--fc-muted)] shrink-0" />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-64 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl shadow-2xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)]">
                        <div className="text-sm font-bold text-[var(--fc-text)] truncate">
                          {displayName}
                        </div>
                        {user.email && (
                          <div className="text-xs text-[var(--fc-muted)] truncate mt-0.5">
                            {user.email}
                          </div>
                        )}
                      </div>
                      <div className="p-1.5 space-y-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => navigate('/bouts')}
                          className="w-full min-h-[48px] px-3 py-2 rounded-xl text-left text-sm font-semibold text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)] flex items-center gap-2.5"
                        >
                          <Home className="w-4 h-4 text-[var(--fc-primary)]" />
                          <span>{COPY.dashboard.title}</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => navigate('/settings')}
                          className="w-full min-h-[48px] px-3 py-2 rounded-xl text-left text-sm font-semibold text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)] flex items-center gap-2.5"
                        >
                          <Settings className="w-4 h-4 text-[var(--fc-primary)]" />
                          <span>Profile and Settings</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setConfirmHeaderSignOut(true);
                          }}
                          className="w-full min-h-[48px] px-3 py-2 rounded-xl text-left text-sm font-semibold text-[var(--fc-danger)] hover:bg-[var(--fc-danger-bg)] flex items-center gap-2.5"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{COPY.auth.signOutButton}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/auth?mode=signup')}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4 text-[var(--fc-primary)]" />
                  <span>Guest</span>
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/rules')}
                className="hidden sm:inline-flex min-h-[48px] px-3 py-2 rounded-xl text-sm font-semibold text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)] items-center"
              >
                {COPY.nav.tips}
              </button>
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>{COPY.auth.signInTab}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Gentle Guest Account Banner */}
      {isGuestMode &&
        !isPermanentUser &&
        route.page !== 'auth' &&
        route.page !== 'forgot_password' &&
        route.page !== 'shared_plan' && (
          <div className="relative z-10 bg-[var(--fc-warning-bg)]/95 border-b border-[var(--fc-warning-border)] px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-sm sm:text-base font-medium text-[var(--fc-text)]">
                {COPY.auth.guestBanner}
              </p>
              <button
                type="button"
                onClick={() => navigate('/auth?mode=signup')}
                className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold rounded-xl self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                {COPY.auth.guestBannerCta}
              </button>
            </div>
          </div>
        )}

      {/* Offline Banner */}
      {(isOffline || usingOfflineSnapshot) && (
        <div className="relative z-10 bg-[var(--fc-warning-bg)] border-b border-[var(--fc-warning-border)] px-4 py-2.5 text-sm font-semibold text-[var(--fc-warning)] flex items-center justify-center gap-2 text-center">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.offline.banner}</span>
        </div>
      )}

      {/* Google Maps Quota Fallback Banner */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-[var(--fc-warning-bg)] border-b border-[var(--fc-warning-border)] px-4 py-2.5 text-sm font-medium text-[var(--fc-text)] flex flex-wrap items-center justify-center gap-3 text-center shadow-sm"
        >
          <span>
            Live place map limit reached for now. Showing sample nearby places instead.{' '}
            <a
              href="https://developers.google.com/maps/documentation/places/web-service/overview"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-bold"
            >
              Maps setup info
            </a>
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="min-h-[48px] px-3 py-1 rounded-lg bg-[var(--fc-surface)] border border-[var(--fc-warning-border)] text-[var(--fc-text)] text-xs font-bold inline-flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>
      )}

      {/* Main Content Router with Directional Page Transitions */}
      <main className="flex-1 relative z-10 overflow-x-clip">
        <AnimatePresence mode="wait" custom={navDirection}>
          <motion.div
            key={routeKey}
            custom={navDirection}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
        {route.page === 'shared_plan' && (
          <SharedPlanPage
            encodedPlan={route.encodedPlan}
            onOpenApp={() => navigate('/')}
          />
        )}
        {route.page === 'landing' && (
          <LandingPage
            splashDone={!showSplash}
            isAuthenticated={isPermanentUser}
            isGuest={isGuestMode}
            hasExistingBouts={state.bouts.length > 0}
            language={state.settings.language || 'en'}
            onChangeLanguage={(lang) =>
              updateSettings({ ...state.settings, language: lang })
            }
            onGoogleSignIn={signInWithGoogle}
            onEmailSignIn={signInWithEmail}
            onCreateAccount={createAccountWithEmail}
            onForgotPassword={() => navigate('/forgot-password')}
            onOpenTerms={() => navigate('/terms')}
            onOpenPrivacy={() => navigate('/privacy')}
            onTryGuest={handleEnterGuest}
            onJoinClub={() => navigate('/bouts')}
            onLoadSampleDisaster={async () => {
              if (!hasAccess) {
                await enterGuestMode();
              }
              const firstId = loadSampleDisaster();
              navigate(`/bouts/${firstId}`);
            }}
          />
        )}

        {route.page === 'auth' && (
          <AuthPage
            initialMode={route.mode}
            onBack={() => navigate('/')}
            onGoogleSignIn={signInWithGoogle}
            onEmailSignIn={signInWithEmail}
            onCreateAccount={createAccountWithEmail}
            onForgotPassword={() => navigate('/forgot-password')}
            onOpenTerms={() => navigate('/terms')}
            onOpenPrivacy={() => navigate('/privacy')}
            onTryGuest={handleEnterGuest}
          />
        )}

        {route.page === 'forgot_password' && (
          <ForgotPasswordPage
            onBackToSignIn={() => navigate('/auth')}
            onSendResetEmail={sendResetEmail}
          />
        )}

        {route.page === 'onboarding' && isPermanentUser && user && (
          <OnboardingPage
            initialName={displayName === 'Account' ? '' : displayName}
            initialSettings={state.settings}
            onPreviewTextSize={(size) => setPreviewTextSize(size)}
            onComplete={async (patch, nextAction) => {
              await completeOnboarding(patch);
              setPreviewTextSize(null);
              if (nextAction === 'add_trip') {
                navigate('/bouts/new');
              } else if (nextAction === 'sample_trip') {
                const firstId = loadSampleDisaster();
                navigate(`/bouts/${firstId}`);
              } else {
                const target = intendedPath || '/bouts';
                setIntendedPath(null);
                navigate(target);
              }
            }}
          />
        )}

        {route.page === 'terms' && (
          <TermsPage
            onBack={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate(hasAccess ? '/bouts' : '/auth');
              }
            }}
          />
        )}

        {route.page === 'privacy' && (
          <PrivacyPage
            onBack={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate(hasAccess ? '/bouts' : '/auth');
              }
            }}
          />
        )}

        {hasAccess && route.page === 'bouts' && (
          <DashboardPage
            bouts={state.bouts}
            isLoading={!dataReady}
            isOffline={isOffline}
            usingOfflineSnapshot={usingOfflineSnapshot}
            quotaPausedNotice={quotaPausedNotice}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
            onAddBout={() => navigate('/bouts/new')}
            onBookFlight={() => navigate('/book')}
            onEditBout={(bout) => navigate(`/bouts/${bout.id}/edit`)}
            onDeleteBout={(id) => {
              deleteBout(id);
            }}
            onLoadSampleDisaster={() => {
              const firstId = loadSampleDisaster();
              navigate(`/bouts/${firstId}`);
            }}
          />
        )}

        {hasAccess && route.page === 'search' && (
          <SearchPage
            bouts={state.bouts}
            defaultHomeAirportIata={state.settings.homeAirportIata}
            onBack={() => navigate('/bouts')}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
            onOpenBooking={() => navigate('/book')}
            onOpenNavigation={() => navigate('/navigate')}
            onSaveFoundFlight={(data) => {
              const created = saveBout(data);
              navigate(`/bouts/${created.id}`);
              return created;
            }}
          />
        )}

        {hasAccess && route.page === 'navigate' && (
          <FlightNavigationPage
            defaultHomeAirportIata={state.settings.homeAirportIata}
            onBack={() => navigate('/bouts')}
            onBookRoute={({ from, to, date }) => {
              const qs = new URLSearchParams({
                from,
                to,
                date,
                autosearch: '1',
              });
              navigate(`/book?${qs.toString()}`);
            }}
          />
        )}

        {hasAccess && route.page === 'book' && (
          <BookingPage
            settings={state.settings}
            defaultName={displayName === 'Account' ? '' : displayName}
            defaultEmail={profile?.email || user?.email || ''}
            initialFromIata={route.originIata}
            initialToIata={route.destinationIata}
            initialDate={route.date}
            initialTravelers={route.travelers}
            initialTravelerId={route.travelerId}
            rebookFromBout={
              route.rebookForBoutId
                ? state.bouts.find((b) => b.id === route.rebookForBoutId) ?? null
                : null
            }
            autoSearch={Boolean(route.autosearch)}
            onBack={() =>
              navigate(
                route.rebookForBoutId ? `/bouts/${route.rebookForBoutId}` : '/bouts'
              )
            }
            onSaveTravelerProfile={(traveler) => {
              const existingList: SavedTraveler[] =
                state.settings.savedTravelers && state.settings.savedTravelers.length > 0
                  ? [...state.settings.savedTravelers]
                  : state.settings.savedTraveler
                  ? [
                      {
                        ...state.settings.savedTraveler,
                        id: state.settings.savedTraveler.id || 'primary',
                      },
                    ]
                  : [];

              const normalizedTraveler: SavedTraveler = {
                ...traveler,
                id: traveler.id || existingList[0]?.id || 'primary',
              };

              const matchIdx = existingList.findIndex(
                (t) =>
                  (normalizedTraveler.id && t.id === normalizedTraveler.id) ||
                  (normalizedTraveler.email &&
                    t.email.trim().toLowerCase() ===
                      normalizedTraveler.email.trim().toLowerCase())
              );

              let mergedList: SavedTraveler[];
              if (matchIdx >= 0) {
                mergedList = existingList.map((t, i) =>
                  i === matchIdx ? { ...t, ...normalizedTraveler, id: t.id || normalizedTraveler.id } : t
                );
              } else {
                mergedList = [normalizedTraveler, ...existingList].slice(0, 10);
              }

              updateSettings({
                ...state.settings,
                savedTraveler: mergedList[0],
                savedTravelers: mergedList,
              });
            }}
            onSaveOrderSummary={saveOrderSummary}
            onCompleteBooking={(flightData) => {
              return saveBout({
                ...flightData,
                status: 'on_time',
              });
            }}
            onOpenTrip={(id) => navigate(`/bouts/${id}`)}
            onGoToTrips={() => navigate('/bouts')}
          />
        )}

        {hasAccess && route.page === 'bout_new' && (
          <BoutFormPage
            defaultHomeAirportIata={state.settings.homeAirportIata}
            onCancel={() => navigate('/bouts')}
            onSave={(data) => {
              const created = saveBout(data);
              navigate(`/bouts/${created.id}`);
            }}
          />
        )}

        {hasAccess && route.page === 'bout_edit' && activeBout && (
          <BoutFormPage
            initialBout={activeBout}
            defaultHomeAirportIata={state.settings.homeAirportIata}
            onCancel={() => navigate(`/bouts/${activeBout.id}`)}
            onSave={(data) => {
              saveBout(data, activeBout.id);
              navigate(`/bouts/${activeBout.id}`);
            }}
          />
        )}

        {hasAccess && route.page === 'bout' && activeBout && (
          <BoutDetailPage
            bout={activeBout}
            chatMessages={state.chatsByBoutId[activeBout.id] || []}
            settings={state.settings}
            initialTab={route.tab || 'overview'}
            isOffline={isOffline || usingOfflineSnapshot}
            isRefreshing={Boolean(refreshingBoutIds[activeBout.id])}
            cooldownUntilMs={cooldownUntilByBoutId[activeBout.id] || 0}
            quotaPausedNotice={quotaPausedNotice}
            onRefreshFlightStatus={() => {
              void refreshBoutFlightStatus(activeBout.id, { manual: true });
            }}
            onUpdateSettings={updateSettings}
            onBack={() => navigate('/bouts')}
            onEditBout={() => navigate(`/bouts/${activeBout.id}/edit`)}
            onUpdateBout={updateBout}
            onSummonOpponent={(preset) => summonOpponent(activeBout, preset)}
            onUpdateMessages={(msgs) =>
              updateChatMessages(activeBout.id, msgs)
            }
            onNotifyToast={(msg) => showToast(msg)}
            onRebookMe={
              activeBout.status !== 'on_time' || activeBout.missedConnection
                ? () => {
                    const todayIso = new Date().toISOString().slice(0, 10);
                    const targetDate =
                      activeBout.date >= todayIso ? activeBout.date : todayIso;
                    const qs = new URLSearchParams({
                      from: activeBout.origin.iata,
                      to: activeBout.destination.iata,
                      date: targetDate,
                      travelers: String(
                        Math.max(1, Math.min(9, activeBout.passengers || 1))
                      ),
                      rebookFor: activeBout.id,
                      autosearch: '1',
                    });
                    navigate(`/book?${qs.toString()}`);
                  }
                : undefined
            }
          />
        )}

        {(hasAccess &&
          (route.page === 'bout' || route.page === 'bout_edit') &&
          !activeBout) ||
        route.page === 'not_found' ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
            <div className="flex justify-center">
              <GeraldMascot size="md" mood="gentle" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--fc-text)]">
              {COPY.errors.notFoundTitle}
            </h1>
            <button
              type="button"
              onClick={() => navigate(hasAccess ? '/bouts' : '/')}
              className="min-h-[48px] px-6 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl"
            >
              {COPY.errors.notFoundButton}
            </button>
          </div>
        ) : null}

        {hasAccess && route.page === 'claims' && (
          <ClaimsOverviewPage
            bouts={state.bouts}
            onBack={() => navigate('/bouts')}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
          />
        )}

        {hasAccess && route.page === 'receipts' && (
          <ReceiptsOverviewPage
            bouts={state.bouts}
            onBack={() => navigate('/bouts')}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
          />
        )}

        {hasAccess && route.page === 'places' && (
          <PlacesBeenPage
            bouts={state.bouts}
            onBack={() => navigate('/bouts')}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
          />
        )}

        {hasAccess && route.page === 'more' && (
          <MorePage unreadCount={unreadCount} onNavigate={navigate} />
        )}

        {hasAccess && route.page === 'help' && (
          <GeneralHelpPage
            bouts={state.bouts}
            onOpenTripHelp={(id) => navigate(`/bouts/${id}?tab=help`)}
            onAddTrip={() => navigate('/bouts/new')}
            onTrySample={() => {
              const firstId = loadSampleDisaster();
              navigate(`/bouts/${firstId}?tab=help`);
            }}
          />
        )}

        {hasAccess && route.page === 'notifications' && (
          <NotificationsPage
            notifications={state.notifications}
            onBack={() => navigate('/bouts')}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
            onOpenBout={(id) => navigate(`/bouts/${id}`)}
          />
        )}

        {hasAccess && route.page === 'settings' && (
          <SettingsPage
            settings={state.settings}
            tripsCount={state.bouts.length}
            orders={state.orders || []}
            userInfo={{
              isAuthenticated: isPermanentUser,
              isGuest: isGuestMode,
              displayName:
                profile?.displayName || user?.displayName || 'Traveler',
              email: profile?.email || user?.email || '',
              photoURL,
              linkedProviders,
            }}
            onBack={() => navigate('/bouts')}
            onSaveSettings={updateSettings}
            onBookAgain={(traveler) => {
              const from =
                traveler.usualOriginIata ||
                traveler.homeAirportIata ||
                state.settings.homeAirportIata ||
                'LHR';
              const to =
                traveler.usualDestinationIata && traveler.usualDestinationIata !== from
                  ? traveler.usualDestinationIata
                  : from === 'JFK'
                  ? 'LHR'
                  : 'JFK';
              const qs = new URLSearchParams({
                from,
                to,
                autosearch: '1',
              });
              if (traveler.id) {
                qs.set('travelerId', traveler.id);
              }
              navigate(`/book?${qs.toString()}`);
            }}
            onClearAllData={() => {
              clearAllData();
              navigate('/bouts');
            }}
            onSignOut={handleSignOut}
            onDeleteAccount={async (recentPassword) => {
              await deleteAccountAndData(recentPassword);
              setPreviewTextSize(null);
              navigate('/');
              showToast('Your account and saved data have been deleted.');
            }}
            onOpenAuth={(mode) =>
              navigate(mode ? `/auth?mode=${mode}` : '/auth')
            }
            onGoogleSignIn={signInWithGoogle}
          />
        )}

        {route.page === 'rules' && (
          <RulesPage onGoBouts={() => navigate(hasAccess ? '/bouts' : '/')} />
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-[var(--fc-border)] bg-[var(--fc-surface)]/95 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[var(--fc-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-[var(--fc-text)]">
              {COPY.brand.footer}
            </span>
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="min-h-[48px] px-2 font-semibold underline hover:text-[var(--fc-text)]"
            >
              {COPY.auth.termsLink}
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="min-h-[48px] px-2 font-semibold underline hover:text-[var(--fc-text)]"
            >
              {COPY.auth.privacyLink}
            </button>
          </div>
          <span className="max-w-2xl">{COPY.brand.disclaimer}</span>
        </div>
      </footer>

      {/* 4-Item Mobile Bottom Navigation (Trips, Search, Alerts, Profile — one-thumb reach) */}
      {hasAccess && route.page !== 'shared_plan' && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[64px] bg-[var(--fc-surface)]/95 backdrop-blur-md border-t border-[var(--fc-border)] grid grid-cols-4 items-stretch shadow-lg"
          aria-label="Mobile navigation"
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/bouts');
            }}
            aria-current={
              route.page === 'bouts' ||
              route.page === 'landing' ||
              route.page === 'bout' ||
              route.page === 'bout_new' ||
              route.page === 'bout_edit'
                ? 'page'
                : undefined
            }
            className={`min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              route.page === 'bouts' ||
              route.page === 'landing' ||
              route.page === 'bout' ||
              route.page === 'bout_new' ||
              route.page === 'bout_edit'
                ? 'text-[var(--fc-primary)] font-bold'
                : 'text-[var(--fc-muted)]'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>{t.nav.trips}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/search');
            }}
            aria-current={route.page === 'search' ? 'page' : undefined}
            className={`min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              route.page === 'search'
                ? 'text-[var(--fc-primary)] font-bold'
                : 'text-[var(--fc-muted)]'
            }`}
          >
            <Search className="w-5 h-5" aria-hidden="true" />
            <span>{t.nav.search}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/notifications');
            }}
            aria-current={route.page === 'notifications' ? 'page' : undefined}
            className={`min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold relative ${
              route.page === 'notifications'
                ? 'text-[var(--fc-primary)] font-bold'
                : 'text-[var(--fc-muted)]'
            }`}
          >
            <div className="relative inline-flex items-center justify-center">
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--fc-accent)] text-[var(--fc-accent-fg)] font-mono text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </div>
            <span>{t.nav.alerts}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/settings');
            }}
            aria-current={
              route.page === 'settings' || route.page === 'more'
                ? 'page'
                : undefined
            }
            className={`min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              route.page === 'settings' || route.page === 'more'
                ? 'text-[var(--fc-primary)] font-bold'
                : 'text-[var(--fc-muted)]'
            }`}
          >
            <User className="w-5 h-5" aria-hidden="true" />
            <span>{t.nav.profile}</span>
          </button>
        </nav>
      )}

      {/* Header Sign-Out Confirmation */}
      <ConfirmDialog
        open={confirmHeaderSignOut}
        title={COPY.auth.signOutConfirmTitle}
        body={COPY.auth.signOutConfirmBody}
        confirmLabel={COPY.auth.signOutConfirmYes}
        cancelLabel={COPY.auth.signOutConfirmNo}
        destructive={false}
        onConfirm={() => {
          setConfirmHeaderSignOut(false);
          void handleSignOut();
        }}
        onCancel={() => setConfirmHeaderSignOut(false)}
      />

      {/* Guest-to-Account Migration Dialog */}
      <ConfirmDialog
        open={Boolean(isPermanentUser && pendingGuestMigration)}
        title={COPY.auth.migrateTitle}
        body={COPY.auth.migrateBody}
        confirmLabel={
          migratingGuestData ? 'Saving trips...' : COPY.auth.migrateYes
        }
        cancelLabel={COPY.auth.migrateNo}
        destructive={false}
        onConfirm={() => {
          void resolveGuestMigration(true).then(() => {
            showToast('Your guest trips have been saved to your account.', {
              celebrationTitle: 'Trips saved to your account!',
            });
          });
        }}
        onCancel={() => {
          void resolveGuestMigration(false);
        }}
      />

      {/* Toast Banner with optional Undo action */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="fc-toast"
            role="status"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-lg z-50 bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] text-[var(--fc-text)] rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-3"
          >
            <GeraldMascot size="xs" mood="gentle" />
            <p className="text-sm leading-snug flex-1 font-medium">
              {toast.message}
            </p>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  const undoFn = toast.onUndo;
                  setToast(null);
                  undoFn?.();
                }}
                className="min-h-[48px] px-3.5 py-1.5 rounded-xl bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] text-xs font-bold whitespace-nowrap shrink-0"
              >
                {toast.undoLabel || t.actions.undo}
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="min-h-[48px] px-3 py-1.5 rounded-xl bg-[var(--fc-surface-alt)] text-xs font-bold text-[var(--fc-text)] inline-flex items-center gap-1 shrink-0"
            >
              <X className="w-4 h-4" />
              <span>{t.actions.close}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LayoutGroup>
          <AuthProvider>
            <FlightClubShell />
          </AuthProvider>
        </LayoutGroup>
      </MotionConfig>
    </ErrorBoundary>
  );
}
