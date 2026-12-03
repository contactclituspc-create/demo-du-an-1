import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { Language } from '../../types';
import { useTranslatedText } from '../../services/translator';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  showRoleSwitcher?: boolean;
  showLanguageSwitcher?: boolean;
  rightBadge?: string;
  rightAction?: React.ReactNode;
  variant?: 'light' | 'dark';
  authMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBack,
  showLanguageSwitcher = true,
  rightBadge,
  rightAction,
  variant = 'light',
  authMode = false,
}) => {
  const {
    user,
    activeRole,
    language,
    setLanguage,
    goBack,
    t,
  } = useApp();

  const translatedMerchantName = useTranslatedText(
    user?.merchantName || 'Kingdom KTV Luxury',
    language,
    user?.merchantTranslations
  );

  const isDark = variant === 'dark';

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      goBack();
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return t.memberInitialsFallback;
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Contextual Header (Back + Centered Title)
  if (showBack) {
    return (
      <View
        style={[
          styles.contextualHeader,
          isDark ? styles.contextualHeaderDark : styles.contextualHeaderLight,
        ]}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={[styles.iconBtn, isDark ? styles.iconBtnDark : styles.iconBtnLight]}
          activeOpacity={0.8}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={isDark ? Colors.onPrimary : Colors.textPrimary}
          />
        </TouchableOpacity>

        <View style={styles.centerTitleCol}>
          <Text
            style={[styles.contextualTitle, isDark && styles.contextualTitleDark]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.contextualSub, isDark && styles.contextualSubDark]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.rightSlot}>
          {rightAction ? (
            rightAction
          ) : rightBadge ? (
            <View style={styles.partnerBadge}>
              <Text style={styles.partnerBadgeText}>{rightBadge}</Text>
            </View>
          ) : (
            <View style={styles.rightSpacer} />
          )}
        </View>
      </View>
    );
  }

  // Main Workspace Header (Member / Cashier / Owner / Auth)
  const cleanName = user?.fullName?.replace(/\s*\(.*?\)\s*/g, '').trim() || t.memberFallback;
  const isStaffOrOwner = activeRole === 'CASHIER' || activeRole === 'MERCHANT_OWNER' || activeRole === 'ADMIN';
  const roleBadgeText = activeRole === 'MERCHANT_OWNER' ? t.roleOwnerBadge : t.roleStaffBadge;

  return (
    <View
      style={[
        styles.workspaceHeader,
        isStaffOrOwner && !authMode && styles.workspaceHeaderCashier,
      ]}
    >
      {authMode ? (
        <View style={styles.identityRow}>
          <View style={styles.authBrandBadge}>
            <Ionicons name="shield-checkmark" size={18} color={Colors.onPrimary} />
          </View>
          <View style={styles.nameCol}>
            <Text style={styles.greetingSub} numberOfLines={1}>
              {t.systemBrand}
            </Text>
            <Text style={styles.userName} numberOfLines={1}>
              {title || t.accountTitle}
            </Text>
          </View>
        </View>
      ) : !isStaffOrOwner ? (
        <View style={styles.identityRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{getInitials(cleanName)}</Text>
          </View>
          <View style={styles.nameCol}>
            <Text style={styles.greetingSub} numberOfLines={1}>
              {t.greetingMemberPrefix}
            </Text>
            <Text style={styles.userName} numberOfLines={1}>
              {cleanName}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.cashierIdentityCol}>
          <View style={styles.cashierTopBadgeRow}>
            <View style={styles.partnerBadge}>
              <Text style={styles.partnerBadgeText}>{roleBadgeText}</Text>
            </View>
            <Text style={styles.cashierStaffText} numberOfLines={1}>
              {cleanName}
            </Text>
          </View>
          <Text style={styles.branchTitle} numberOfLines={1}>
            {translatedMerchantName}
          </Text>
        </View>
      )}

      {/* Language Switcher Only (Role switcher removed as requested by business logic) */}
      <View style={styles.rightControls}>
        {showLanguageSwitcher && (
          <View style={styles.langSegmentGroup}>
            {(['vi', 'en', 'zh'] as Language[]).map((langCode) => {
              const active = language === langCode;
              return (
                <TouchableOpacity
                  key={langCode}
                  onPress={() => setLanguage(langCode)}
                  style={[styles.langSegmentBtn, active && styles.langSegmentBtnActive]}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.langSegmentText,
                      active && styles.langSegmentTextActive,
                    ]}
                  >
                    {langCode === 'vi' ? 'VI' : langCode === 'en' ? 'EN' : '中'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  contextualHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    gap: 12,
  },
  contextualHeaderLight: {
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  contextualHeaderDark: {
    backgroundColor: Colors.surfaceInverse,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnLight: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconBtnDark: {
    backgroundColor: Colors.primary,
  },
  centerTitleCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextualTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  contextualTitleDark: {
    color: Colors.onPrimary,
  },
  contextualSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  contextualSubDark: {
    color: Colors.primaryContainer,
  },
  rightSlot: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  rightSpacer: {
    width: 44,
    height: 44,
  },

  workspaceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.background,
    gap: 8,
  },
  workspaceHeaderCashier: {
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingTop: Spacing.md,
  },
  identityRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  authBrandBadge: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameCol: {
    flex: 1,
    minWidth: 0,
  },
  greetingSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '400',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 1,
  },
  cashierIdentityCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cashierTopBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  partnerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldContainer,
  },
  partnerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.onTertiary,
  },
  cashierStaffText: {
    fontSize: 12,
    color: Colors.textSecondary,
    flex: 1,
  },
  branchTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },

  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langSegmentGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    padding: 2,
  },
  langSegmentBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  langSegmentBtnActive: {
    backgroundColor: Colors.primary,
  },
  langSegmentText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  langSegmentTextActive: {
    color: Colors.onPrimary,
    fontWeight: '700',
  },
});
