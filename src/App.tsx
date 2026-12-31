import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  Check,
  ExternalLink,
  Film,
  MessageSquareText,
  Newspaper,
  Palette,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-react';
import {
  HomeScreen,
  preloadBharteaSection,
  type BharteaTab,
} from './components/HomeScreen';
import type { AdminSection } from './components/AdminPanel';
import type {
  BharteaEditorBarActions,
  BharteaEditorBarState,
} from './components/BharteaAdminManager';
import { OfflineBanner } from './components/OfflineBanner';
import { HamburgerButton } from './components/HamburgerButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  evaluatePopupAutoDelivery,
  loadBrandPopupMessages,
  loadPopupDeliverySettings,
  loadPopupState,
  markPopupShown,
  recordPopupAutoShown,
  resetPopupRuntimeCounters,
  saveBrandPopupMessages,
  savePopupDeliverySettings,
  selectManualPopup,
  type BrandPopupMessage,
  type PopupDeliverySettings,
  type PopupRuntimeState,
} from './utils/brandPopupStore';
import type { AppRoute } from './types';
import {
  deleteBharteaItem,
  loadBharteaItems,
  loadBharteaSubCategories,
  saveBharteaItem,
  saveBharteaItemsBatch,
  saveBharteaSubCategories,
  type BharteaCategory,
  type BharteaItem,
  type BharteaSubCategoryMap,
} from './utils/bharteaStore';
import { prefetchBharteaThumbnails } from './utils/thumbnailCache';
import {
  prefetchBharteaPostAndAnimMedia,
  requestPersistentStorage,
} from './utils/mediaOfflineCache';
import type { User } from 'firebase/auth';
import {
  auth,
  isQuotaExceededError,
  testConnection,
} from './lib/firebase';
import {
  isAuthorizedGoogleAdminUser,
  logoutAdminSession,
  setAdminSessionToken,
  signOutAdminGoogle,
  subscribeAdminGoogleAuth,
} from './lib/adminAuth';
import {
  CloudSyncError,
  pushAllSettingsAndPopupsToCloud,
  pushAppearanceToCloud,
  pushContentItemsBatchToCloud,
  pushContentItemTombstoneToCloud,
  pushContentItemToCloud,
  pushPopupDeliveryToCloud,
  pushPopupsDiffToCloud,
  pushSubCategoriesToCloud,
  subscribeCloudConfig,
  subscribeCloudContentItems,
  subscribeCloudPopups,
  type CloudContentSnapshot,
} from './lib/cloudSync';
import { CloudSyncBanner } from './components/CloudSyncBanner';

const loadSideDrawer = () => import('./components/SideDrawer');
const loadNotificationsPage = () => import('./components/NotificationsPage');
const loadBrandPopupModal = () => import('./components/BrandPopupModal');
const loadBharteaInternetGateModal = () => import('./components/BharteaInternetGateModal');
const loadAdminPanelModule = () => import('./components/AdminPanel');
const loadAdminAccessModal = () => import('./components/AdminAccessModal');

const SideDrawer = lazy(() =>
  loadSideDrawer().then((m) => ({ default: m.SideDrawer }))
);
const NotificationsPage = lazy(() =>
  loadNotificationsPage().then((m) => ({ default: m.NotificationsPage }))
);
const BrandPopupModal = lazy(() =>
  loadBrandPopupModal().then((m) => ({ default: m.BrandPopupModal }))
);
const BharteaInternetGateModal = lazy(() =>
  loadBharteaInternetGateModal().then((m) => ({ default: m.BharteaInternetGateModal }))
);
const AdminPanel = lazy(() =>
  loadAdminPanelModule().then((m) => ({ default: m.AdminPanel }))
);
const AdminAccessModal = lazy(() =>
  loadAdminAccessModal().then((m) => ({ default: m.AdminAccessModal }))
);

const THEME_KEY = 'bhartea_tools_theme_v2';
const TOPBAR_INTENSITY_KEY = 'bhartea_tools_topbar_intensity_v1';
const ADMIN_ACCESS_ENABLED_KEY = 'bhartea_admin_access_enabled_v1';
const DEFAULT_TOPBAR_INTENSITY = 45;

function loadAdminAccessEnabled(): boolean {
  try {
    return localStorage.getItem(ADMIN_ACCESS_ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveAdminAccessEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ADMIN_ACCESS_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadInitialTopBarIntensity(): number {
  try {
    const raw = localStorage.getItem(TOPBAR_INTENSITY_KEY);
    if (raw === null) return DEFAULT_TOPBAR_INTENSITY;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_TOPBAR_INTENSITY;
    return Math.min(100, Math.max(0, Math.round(parsed)));
  } catch {
    return DEFAULT_TOPBAR_INTENSITY;
  }
}

function loadInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light') return false;
    if (saved === 'dark') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

const VALID_ROUTES = new Set<AppRoute>([
  'home',
  'notifications',
  'admin-panel',
]);

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [adminSection, setAdminSection] = useState<AdminSection>('popups');
  const [focusedAdminCategory, setFocusedAdminCategory] = useState<BharteaCategory | null>(null);
  const [bharteaEditorBar, setBharteaEditorBar] = useState<BharteaEditorBarState | null>(null);
  const bharteaEditorActionsRef = useRef<BharteaEditorBarActions | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [adminAccessEnabled, setAdminAccessEnabled] = useState<boolean>(loadAdminAccessEnabled);
  const [isAdminAccessModalOpen, setIsAdminAccessModalOpen] = useState(false);
  const [drawerReady, setDrawerReady] = useState(false);
  const [popupReady, setPopupReady] = useState(false);
  const [internetGateReady, setInternetGateReady] = useState(false);
  const [isBrandPopupOpen, setIsBrandPopupOpen] = useState(false);
  const [isBrandPopupAutoShow, setIsBrandPopupAutoShow] = useState(false);
  const [isBrandTitlePulsing, setIsBrandTitlePulsing] = useState(false);
  const [brandPopups, setBrandPopups] = useState<BrandPopupMessage[]>(loadBrandPopupMessages);
  const [popupDeliverySettings, setPopupDeliverySettings] = useState<PopupDeliverySettings>(
    loadPopupDeliverySettings
  );
  const [popupState, setPopupState] = useState<PopupRuntimeState>(loadPopupState);
  const [activeBrandPopup, setActiveBrandPopup] = useState<BrandPopupMessage | null>(null);
  const [activeBrandPopupPreviewUrl, setActiveBrandPopupPreviewUrl] = useState<
    string | null | undefined
  >(undefined);
  const [bharteaTab, setBharteaTab] = useState<BharteaTab>('post');
  const [bharteaItems, setBharteaItems] = useState<BharteaItem[]>([]);
  const [bharteaSubCategories, setBharteaSubCategories] = useState<BharteaSubCategoryMap>(
    loadBharteaSubCategories
  );
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [topBarIntensity, setTopBarIntensity] = useState<number>(loadInitialTopBarIntensity);
  const isOnline = useOnlineStatus();
  const [isHomeModalOpen, setIsHomeModalOpen] = useState(false);
  const [openBharteaDetails, setOpenBharteaDetails] = useState<
    Partial<Record<BharteaCategory, boolean>>
  >({});
  const [isBharteaOfflineGateOpen, setIsBharteaOfflineGateOpen] = useState(false);
  const [isCheckingBharteaNet, setIsCheckingBharteaNet] = useState(false);
  const [bharteaRetryNotice, setBharteaRetryNotice] = useState<string | null>(null);
  const [adminSessionToken, setAdminSessionTokenState] = useState<string | null>(null);
  const [googleAdminUser, setGoogleAdminUser] = useState<User | null>(() =>
    isAuthorizedGoogleAdminUser(auth.currentUser) ? auth.currentUser : null
  );
  const [isLocalAdminUnlocked, setIsLocalAdminUnlocked] = useState(false);
  const isLocalAdminUnlockedRef = useRef(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string | null>(null);
  const isAdminUnlocked = Boolean(googleAdminUser) || Boolean(adminSessionToken) || isLocalAdminUnlocked;

  const isBharteaDetailOpen = Boolean(
    openBharteaDetails.post || openBharteaDetails.animation || openBharteaDetails.video
  );

  const isOnAppLaunchHome =
    activeRoute === 'home' &&
    !isDrawerOpen &&
    !isAdminAccessModalOpen &&
    !isBharteaOfflineGateOpen &&
    !isHomeModalOpen &&
    !isBharteaDetailOpen;

  const handleBharteaDetailOpenChange = useCallback(
    (category: BharteaCategory, isOpen: boolean) => {
      setOpenBharteaDetails((prev) =>
        Boolean(prev[category]) === isOpen ? prev : { ...prev, [category]: isOpen }
      );
    },
    []
  );

  const brandTitleRef = useRef<HTMLButtonElement>(null);
  const brandPulseTimerRef = useRef<number | null>(null);
  const brandAdminTapCountRef = useRef(0);
  const brandAdminTapTimerRef = useRef<number | null>(null);
  const brandPopupDelayTimerRef = useRef<number | null>(null);
  const retryBharteaTimerRef = useRef<number | null>(null);
  const activeRouteRef = useRef<AppRoute>(activeRoute);
  const isBrandPopupOpenRef = useRef(isBrandPopupOpen);
  const brandPopupsRef = useRef<BrandPopupMessage[]>(brandPopups);
  const popupDeliverySettingsRef = useRef<PopupDeliverySettings>(popupDeliverySettings);
  const popupStateRef = useRef<PopupRuntimeState>(popupState);
  const isOnAppLaunchHomeRef = useRef(isOnAppLaunchHome);
  const launchPopupHandledRef = useRef(false);
  const launchPopupTimerRef = useRef<number | null>(null);
  const adminSessionTokenRef = useRef<string | null>(null);
  const googleAdminUserRef = useRef<User | null>(googleAdminUser);
  const localItemsLoadedRef = useRef(false);
  const pendingCloudContentRef = useRef<CloudContentSnapshot | null>(null);
  const appearanceDebounceRef = useRef<number | null>(null);
  const bharteaSubCategoriesRef = useRef<BharteaSubCategoryMap>(bharteaSubCategories);
  const topBarIntensityRef = useRef<number>(topBarIntensity);
  const bharteaItemsRef = useRef<BharteaItem[]>(bharteaItems);

  activeRouteRef.current = activeRoute;
  isBrandPopupOpenRef.current = isBrandPopupOpen;
  brandPopupsRef.current = brandPopups;
  popupDeliverySettingsRef.current = popupDeliverySettings;
  popupStateRef.current = popupState;
  isOnAppLaunchHomeRef.current = isOnAppLaunchHome;
  adminSessionTokenRef.current = adminSessionToken;
  googleAdminUserRef.current = googleAdminUser;
  bharteaSubCategoriesRef.current = bharteaSubCategories;
  topBarIntensityRef.current = topBarIntensity;
  bharteaItemsRef.current = bharteaItems;

  useEffect(() => {
    return subscribeAdminGoogleAuth((user) => {
      googleAdminUserRef.current = user;
      setGoogleAdminUser(user);
      if (user) {
        isLocalAdminUnlockedRef.current = false;
        setIsLocalAdminUnlocked(false);
      }
    });
  }, []);

  // Background prefetch secondary screens after initial Home paint
  useEffect(() => {
    let cancelled = false;
    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        void loadSideDrawer().then(() => {
          if (!cancelled) setDrawerReady(true);
        });
        void loadNotificationsPage();
        preloadBharteaSection();
        void loadBrandPopupModal().then(() => {
          if (!cancelled) setPopupReady(true);
        });
        void loadBharteaInternetGateModal().then(() => {
          if (!cancelled) setInternetGateReady(true);
        });
      });
      return () => window.cancelAnimationFrame(raf2);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (brandPulseTimerRef.current !== null) window.clearTimeout(brandPulseTimerRef.current);
      if (brandAdminTapTimerRef.current !== null) window.clearTimeout(brandAdminTapTimerRef.current);
      if (brandPopupDelayTimerRef.current !== null) window.clearTimeout(brandPopupDelayTimerRef.current);
      if (retryBharteaTimerRef.current !== null) window.clearTimeout(retryBharteaTimerRef.current);
      if (launchPopupTimerRef.current !== null) window.clearTimeout(launchPopupTimerRef.current);
      if (appearanceDebounceRef.current !== null) window.clearTimeout(appearanceDebounceRef.current);
    };
  }, []);

  const navigateTo = useCallback((route: AppRoute) => {
    setActiveRoute(route);
    try {
      if (window.history.state?.route !== route) {
        window.history.pushState({ route }, '', `#${route === 'home' ? '' : route}`);
      }
    } catch {
      // ignore history errors inside restricted iframes
    }
  }, []);

  const goHome = useCallback(() => {
    setActiveRoute('home');
    setFocusedAdminCategory(null);
    try {
      window.history.pushState({ route: 'home' }, '', '#');
    } catch {
      // ignore
    }
  }, []);

  const handleToggleAdminAccess = useCallback((next: boolean) => {
    setAdminAccessEnabled(next);
    saveAdminAccessEnabled(next);
    if (!next && activeRouteRef.current === 'admin-panel') {
      goHome();
    }
  }, [goHome]);

  const handleAdminUnlocked = useCallback(
    (token: string | null, mode: 'google' | 'server' | 'local') => {
      if (mode === 'google') {
        const current = isAuthorizedGoogleAdminUser(auth.currentUser) ? auth.currentUser : null;
        googleAdminUserRef.current = current;
        setGoogleAdminUser(current);
        adminSessionTokenRef.current = null;
        setAdminSessionToken(null);
        setAdminSessionTokenState(null);
        isLocalAdminUnlockedRef.current = false;
        setIsLocalAdminUnlocked(false);
      } else if (mode === 'server' && token) {
        adminSessionTokenRef.current = token;
        setAdminSessionToken(token);
        setAdminSessionTokenState(token);
        isLocalAdminUnlockedRef.current = false;
        setIsLocalAdminUnlocked(false);
      } else {
        adminSessionTokenRef.current = null;
        setAdminSessionToken(null);
        setAdminSessionTokenState(null);
        isLocalAdminUnlockedRef.current = true;
        setIsLocalAdminUnlocked(true);
      }
      setAdminAccessEnabled(true);
      saveAdminAccessEnabled(true);
      setIsAdminAccessModalOpen(false);
      setFocusedAdminCategory(null);
      setAdminSection('popups');
      navigateTo('admin-panel');
    },
    [navigateTo]
  );

  const handleLockAdmin = useCallback(() => {
    void signOutAdminGoogle();
    void logoutAdminSession();
    googleAdminUserRef.current = null;
    setGoogleAdminUser(null);
    adminSessionTokenRef.current = null;
    setAdminSessionTokenState(null);
    isLocalAdminUnlockedRef.current = false;
    setIsLocalAdminUnlocked(false);
    setCloudSyncNotice(null);
    if (activeRouteRef.current === 'admin-panel') {
      goHome();
    }
  }, [goHome]);

  const handleOpenCategoryAdmin = useCallback(
    (category: BharteaCategory) => {
      if (!googleAdminUserRef.current && !adminSessionTokenRef.current && !isLocalAdminUnlockedRef.current) {
        setIsAdminAccessModalOpen(true);
        return;
      }
      if (!adminAccessEnabled) {
        setAdminAccessEnabled(true);
        saveAdminAccessEnabled(true);
      }
      setIsAdminAccessModalOpen(false);
      setFocusedAdminCategory(category);
      setAdminSection('bhartea');
      navigateTo('admin-panel');
    },
    [adminAccessEnabled, navigateTo]
  );

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (isAdminAccessModalOpen) {
        setIsAdminAccessModalOpen(false);
        return;
      }
      if (isBrandPopupOpen) {
        setIsBrandPopupOpen(false);
        return;
      }
      if (isDrawerOpen) {
        setIsDrawerOpen(false);
        return;
      }
      const nextRoute = (e.state?.route as AppRoute | undefined) ?? 'home';
      const resolved = VALID_ROUTES.has(nextRoute) ? nextRoute : 'home';
      const canAccessAdmin =
        adminAccessEnabled &&
        (Boolean(googleAdminUserRef.current) ||
          Boolean(adminSessionTokenRef.current) ||
          isLocalAdminUnlockedRef.current);
      setActiveRoute(resolved === 'admin-panel' && !canAccessAdmin ? 'home' : resolved);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [isAdminAccessModalOpen, isBrandPopupOpen, isDrawerOpen, adminAccessEnabled]);

  // Persist Top Navigation Bar auto-color intensity locally
  useEffect(() => {
    try {
      localStorage.setItem(TOPBAR_INTENSITY_KEY, String(topBarIntensity));
    } catch {
      // ignore storage errors
    }
  }, [topBarIntensity]);

  // Persist popup list & delivery settings locally
  useEffect(() => {
    saveBrandPopupMessages(brandPopups);
  }, [brandPopups]);

  useEffect(() => {
    savePopupDeliverySettings(popupDeliverySettings);
  }, [popupDeliverySettings]);

  // Persist user-defined custom categories locally
  useEffect(() => {
    saveBharteaSubCategories(bharteaSubCategories);
  }, [bharteaSubCategories]);

  const handleRetryConnection = useCallback(() => {
    setIsCheckingBharteaNet(true);
    setBharteaRetryNotice(null);
    if (retryBharteaTimerRef.current !== null) {
      window.clearTimeout(retryBharteaTimerRef.current);
    }
    retryBharteaTimerRef.current = window.setTimeout(() => {
      retryBharteaTimerRef.current = null;
      const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
      setIsCheckingBharteaNet(false);
      if (onlineNow) {
        setIsBharteaOfflineGateOpen(false);
        setBharteaRetryNotice(null);
        if (activeRouteRef.current !== 'home') {
          goHome();
        }
      } else {
        setBharteaRetryNotice(
          'Still offline. Please turn on mobile data or Wi-Fi and try again.'
        );
      }
    }, 260);
  }, [goHome]);

  useEffect(() => {
    if (isOnline && bharteaRetryNotice) {
      setBharteaRetryNotice(null);
    }
  }, [isOnline, bharteaRetryNotice]);

  // Trigger popup message once per fresh app open on Home
  useEffect(() => {
    if (launchPopupHandledRef.current) return;
    if (!isOnAppLaunchHome || isBrandPopupOpen) {
      if (launchPopupTimerRef.current !== null) {
        window.clearTimeout(launchPopupTimerRef.current);
        launchPopupTimerRef.current = null;
      }
      return;
    }

    const evaluation = evaluatePopupAutoDelivery(
      brandPopupsRef.current,
      popupStateRef.current,
      popupDeliverySettingsRef.current
    );

    if (!evaluation.willOpen || !evaluation.selectedPopup) {
      launchPopupHandledRef.current = true;
      return;
    }

    const delayMs = Math.max(0, evaluation.effectiveDelaySeconds * 1000);
    const openNow = () => {
      launchPopupTimerRef.current = null;
      if (launchPopupHandledRef.current) return;
      if (!isOnAppLaunchHomeRef.current || isBrandPopupOpenRef.current) return;
      const freshEval = evaluatePopupAutoDelivery(
        brandPopupsRef.current,
        popupStateRef.current,
        popupDeliverySettingsRef.current
      );
      launchPopupHandledRef.current = true;
      if (!freshEval.willOpen || !freshEval.selectedPopup) return;
      const chosen = freshEval.selectedPopup;
      const nextState = recordPopupAutoShown(popupStateRef.current, chosen.id);
      popupStateRef.current = nextState;
      setPopupState(nextState);
      setActiveBrandPopup(chosen);
      setActiveBrandPopupPreviewUrl(undefined);
      setIsBrandPopupAutoShow(true);
      setIsBrandPopupOpen(true);
    };

    if (delayMs === 0) {
      const rafId = window.requestAnimationFrame(openNow);
      return () => window.cancelAnimationFrame(rafId);
    }

    launchPopupTimerRef.current = window.setTimeout(openNow, delayMs);
    return () => {
      if (launchPopupTimerRef.current !== null) {
        window.clearTimeout(launchPopupTimerRef.current);
        launchPopupTimerRef.current = null;
      }
    };
  }, [isOnAppLaunchHome, isBrandPopupOpen]);

  // Safety guard: close auto-shown launch popup if navigating away from Home
  useEffect(() => {
    if (!isBrandPopupOpen) return;
    if (
      isBrandPopupAutoShow &&
      (activeRoute !== 'home' || isBharteaDetailOpen || isHomeModalOpen)
    ) {
      setIsBrandPopupOpen(false);
    }
  }, [
    isBrandPopupOpen,
    isBrandPopupAutoShow,
    activeRoute,
    isBharteaDetailOpen,
    isHomeModalOpen,
  ]);

  const handleResetPopupRuntimeCounters = useCallback(() => {
    const next = resetPopupRuntimeCounters(popupStateRef.current);
    popupStateRef.current = next;
    setPopupState(next);
  }, []);

  const handleOpenBrandPopupManual = useCallback(() => {
    const chosen = selectManualPopup(brandPopupsRef.current, popupStateRef.current);
    if (!chosen) return;
    const nextState = markPopupShown(popupStateRef.current, chosen.id);
    setPopupState(nextState);
    setActiveBrandPopup(chosen);
    setActiveBrandPopupPreviewUrl(undefined);
    setIsBrandPopupAutoShow(false);
    setIsBrandPopupOpen(true);
  }, []);

  const handleTopBrandTap = useCallback(() => {
    brandAdminTapCountRef.current += 1;
    if (brandAdminTapTimerRef.current !== null) {
      window.clearTimeout(brandAdminTapTimerRef.current);
      brandAdminTapTimerRef.current = null;
    }
    if (brandPopupDelayTimerRef.current !== null) {
      window.clearTimeout(brandPopupDelayTimerRef.current);
      brandPopupDelayTimerRef.current = null;
    }

    if (brandAdminTapCountRef.current >= 7) {
      brandAdminTapCountRef.current = 0;
      setIsBrandPopupOpen(false);
      if (googleAdminUserRef.current) {
        handleAdminUnlocked(null, 'google');
      } else if (adminSessionTokenRef.current) {
        handleAdminUnlocked(adminSessionTokenRef.current, 'server');
      } else {
        setIsAdminAccessModalOpen(true);
      }
      return;
    }

    brandAdminTapTimerRef.current = window.setTimeout(() => {
      brandAdminTapCountRef.current = 0;
      brandAdminTapTimerRef.current = null;
    }, 2500);

    // Only open the brand popup if user meant a single tap (does not block consecutive 7-tap unlock)
    if (brandAdminTapCountRef.current === 1) {
      brandPopupDelayTimerRef.current = window.setTimeout(() => {
        brandPopupDelayTimerRef.current = null;
        if (brandAdminTapCountRef.current === 1) {
          handleOpenBrandPopupManual();
        }
      }, 450);
    }
  }, [handleAdminUnlocked, handleOpenBrandPopupManual]);

  const handlePreviewBrandPopup = useCallback(
    (msg: BrandPopupMessage, previewImageUrl?: string | null) => {
      setActiveBrandPopup(msg);
      setActiveBrandPopupPreviewUrl(previewImageUrl);
      setIsBrandPopupAutoShow(false);
      setIsBrandPopupOpen(true);
    },
    []
  );

  const handleCloseBrandPopup = useCallback(() => {
    setIsBrandPopupOpen(false);
  }, []);

  const handleBrandPopupExitComplete = useCallback(() => {
    setIsBrandPopupAutoShow(false);
    setActiveBrandPopupPreviewUrl(undefined);
    if (activeRouteRef.current !== 'home') return;
    setIsBrandTitlePulsing(true);
    if (brandPulseTimerRef.current) window.clearTimeout(brandPulseTimerRef.current);
    brandPulseTimerRef.current = window.setTimeout(() => {
      setIsBrandTitlePulsing(false);
    }, 520);
  }, []);

  const reportCloudWriteError = useCallback((err: unknown) => {
    if (err instanceof CloudSyncError) {
      if (err.status === 503 || err.configured === false) {
        setCloudSyncNotice(
          'Saved locally. Add FIREBASE_SERVICE_ACCOUNT (free Service Account JSON) in Settings → Secrets to sync updates live to all users.'
        );
        return;
      }
      if (err.status === 401) {
        setCloudSyncNotice('Cloud sync session is inactive. Changes are saved locally on this device.');
        return;
      }
      if (err.status === 429) {
        setCloudSyncNotice('Daily Firebase free quota exceeded. It resets at midnight Pacific time.');
        return;
      }
      setCloudSyncNotice(`${err.message} Changes are saved locally.`);
      return;
    }
    if (isQuotaExceededError(err)) {
      setCloudSyncNotice(
        'Daily Firebase free quota exceeded. It resets at midnight Pacific time.'
      );
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/permission/i.test(msg)) {
      setCloudSyncNotice(
        'Firestore permission denied. Sign in with prakash21660@gmail.com to sync updates live.'
      );
      return;
    }
    setCloudSyncNotice('Could not sync update to Firebase. Changes are saved locally.');
  }, []);

  const applyCloudContentMerge = useCallback(
    (baseList: BharteaItem[], snap: CloudContentSnapshot): BharteaItem[] => {
      const deletedSet = snap.deletedIds;
      const byId = new Map<string, BharteaItem>();
      for (const item of baseList) {
        if (!deletedSet.has(item.id)) {
          byId.set(item.id, item);
        }
      }
      for (const cloudItem of snap.upserts) {
        if (deletedSet.has(cloudItem.id)) continue;
        const local = byId.get(cloudItem.id);
        const merged: BharteaItem =
          local && local.hasBlob && !cloudItem.url && !cloudItem.thumbnailUrl
            ? { ...cloudItem, hasBlob: local.hasBlob, thumbnailUrl: local.thumbnailUrl }
            : cloudItem;
        byId.set(cloudItem.id, merged);
      }
      const next = Array.from(byId.values());
      next.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      return next;
    },
    []
  );

  // Startup Firestore connection check & persistent offline storage protection
  useEffect(() => {
    void testConnection();
    void requestPersistentStorage();
  }, []);

  // Load POST, ANIMATION, and VIDEO items locally first, then merge any live cloud snapshot
  useEffect(() => {
    let active = true;
    const rafId = window.requestAnimationFrame(() => {
      void loadBharteaItems().then((loaded) => {
        if (!active) return;
        localItemsLoadedRef.current = true;
        const pending = pendingCloudContentRef.current;
        if (pending) {
          setBharteaItems(applyCloudContentMerge(loaded, pending));
        } else {
          setBharteaItems(loaded);
        }
      });
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [applyCloudContentMerge]);

  // Real-time Firestore listeners so every user automatically receives admin updates live
  useEffect(() => {
    const unsubContent = subscribeCloudContentItems((snap) => {
      pendingCloudContentRef.current = snap;
      if (snap.upserts.length > 0) {
        void saveBharteaItemsBatch(snap.upserts).catch(() => {
          // ignore local cache write error
        });
      }
      if (snap.deletedIds.size > 0) {
        for (const id of snap.deletedIds) {
          void deleteBharteaItem(id).catch(() => {
            // ignore local cache delete error
          });
        }
      }
      if (!localItemsLoadedRef.current) return;
      setBharteaItems((prev) => applyCloudContentMerge(prev, snap));
    });

    const unsubPopups = subscribeCloudPopups((snap) => {
      if (!snap.hasRemotePopups) return;
      setBrandPopups(snap.upserts);
    });

    const unsubConfig = subscribeCloudConfig({
      onSubCategories: (map) => setBharteaSubCategories(map),
      onAppearance: (intensity) => setTopBarIntensity(intensity),
      onPopupDelivery: (settings) => setPopupDeliverySettings(settings),
    });

    return () => {
      unsubContent();
      unsubPopups();
      unsubConfig();
    };
  }, [applyCloudContentMerge]);

  // Cache thumbnails & POST/ANIMATION media once on-device in background when online
  useEffect(() => {
    if (!isOnline || bharteaItems.length === 0) return;
    const timer = window.setTimeout(() => {
      void prefetchBharteaThumbnails(bharteaItems);
      void prefetchBharteaPostAndAnimMedia(bharteaItems);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [isOnline, bharteaItems]);

  const getCloudWriterId = useCallback((): string | null => {
    if (googleAdminUserRef.current) return googleAdminUserRef.current.uid;
    if (adminSessionTokenRef.current) return 'admin-password';
    return null;
  }, []);

  const handleSyncAllSettingsToCloud = useCallback(async () => {
    const uid = getCloudWriterId();
    if (!uid) return;
    setIsCloudSyncing(true);
    setCloudSyncNotice(null);
    try {
      const result = await pushAllSettingsAndPopupsToCloud({
        uid,
        items: bharteaItemsRef.current,
        popups: brandPopupsRef.current,
        popupDeliverySettings: popupDeliverySettingsRef.current,
        subCategories: bharteaSubCategoriesRef.current,
        topBarIntensity: topBarIntensityRef.current,
      });
      setCloudSyncNotice(
        result.skippedLocalMediaCount > 0
          ? `Synced ${result.syncedItemsCount} items, popups & settings live. (${result.skippedLocalMediaCount} device-uploaded files require a public URL for other users.)`
          : `All ${result.syncedItemsCount} content items, popups, categories & appearance synced live to every user.`
      );
    } catch (err) {
      reportCloudWriteError(err);
    } finally {
      setIsCloudSyncing(false);
    }
  }, [getCloudWriterId, reportCloudWriteError]);

  const handleChangeTopBarIntensity = useCallback(
    (value: number) => {
      const clamped = Math.min(100, Math.max(0, Math.round(value)));
      setTopBarIntensity(clamped);
      if (appearanceDebounceRef.current !== null) {
        window.clearTimeout(appearanceDebounceRef.current);
      }
      const uid = getCloudWriterId();
      if (!uid) return;
      appearanceDebounceRef.current = window.setTimeout(() => {
        appearanceDebounceRef.current = null;
        void pushAppearanceToCloud(clamped, uid).catch(reportCloudWriteError);
      }, 900);
    },
    [getCloudWriterId, reportCloudWriteError]
  );

  const handleUpdateBrandPopups = useCallback(
    (next: BrandPopupMessage[]) => {
      const prev = brandPopupsRef.current;
      setBrandPopups(next);
      const uid = getCloudWriterId();
      if (!uid) return;
      void pushPopupsDiffToCloud(prev, next, uid).catch(reportCloudWriteError);
    },
    [getCloudWriterId, reportCloudWriteError]
  );

  const handleUpdatePopupDeliverySettings = useCallback(
    (next: PopupDeliverySettings) => {
      setPopupDeliverySettings(next);
      const uid = getCloudWriterId();
      if (!uid) return;
      void pushPopupDeliveryToCloud(next, uid).catch(reportCloudWriteError);
    },
    [getCloudWriterId, reportCloudWriteError]
  );

  const handleSaveBharteaItem = useCallback(
    async (item: BharteaItem, blob?: Blob, dropdownBlob?: Blob | null) => {
      const isNew = !bharteaItems.some((x) => x.id === item.id);
      const uid = getCloudWriterId();
      const canPush = Boolean(uid);

      if (isNew) {
        const topItem: BharteaItem = { ...item, order: 0 };
        const shiftedOthers = bharteaItems
          .filter((x) => x.category === item.category)
          .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
          .map((x, idx) => ({ ...x, order: idx + 1 }));
        await saveBharteaItem(topItem, blob, dropdownBlob);
        if (shiftedOthers.length > 0) {
          await saveBharteaItemsBatch(shiftedOthers);
        }
        const shiftedById = new Map(shiftedOthers.map((x) => [x.id, x]));
        setBharteaItems((prev) => {
          const updatedPrev = prev.map((x) => shiftedById.get(x.id) ?? x);
          const idx = updatedPrev.findIndex((x) => x.id === topItem.id);
          if (idx === -1) return [topItem, ...updatedPrev];
          const next = updatedPrev.slice();
          next[idx] = topItem;
          return next;
        });

        if (canPush && uid) {
          try {
            const res = await pushContentItemToCloud(topItem, uid);
            if (shiftedOthers.length > 0) {
              const remoteIds = new Set(
                pendingCloudContentRef.current?.upserts.map((x) => x.id) ?? []
              );
              const cloudShifted = shiftedOthers.filter((x) => remoteIds.has(x.id));
              if (cloudShifted.length > 0) {
                await pushContentItemsBatchToCloud(cloudShifted, uid);
              }
            }
            if (res.skippedLocalMedia) {
              setCloudSyncNotice(
                'Item synced to all users, but uploaded local files stay on this device. Add a public URL for media to load for everyone.'
              );
            }
          } catch (err) {
            reportCloudWriteError(err);
          }
        }
        return;
      }

      await saveBharteaItem(item, blob, dropdownBlob);
      setBharteaItems((prev) => {
        const idx = prev.findIndex((x) => x.id === item.id);
        if (idx === -1) return [...prev, item];
        const next = prev.slice();
        next[idx] = item;
        return next;
      });

      if (canPush && uid) {
        try {
          const res = await pushContentItemToCloud(item, uid);
          if (res.skippedLocalMedia) {
            setCloudSyncNotice(
              'Changes synced, but local uploaded files stay on this device. Use a public URL to share files with all users.'
            );
          }
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [bharteaItems, getCloudWriterId, reportCloudWriteError]
  );

  const handleDeleteBharteaItem = useCallback(
    async (id: string) => {
      const target = bharteaItems.find((x) => x.id === id);
      await deleteBharteaItem(id);
      setBharteaItems((prev) => prev.filter((x) => x.id !== id));
      const uid = getCloudWriterId();
      if (uid && target) {
        try {
          await pushContentItemTombstoneToCloud(target, uid);
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [bharteaItems, getCloudWriterId, reportCloudWriteError]
  );

  const handleReorderBharteaItems = useCallback(
    async (nextOrdered: BharteaItem[]) => {
      await saveBharteaItemsBatch(nextOrdered);
      const byId = new Map(nextOrdered.map((x) => [x.id, x]));
      setBharteaItems((prev) => prev.map((x) => byId.get(x.id) ?? x));
      const uid = getCloudWriterId();
      if (uid) {
        try {
          await pushContentItemsBatchToCloud(nextOrdered, uid);
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [getCloudWriterId, reportCloudWriteError]
  );

  const handleClearBharteaCategory = useCallback(
    async (category: BharteaCategory) => {
      const toRemove = bharteaItems.filter((x) => x.category === category);
      for (const item of toRemove) {
        await deleteBharteaItem(item.id);
      }
      setBharteaItems((prev) => prev.filter((x) => x.category !== category));
      const uid = getCloudWriterId();
      if (uid && toRemove.length > 0) {
        try {
          await pushContentItemsBatchToCloud(toRemove, uid, true);
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [bharteaItems, getCloudWriterId, reportCloudWriteError]
  );

  const handleUpdateBharteaSubCategories = useCallback(
    (category: BharteaCategory, nextList: string[]) => {
      const nextMap: BharteaSubCategoryMap = {
        ...bharteaSubCategoriesRef.current,
        [category]: nextList,
      };
      setBharteaSubCategories(nextMap);
      const uid = getCloudWriterId();
      if (uid) {
        void pushSubCategoriesToCloud(nextMap, uid).catch(reportCloudWriteError);
      }
    },
    [getCloudWriterId, reportCloudWriteError]
  );

  const handleRenameBharteaSubCategory = useCallback(
    async (category: BharteaCategory, oldName: string, newName: string) => {
      const oldKey = oldName.trim().toLowerCase();
      const trimmedNew = newName.trim().replace(/\s+/g, ' ');
      if (!oldKey || !trimmedNew) return;
      const nextMap: BharteaSubCategoryMap = {
        ...bharteaSubCategoriesRef.current,
        [category]: bharteaSubCategoriesRef.current[category].map((name) =>
          name.trim().toLowerCase() === oldKey ? trimmedNew : name
        ),
      };
      setBharteaSubCategories(nextMap);
      const affected = bharteaItems
        .filter(
          (item) =>
            item.category === category &&
            item.subCategory?.trim().toLowerCase() === oldKey
        )
        .map((item) => ({ ...item, subCategory: trimmedNew }));
      if (affected.length > 0) {
        await saveBharteaItemsBatch(affected);
        const byId = new Map(affected.map((x) => [x.id, x]));
        setBharteaItems((prev) => prev.map((x) => byId.get(x.id) ?? x));
      }
      const uid = getCloudWriterId();
      if (uid) {
        try {
          await pushSubCategoriesToCloud(nextMap, uid);
          if (affected.length > 0) {
            await pushContentItemsBatchToCloud(affected, uid);
          }
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [bharteaItems, getCloudWriterId, reportCloudWriteError]
  );

  const handleDeleteBharteaSubCategory = useCallback(
    async (category: BharteaCategory, targetName: string) => {
      const targetKey = targetName.trim().toLowerCase();
      if (!targetKey) return;
      const nextMap: BharteaSubCategoryMap = {
        ...bharteaSubCategoriesRef.current,
        [category]: bharteaSubCategoriesRef.current[category].filter(
          (name) => name.trim().toLowerCase() !== targetKey
        ),
      };
      setBharteaSubCategories(nextMap);
      const affected = bharteaItems
        .filter(
          (item) =>
            item.category === category &&
            item.subCategory?.trim().toLowerCase() === targetKey
        )
        .map((item) => {
          const { subCategory: _removed, ...rest } = item;
          return rest;
        });
      if (affected.length > 0) {
        await saveBharteaItemsBatch(affected);
        const byId = new Map(affected.map((x) => [x.id, x]));
        setBharteaItems((prev) => prev.map((x) => byId.get(x.id) ?? x));
      }
      const uid = getCloudWriterId();
      if (uid) {
        try {
          await pushSubCategoriesToCloud(nextMap, uid);
          if (affected.length > 0) {
            await pushContentItemsBatchToCloud(affected, uid);
          }
        } catch (err) {
          reportCloudWriteError(err);
        }
      }
    },
    [bharteaItems, getCloudWriterId, reportCloudWriteError]
  );

  // Apply dark mode class, colorScheme, and browser status-bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#262626' : '#ffffff');
    }
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (brandPulseTimerRef.current) window.clearTimeout(brandPulseTimerRef.current);
      if (brandAdminTapTimerRef.current !== null) window.clearTimeout(brandAdminTapTimerRef.current);
      if (brandPopupDelayTimerRef.current !== null) window.clearTimeout(brandPopupDelayTimerRef.current);
      if (launchPopupTimerRef.current !== null) window.clearTimeout(launchPopupTimerRef.current);
      if (retryBharteaTimerRef.current !== null) window.clearTimeout(retryBharteaTimerRef.current);
      if (appearanceDebounceRef.current !== null) window.clearTimeout(appearanceDebounceRef.current);
    };
  }, []);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#f2f3f5] text-neutral-900 dark:bg-[#141414] dark:text-[#f5f5f5]">
      {activeRoute === 'notifications' ? null : (
        <>
          <header
            className={`relative flex h-10 shrink-0 items-center justify-between gap-2 overflow-hidden px-2.5 sm:h-11 sm:gap-4 sm:px-5 lg:px-7 ${
              activeRoute === 'admin-panel'
                ? 'border-b border-white/12 bg-[rgba(66,66,66,0.6)] backdrop-blur-md'
                : 'bg-white dark:bg-[#262626]'
            }`}
          >
            {activeRoute !== 'admin-panel' && (
              <div
                aria-hidden="true"
                className="topbar-spectrum-layer pointer-events-none absolute inset-0"
                style={{ opacity: topBarIntensity / 100 }}
              />
            )}

            {activeRoute === 'admin-panel' ? (
              focusedAdminCategory ? (
                (() => {
                  const meta =
                    focusedAdminCategory === 'post'
                      ? {
                          title: 'POST ADMIN',
                          shortTitle: 'POST',
                          icon: Newspaper,
                          badgeClass: 'border-sky-400/35 bg-sky-500/20 text-sky-300',
                        }
                      : focusedAdminCategory === 'animation'
                        ? {
                            title: 'ANIMATION ADMIN',
                            shortTitle: 'ANIMATION',
                            icon: Film,
                            badgeClass: 'border-violet-400/35 bg-violet-500/20 text-violet-300',
                          }
                        : {
                            title: 'VIDEO ADMIN',
                            shortTitle: 'VIDEO',
                            icon: Video,
                            badgeClass: 'border-rose-400/35 bg-rose-500/20 text-rose-300',
                          };
                  const SectionIcon = meta.icon;
                  return (
                    <>
                      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (bharteaEditorBar?.isOpen) {
                              bharteaEditorActionsRef.current?.close();
                            } else {
                              goHome();
                            }
                          }}
                          aria-label={bharteaEditorBar?.isOpen ? `Back to ${bharteaEditorBar.category.toUpperCase()}` : 'Back to Home'}
                          title="Back"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/25 text-white transition-colors hover:bg-white/15 active:scale-95 sm:h-9 sm:w-9 cursor-pointer"
                        >
                          <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
                        </button>
                        <span
                          aria-hidden="true"
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border sm:h-8 sm:w-8 ${meta.badgeClass}`}
                        >
                          <SectionIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} />
                        </span>
                        <span className="truncate font-display text-xs font-extrabold tracking-wide text-white whitespace-nowrap sm:text-base">
                          <span className="sm:hidden">{meta.shortTitle}</span>
                          <span className="hidden sm:inline">{meta.title}</span>
                        </span>
                      </div>

                      {bharteaEditorBar?.isOpen && (
                        <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            onClick={() => bharteaEditorActionsRef.current?.toggleSchedule()}
                            aria-label="Schedule publishing"
                            aria-pressed={bharteaEditorBar.isSchedulePanelOpen}
                            title={
                              bharteaEditorBar.isScheduled
                                ? 'Scheduled — tap to edit time'
                                : 'Schedule publish time'
                            }
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5 cursor-pointer ${
                              bharteaEditorBar.isScheduled || bharteaEditorBar.isSchedulePanelOpen
                                ? 'border-amber-400/60 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                                : 'border-white/15 bg-black/25 text-white hover:bg-white/15'
                            }`}
                          >
                            <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                            <span className="hidden text-xs font-bold whitespace-nowrap sm:inline">
                              Schedule
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={bharteaEditorBar.isSaving || bharteaEditorBar.isPreparing}
                            onClick={() => bharteaEditorActionsRef.current?.publish()}
                            aria-label={
                              bharteaEditorBar.isEditing
                                ? 'Save changes'
                                : bharteaEditorBar.isScheduled
                                  ? 'Schedule item'
                                  : 'Publish now'
                            }
                            title={
                              bharteaEditorBar.isEditing
                                ? 'Save changes'
                                : bharteaEditorBar.isScheduled
                                  ? 'Schedule item'
                                  : 'Publish now'
                            }
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors active:scale-95 disabled:opacity-50 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3 cursor-pointer disabled:cursor-default ${
                              bharteaEditorBar.isScheduled
                                ? 'border-amber-300/60 bg-amber-500 text-neutral-950 hover:bg-amber-400'
                                : focusedAdminCategory === 'post'
                                  ? 'border-sky-300/50 bg-sky-600 text-white hover:bg-sky-500'
                                  : focusedAdminCategory === 'animation'
                                    ? 'border-violet-300/50 bg-violet-600 text-white hover:bg-violet-500'
                                    : 'border-rose-300/50 bg-rose-600 text-white hover:bg-rose-500'
                            }`}
                          >
                            {bharteaEditorBar.isEditing ? (
                              <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                            ) : bharteaEditorBar.isScheduled ? (
                              <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={2.3} aria-hidden="true" />
                            ) : (
                              <Send className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                            )}
                            <span className="hidden text-xs font-extrabold whitespace-nowrap sm:inline">
                              {bharteaEditorBar.isSaving
                                ? 'Saving...'
                                : bharteaEditorBar.isEditing
                                  ? 'Save'
                                  : bharteaEditorBar.isScheduled
                                    ? 'Schedule'
                                    : 'Publish'}
                            </span>
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()
              ) : (
                <>
                  <div className="relative z-10 flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={goHome}
                      aria-label="Back"
                      title="Back"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/25 text-white transition-colors hover:bg-white/15 active:scale-95 sm:h-9 sm:w-9 cursor-pointer"
                    >
                      <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/25 text-emerald-300 sm:h-8 sm:w-8"
                    >
                      <ShieldCheck className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} />
                    </span>
                    <span className="truncate font-display text-xs font-extrabold tracking-tight text-white whitespace-nowrap sm:text-base">
                      <span className="sm:hidden">ADMIN</span>
                      <span className="hidden sm:inline">ADMIN PANEL</span>
                    </span>
                  </div>

                  <nav
                    aria-label="Admin top bar quick navigation"
                    className="relative z-10 flex shrink-0 items-center gap-0.5 sm:gap-1.5"
                  >
                    {(
                      [
                        { id: 'popups', label: 'Popups', icon: MessageSquareText },
                        { id: 'appearance', label: 'Top Bar', icon: Palette },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const isActive = (adminSection === 'bhartea' ? 'popups' : adminSection) === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => {
                            void loadAdminPanelModule().then((m) => m.preloadAdminSection(item.id));
                          }}
                          onFocus={() => {
                            void loadAdminPanelModule().then((m) => m.preloadAdminSection(item.id));
                          }}
                          onTouchStart={() => {
                            void loadAdminPanelModule().then((m) => m.preloadAdminSection(item.id));
                          }}
                          onClick={() => setAdminSection(item.id)}
                          aria-label={`Admin ${item.label}`}
                          title={item.label}
                          aria-current={isActive ? 'page' : undefined}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5 ${
                            isActive
                              ? 'border-white/75 bg-white text-black shadow-sm'
                              : 'border-transparent bg-transparent text-neutral-200 hover:bg-white/12 hover:text-white'
                          }`}
                        >
                          <Icon
                            className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]"
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                          <span className="hidden text-xs font-bold whitespace-nowrap lg:inline">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={goHome}
                      aria-label="Open BHARTEA"
                      title="Exit to Home"
                      className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-black/25 text-white transition-colors hover:bg-white/15 sm:h-9 sm:w-auto sm:px-2.5 cursor-pointer"
                    >
                      <ExternalLink className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </nav>
                </>
              )
            ) : (
              <>
                <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                  <HamburgerButton
                    isOpen={isDrawerOpen}
                    onClick={() => setIsDrawerOpen((open) => !open)}
                    lightText={topBarIntensity >= 55}
                  />
                  <button
                    ref={brandTitleRef}
                    type="button"
                    onClick={handleTopBrandTap}
                    aria-label="Open BHARTEA"
                    className={`origin-center rounded-md bg-transparent px-0.5 font-display text-base font-extrabold tracking-tight whitespace-nowrap transition-transform duration-300 cursor-pointer select-none focus-visible:outline-none focus-visible:underline sm:px-1 sm:text-lg ${
                      isBrandTitlePulsing ? 'scale-105 ring-2 ring-current/35' : 'scale-100'
                    } ${
                      topBarIntensity >= 55
                        ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]'
                        : 'text-neutral-900 dark:text-white'
                    }`}
                  >
                    BHARTEA
                  </button>
                </div>

                <div className="relative z-10 flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onMouseEnter={() => void loadNotificationsPage()}
                    onTouchStart={() => void loadNotificationsPage()}
                    onFocus={() => void loadNotificationsPage()}
                    onClick={() => navigateTo('notifications')}
                    aria-label="Notifications"
                    title="Notifications"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-transparent transition-all duration-200 hover:opacity-75 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40 cursor-pointer sm:h-9 sm:w-9 ${
                      topBarIntensity >= 55
                        ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]'
                        : 'text-neutral-900 dark:text-white'
                    }`}
                  >
                    <Bell
                      className="notification-bell-ring h-[19px] w-[19px]"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </>
            )}
          </header>

          {activeRoute === 'home' && <OfflineBanner />}
        </>
      )}

      {/* Active Route View */}
      {activeRoute === 'home' ||
      (activeRoute === 'admin-panel' && (!adminAccessEnabled || !isAdminUnlocked)) ? (
        <HomeScreen
          isOnline={isOnline}
          isCheckingNet={isCheckingBharteaNet}
          retryNotice={bharteaRetryNotice}
          onRetryConnection={handleRetryConnection}
          bharteaTab={bharteaTab}
          onChangeBharteaTab={setBharteaTab}
          bharteaItems={bharteaItems}
          bharteaSubCategories={bharteaSubCategories}
          onOpenCategoryAdmin={handleOpenCategoryAdmin}
          showAddButton={adminAccessEnabled && isAdminUnlocked}
          isDetailOpen={
            isBharteaDetailOpen ||
            isDrawerOpen ||
            isBrandPopupOpen ||
            isAdminAccessModalOpen
          }
          onRequireInternet={() => {
            setBharteaRetryNotice(null);
            setIsBharteaOfflineGateOpen(true);
          }}
          onBharteaDetailOpenChange={handleBharteaDetailOpenChange}
        />
      ) : activeRoute === 'admin-panel' ? (
        <Suspense
          fallback={
            <div className="flex flex-1 flex-col gap-3 bg-black px-2 py-3 sm:gap-4 sm:px-3.5 sm:py-4">
              <div className="h-28 animate-pulse rounded-2xl border border-white/12 bg-[rgba(66,66,66,0.45)]" />
              <div className="h-14 animate-pulse rounded-2xl border border-white/12 bg-[rgba(66,66,66,0.45)]" />
              <div className="h-44 animate-pulse rounded-2xl border border-white/12 bg-[rgba(66,66,66,0.45)]" />
            </div>
          }
        >
          <AdminPanel
            topBarIntensity={topBarIntensity}
            onChangeTopBarIntensity={handleChangeTopBarIntensity}
            brandPopups={brandPopups}
            popupState={popupState}
            popupDeliverySettings={popupDeliverySettings}
            onUpdateBrandPopups={handleUpdateBrandPopups}
            onUpdatePopupDeliverySettings={handleUpdatePopupDeliverySettings}
            onResetPopupRuntimeCounters={handleResetPopupRuntimeCounters}
            onPreviewBrandPopup={handlePreviewBrandPopup}
            bharteaItems={bharteaItems}
            bharteaSubCategories={bharteaSubCategories}
            onUpdateBharteaSubCategories={handleUpdateBharteaSubCategories}
            onRenameBharteaSubCategory={handleRenameBharteaSubCategory}
            onDeleteBharteaSubCategory={handleDeleteBharteaSubCategory}
            onSaveBharteaItem={handleSaveBharteaItem}
            onDeleteBharteaItem={handleDeleteBharteaItem}
            onReorderBharteaItems={handleReorderBharteaItems}
            onClearBharteaCategory={handleClearBharteaCategory}
            onOpenHome={goHome}
            activeSection={adminSection}
            onChangeSection={setAdminSection}
            focusedCategory={focusedAdminCategory}
            isOnline={isOnline}
            onBharteaEditorBarStateChange={setBharteaEditorBar}
            bharteaEditorActionsRef={bharteaEditorActionsRef}
            cloudSyncBanner={
              <CloudSyncBanner
                isOnline={isOnline}
                isSyncing={isCloudSyncing}
                isGoogleMode={Boolean(googleAdminUser)}
                googleEmail={googleAdminUser?.email ?? null}
                isLocalMode={isLocalAdminUnlocked && !adminSessionToken && !googleAdminUser}
                notice={cloudSyncNotice}
                onDismissNotice={() => setCloudSyncNotice(null)}
                onSyncAll={() => void handleSyncAllSettingsToCloud()}
                onConnectLiveSync={() => setIsAdminAccessModalOpen(true)}
                onLockAdmin={handleLockAdmin}
              />
            }
          />
        </Suspense>
      ) : (
        <Suspense fallback={<div className="flex-1 bg-[#f2f3f5] dark:bg-[#141414]" />}>
          <NotificationsPage onClose={goHome} />
        </Suspense>
      )}

      {(isDrawerOpen || drawerReady) && (
        <Suspense fallback={null}>
          <SideDrawer
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            isOnHome={activeRoute === 'home'}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            onOpenHome={goHome}
          />
        </Suspense>
      )}

      {isAdminAccessModalOpen && (
        <Suspense fallback={null}>
          <AdminAccessModal
            isOpen={isAdminAccessModalOpen}
            isEnabled={adminAccessEnabled}
            isGoogleUnlocked={Boolean(googleAdminUser)}
            googleEmail={googleAdminUser?.email ?? null}
            isSessionUnlocked={Boolean(adminSessionToken)}
            isLocalUnlocked={isLocalAdminUnlocked}
            onUnlocked={handleAdminUnlocked}
            onToggleEnabled={handleToggleAdminAccess}
            onClose={() => setIsAdminAccessModalOpen(false)}
            onLockSession={handleLockAdmin}
            onProceedToAdmin={() => {
              if (
                !googleAdminUserRef.current &&
                !adminSessionTokenRef.current &&
                !isLocalAdminUnlockedRef.current
              ) {
                return;
              }
              if (!adminAccessEnabled) {
                setAdminAccessEnabled(true);
                saveAdminAccessEnabled(true);
              }
              setIsAdminAccessModalOpen(false);
              setFocusedAdminCategory(null);
              setAdminSection('popups');
              navigateTo('admin-panel');
            }}
          />
        </Suspense>
      )}

      {(isBrandPopupOpen || popupReady) && (
        <Suspense fallback={null}>
          <BrandPopupModal
            isOpen={isBrandPopupOpen && !(activeRoute === 'home' && bharteaTab === 'video')}
            isAutoShow={isBrandPopupAutoShow}
            anchorRef={brandTitleRef}
            popup={activeBrandPopup}
            previewImageUrl={activeBrandPopupPreviewUrl}
            onClose={handleCloseBrandPopup}
            onExitComplete={handleBrandPopupExitComplete}
          />
        </Suspense>
      )}

      {(isBharteaOfflineGateOpen || internetGateReady) && (
        <Suspense fallback={null}>
          <BharteaInternetGateModal
            isOpen={isBharteaOfflineGateOpen}
            isOnline={isOnline}
            isChecking={isCheckingBharteaNet}
            retryNotice={bharteaRetryNotice}
            target="bhartea"
            onClose={() => {
              setIsBharteaOfflineGateOpen(false);
              setBharteaRetryNotice(null);
            }}
            onRetry={handleRetryConnection}
          />
        </Suspense>
      )}
    </div>
  );
}
