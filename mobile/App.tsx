import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppProvider, useApp } from './src/context/AppContext';
import { Colors, Radius } from './src/constants/theme';
import { Toast } from './src/components/common/Toast';

// Auth screens
import { LoginScreen } from './src/components/auth/LoginScreen';
import { RegisterScreen } from './src/components/auth/RegisterScreen';

// Shared Profile screen
import { ProfileScreen } from './src/components/common/ProfileScreen';

// Member screens
import { MemberHomeScreen } from './src/components/member/MemberHomeScreen';
import { MemberTopupModal } from './src/components/member/MemberTopupModal';
import { MemberDiscoverScreen } from './src/components/member/MemberDiscoverScreen';
import { MemberScanQRScreen } from './src/components/member/MemberScanQRScreen';
import { MemberPaymentReviewModal } from './src/components/member/MemberPaymentReviewModal';
import { MemberReceiptModal } from './src/components/member/MemberReceiptModal';
import { MemberMyQRScreen } from './src/components/member/MemberMyQRScreen';
import { MemberHistoryScreen } from './src/components/member/MemberHistoryScreen';

// Cashier / Owner screens
import { CashierDashboardScreen } from './src/components/cashier/CashierDashboardScreen';
import { CashierCreatePaymentModal } from './src/components/cashier/CashierCreatePaymentModal';
import { CashierWaitingModal } from './src/components/cashier/CashierWaitingModal';
import { CashierCounterQRModal } from './src/components/cashier/CashierCounterQRModal';

const MainNavigator = () => {
  const { activeScreen, activeRole, navigateTo, t } = useApp();
  const insets = useSafeAreaInsets();

  const bottomBarPadding = Math.max(insets.bottom, 10);
  const isPartnerOrStaff =
    activeRole === 'CASHIER' || activeRole === 'MERCHANT_OWNER' || activeRole === 'ADMIN';

  const renderScreen = () => {
    switch (activeScreen) {
      case 'AUTH_LOGIN':
        return <LoginScreen />;
      case 'AUTH_REGISTER':
        return <RegisterScreen />;
      case 'PROFILE':
        return <ProfileScreen />;
      case 'B01_HOME':
        return <MemberHomeScreen />;
      case 'B02_TOPUP':
        return <MemberTopupModal />;
      case 'B05_DISCOVER':
        return <MemberDiscoverScreen />;
      case 'B09_SCAN_QR':
        return <MemberScanQRScreen />;
      case 'B10_CONFIRM_PAY':
        return <MemberPaymentReviewModal />;
      case 'B12_RECEIPT':
        return <MemberReceiptModal />;
      case 'B16_MY_QR':
        return <MemberMyQRScreen />;
      case 'B14_HISTORY':
        return <MemberHistoryScreen />;
      case 'A01_DASHBOARD':
        return <CashierDashboardScreen />;
      case 'A03_CREATE_INTENT':
        return <CashierCreatePaymentModal />;
      case 'A04_WAITING_INTENT':
        return <CashierWaitingModal />;
      case 'A07_COUNTER_QR':
        return <CashierCounterQRModal />;
      default:
        return isPartnerOrStaff ? <CashierDashboardScreen /> : <MemberHomeScreen />;
    }
  };

  const showBottomBar =
    activeScreen === 'B01_HOME' ||
    activeScreen === 'B05_DISCOVER' ||
    activeScreen === 'B14_HISTORY' ||
    activeScreen === 'A01_DASHBOARD' ||
    activeScreen === 'PROFILE';

  return (
    <View style={styles.rootContainer}>
      {renderScreen()}

      {showBottomBar && (
        <View style={[styles.bottomBar, { paddingBottom: bottomBarPadding }]}>
          {!isPartnerOrStaff ? (
            <>
              <TouchableOpacity
                onPress={() => navigateTo('B01_HOME')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'B01_HOME' ? 'home' : 'home-outline'}
                  size={22}
                  color={activeScreen === 'B01_HOME' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'B01_HOME' && styles.tabTextActive,
                  ]}
                >
                  {t.home}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('B05_DISCOVER')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'B05_DISCOVER' ? 'compass' : 'compass-outline'}
                  size={22}
                  color={activeScreen === 'B05_DISCOVER' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'B05_DISCOVER' && styles.tabTextActive,
                  ]}
                >
                  {t.discover}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('B09_SCAN_QR')}
                style={styles.scanTabPill}
                activeOpacity={0.88}
              >
                <View style={styles.scanTabCircle}>
                  <Ionicons name="scan" size={22} color={Colors.onPrimary} />
                </View>
                <Text style={styles.scanTabText}>{t.scanQrBtn}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('B14_HISTORY')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'B14_HISTORY' ? 'receipt' : 'receipt-outline'}
                  size={22}
                  color={activeScreen === 'B14_HISTORY' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'B14_HISTORY' && styles.tabTextActive,
                  ]}
                >
                  {t.history}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('PROFILE')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'PROFILE' ? 'person' : 'person-outline'}
                  size={22}
                  color={activeScreen === 'PROFILE' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'PROFILE' && styles.tabTextActive,
                  ]}
                >
                  {t.profile}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            // Partner / Cashier Bottom Tabs (No role switch!)
            <>
              <TouchableOpacity
                onPress={() => navigateTo('A01_DASHBOARD')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'A01_DASHBOARD' ? 'stats-chart' : 'stats-chart-outline'}
                  size={22}
                  color={activeScreen === 'A01_DASHBOARD' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'A01_DASHBOARD' && styles.tabTextActive,
                  ]}
                >
                  {t.revenueTab}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('A03_CREATE_INTENT')}
                style={styles.tabItem}
              >
                <Ionicons name="add-circle" size={24} color={Colors.primary} />
                <Text style={[styles.tabText, { color: Colors.primary, fontWeight: '700' }]}>
                  {t.collectTab}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('A07_COUNTER_QR')}
                style={styles.tabItem}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={22}
                  color={(activeScreen as string) === 'A07_COUNTER_QR' ? Colors.primary : Colors.textMuted}
                />
                <Text style={styles.tabText}>{t.counterQrTab}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateTo('PROFILE')}
                style={styles.tabItem}
              >
                <Ionicons
                  name={activeScreen === 'PROFILE' ? 'person' : 'person-outline'}
                  size={22}
                  color={activeScreen === 'PROFILE' ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeScreen === 'PROFILE' && styles.tabTextActive,
                  ]}
                >
                  {t.profile}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      <Toast />
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 2,
  },
  tabText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
    fontWeight: '500',
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  scanTabPill: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginTop: -12,
  },
  scanTabCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  scanTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 3,
  },
});
