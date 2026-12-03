import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from './SafeContainer';
import { Header } from './Header';
import { Button } from './Button';
import { Language } from '../../types';
import { useTranslatedText, formatCurrency } from '../../services/translator';

export const ProfileScreen: React.FC = () => {
  const { user, wallet, activeRole, language, setLanguage, logout, t } = useApp();

  const cleanName = user?.fullName?.replace(/\s*\(.*?\)\s*/g, '').trim() || t.memberFallback;
  const nameParts = cleanName.split(/\s+/);
  const initials =
    nameParts.length === 1
      ? nameParts[0].substring(0, 2).toUpperCase()
      : (nameParts[nameParts.length - 2][0] + nameParts[nameParts.length - 1][0]).toUpperCase();

  const getRoleLabel = () => {
    if (activeRole === 'MERCHANT_OWNER') return t.roleOwnerFull;
    if (activeRole === 'CASHIER') return t.roleCashierFull;
    if (activeRole === 'ADMIN') return t.roleAdminFull;
    return t.roleMemberFull;
  };

  const translatedMerchantName = useTranslatedText(
    user?.merchantName || 'Kingdom KTV Luxury',
    language,
    user?.merchantTranslations
  );
  const translatedBranchName = useTranslatedText(
    user?.branchName || '',
    language,
    user?.branchTranslations
  );

  const isStaffOrOwner = activeRole === 'CASHIER' || activeRole === 'MERCHANT_OWNER' || activeRole === 'ADMIN';
  const formatVND = (num?: number) => formatCurrency(num, language);

  return (
    <SafeContainer edges={['top', 'left', 'right']}>
      <Header />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.fullName}>{cleanName}</Text>
          <Text style={styles.emailText}>{user?.email || '-'}</Text>
          <View style={styles.rolePill}>
            <Ionicons
              name={isStaffOrOwner ? 'storefront-outline' : 'diamond-outline'}
              size={14}
              color={Colors.primary}
            />
            <Text style={styles.rolePillText}>{getRoleLabel()}</Text>
          </View>
        </View>

        {/* Personal Details Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>{t.personalInfoTitle}</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t.fullNameLabel}</Text>
            <Text style={styles.infoValue}>{cleanName}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{user?.email || '-'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t.phoneLabel}</Text>
            <Text style={[styles.infoValue, styles.tabular]}>{user?.phone || t.notUpdatedYet}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t.statusLabel}</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{t.statusActive}</Text>
            </View>
          </View>

          {isStaffOrOwner ? (
            <>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t.assignedVenueLabel}</Text>
                <Text style={styles.infoValue}>{translatedMerchantName}</Text>
              </View>
              {user?.branchName ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t.branchLabel}</Text>
                  <Text style={styles.infoValue}>{translatedBranchName}</Text>
                </View>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t.mainWalletLabel}</Text>
                <Text style={[styles.infoValue, styles.tabular, { color: Colors.primary }]}>
                  {formatVND(wallet?.balance)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t.promoWalletLabel}</Text>
                <Text style={[styles.infoValue, styles.tabular, { color: Colors.goldDark }]}>
                  {formatVND(wallet?.promotionalBalance)}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Language Preference */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>{t.displayLanguageTitle}</Text>
          <View style={styles.langRow}>
            {(
              [
                { code: 'vi', label: 'Tiếng Việt' },
                { code: 'en', label: 'English' },
                { code: 'zh', label: '中文' },
              ] as Array<{ code: Language; label: string }>
            ).map((item) => {
              const active = language === item.code;
              return (
                <TouchableOpacity
                  key={item.code}
                  onPress={() => setLanguage(item.code)}
                  style={[styles.langChip, active && styles.langChipActive]}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.langChipText, active && styles.langChipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Logout CTA at Bottom */}
        <View style={styles.logoutWrap}>
          <Button
            title={t.logoutAccountBtn}
            onPress={logout}
            variant="danger"
            size="lg"
            icon={<Ionicons name="log-out-outline" size={18} color={Colors.onPrimary} />}
          />
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: 112,
    gap: 14,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 18,
    alignItems: 'center',
    gap: 4,
    ...Shadows.card,
  },
  avatarLarge: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  fullName: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  emailText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.secondaryContainer,
    marginTop: 6,
  },
  rolePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },

  infoCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 8,
    ...Shadows.card,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'right',
    flex: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    backgroundColor: Colors.successContainer,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  langChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  langChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  langChipTextActive: {
    color: Colors.onPrimary,
  },
  logoutWrap: {
    marginTop: 4,
  },
});
