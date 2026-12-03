import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Wallet, UserRole, Language, ActiveScreen, DeviceSimulationMode } from '../types';
import { translations } from '../i18n/translations';
import { Api, setAuthToken, isRealJwt } from '../services/api';
import { Storage } from '../services/storage';
import { warmUpWebTranslator } from '../services/translator';

interface ToastInfo {
  visible: boolean;
  message: string;
  type?: 'success' | 'error' | 'info';
}

interface AppContextType {
  // Auth state
  user: User | null;
  wallet: Wallet | null;
  token: string | null;
  activeRole: UserRole;
  isAuthenticated: boolean;
  setUserWallet: (wallet: Wallet) => void;
  setAuthSession: (session: {
    token: string;
    user: User;
    wallet?: Wallet | null;
    activeRole?: UserRole;
  }) => void;
  updateBalance: (delta: number, isPromo?: boolean) => void;
  logout: () => Promise<void>;
  refreshUserData: () => Promise<void>;

  // Navigation
  activeScreen: ActiveScreen;
  navigationParams: any;
  navigateTo: (screen: ActiveScreen, params?: any) => void;
  goBack: () => void;

  // Localization
  language: Language;
  setLanguage: (lang: Language) => void;
  t: typeof translations['vi'];

  // UI state
  isBalanceHidden: boolean;
  toggleBalanceVisibility: () => void;
  toast: ToastInfo;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  hideToast: () => void;

  // Safe area compatibility state
  deviceMode: DeviceSimulationMode;
  setDeviceMode: (mode: DeviceSimulationMode) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const isPartnerRole = (role?: UserRole | null) =>
  role === 'CASHIER' || role === 'MERCHANT_OWNER' || role === 'ADMIN';

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('MEMBER');

  // Start cleanly at AUTH_LOGIN until real session token is verified
  const [screenStack, setScreenStack] = useState<Array<{ screen: ActiveScreen; params?: any }>>([
    { screen: 'AUTH_LOGIN' },
  ]);
  const currentScreenState = screenStack[screenStack.length - 1];
  const activeScreen = currentScreenState?.screen || 'AUTH_LOGIN';
  const navigationParams = currentScreenState?.params || {};

  const [language, setLanguageState] = useState<Language>('vi');
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);
  const [toast, setToast] = useState<ToastInfo>({ visible: false, message: '' });
  const [deviceMode, setDeviceMode] = useState<DeviceSimulationMode>({
    enabled: false,
    device: 'auto',
  });

  useEffect(() => {
    (async () => {
      const savedLang = await Storage.getItem('app_language');
      if (savedLang === 'vi' || savedLang === 'en' || savedLang === 'zh') {
        warmUpWebTranslator(savedLang, false);
        setLanguageState(savedLang);
      }

      const savedToken = await Storage.getItem('auth_token');
      if (savedToken && isRealJwt(savedToken)) {
        setAuthToken(savedToken);
        setTokenState(savedToken);
        const me = await Api.getMe();
        if (me) {
          setUser(me.user);
          setWallet(me.wallet);
          setActiveRole(me.activeRole);
          setScreenStack([{ screen: isPartnerRole(me.activeRole) ? 'A01_DASHBOARD' : 'B01_HOME' }]);
        } else {
          setAuthToken(null);
          setTokenState(null);
          setScreenStack([{ screen: 'AUTH_LOGIN' }]);
        }
      }
    })();
  }, []);

  const setLanguage = (lang: Language) => {
    warmUpWebTranslator(lang, true);
    setLanguageState(lang);
    Storage.setItem('app_language', lang);
  };

  const navigateTo = (screen: ActiveScreen, params?: any) => {
    if (screen === 'B01_HOME' || screen === 'A01_DASHBOARD' || screen === 'AUTH_LOGIN') {
      setScreenStack([{ screen, params }]);
      return;
    }
    setScreenStack((prev) => [...prev, { screen, params }]);
  };

  const goBack = () => {
    setScreenStack((prev) => {
      if (prev.length <= 1) {
        return prev;
      }
      return prev.slice(0, prev.length - 1);
    });
  };

  const setUserWallet = (newWallet: Wallet) => {
    setWallet(newWallet);
  };

  const setAuthSession = (session: {
    token: string;
    user: User;
    wallet?: Wallet | null;
    activeRole?: UserRole;
  }) => {
    const resolvedRole = session.activeRole || 'MEMBER';
    setAuthToken(session.token);
    setTokenState(session.token);
    setUser(session.user);
    if (session.wallet) {
      setWallet(session.wallet);
    }
    setActiveRole(resolvedRole);
    Storage.setItem('active_role', resolvedRole);
    setScreenStack([{ screen: isPartnerRole(resolvedRole) ? 'A01_DASHBOARD' : 'B01_HOME' }]);
    // Refresh balance from DB after login
    setTimeout(async () => {
      try {
        const me = await Api.getMe();
        if (me) {
          setUser(me.user);
          setWallet(me.wallet);
        }
      } catch { /* keep existing */ }
    }, 500);
  };

  const updateBalance = (delta: number, isPromo: boolean = false) => {
    setWallet((prev) => {
      if (!prev) return null;
      if (isPromo) {
        return { ...prev, promotionalBalance: Math.max(0, prev.promotionalBalance + delta) };
      }
      return { ...prev, balance: Math.max(0, prev.balance + delta) };
    });
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast({ visible: false, message: '' });
    }, 3200);
  };

  const hideToast = () => {
    setToast({ visible: false, message: '' });
  };

  const toggleBalanceVisibility = () => {
    setIsBalanceHidden((prev) => !prev);
  };

  const refreshUserData = async () => {
    try {
      const me = await Api.getMe();
      if (me) {
        setUser(me.user);
        setWallet(me.wallet);
        setActiveRole(me.activeRole);
      }
    } catch {
      // Keep existing data
    }
  };

  const logout = async () => {
    setUser(null);
    setWallet(null);
    setTokenState(null);
    setActiveRole('MEMBER');
    setAuthToken(null);
    await Storage.removeItem('auth_token');
    await Storage.removeItem('active_role');
    setScreenStack([{ screen: 'AUTH_LOGIN' }]);
    showToast(translations[language].loggedOutNotice, 'info');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        wallet,
        token,
        activeRole,
        isAuthenticated: !!token,
        setUserWallet,
        setAuthSession,
        updateBalance,
        logout,
        refreshUserData,
        activeScreen,
        navigationParams,
        navigateTo,
        goBack,
        language,
        setLanguage,
        t: translations[language],
        isBalanceHidden,
        toggleBalanceVisibility,
        toast,
        showToast,
        hideToast,
        deviceMode,
        setDeviceMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
