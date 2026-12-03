import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { TranslatedText } from '../common/TranslatedText';
import { Api } from '../../services/api';
import { formatCurrency, getDateLocale } from '../../services/translator';
import { Transaction } from '../../types';

export const CashierDashboardScreen: React.FC = () => {
  const { t, language, navigateTo } = useApp();

  const [refreshing, setRefreshing] = useState(false);
  const [todayTransactions, setTodayTransactions] = useState<Transaction[]>([]);

  const totalRevenue = 18450000;
  const txCount = 24;
  const platformFee = Math.round(totalRevenue * 0.05);
  const estNetPayout = totalRevenue - platformFee;

  const fetchTransactions = async () => {
    try {
      const data = await Api.getBranchTransactions();
      setTodayTransactions(Array.isArray(data) ? data : []);
    } catch {
      // Fallback handled by Api
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  };

  const dateLocale = getDateLocale(language);
  const formatVND = (num: number) => formatCurrency(num, language);

  return (
    <SafeContainer edges={['top', 'left', 'right']}>
      <Header />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
      >
        {/* Stitch A01 Scan-First Primary CTA */}
        <TouchableOpacity
          onPress={() => navigateTo('A03_CREATE_INTENT')}
          activeOpacity={0.88}
          style={styles.scanHeroBtn}
        >
          <View style={styles.scanHeroLeft}>
            <View style={styles.scanHeroIconBox}>
              <Ionicons name="qr-code-outline" size={24} color={Colors.onPrimary} />
            </View>
            <View style={styles.scanHeroTextCol}>
              <Text style={styles.scanHeroTitle}>{t.createIntentBtn}</Text>
              <Text style={styles.scanHeroSub}>{t.createIntentSub}</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.primaryContainer} />
        </TouchableOpacity>

        {/* Secondary Counter QR Action */}
        <TouchableOpacity
          onPress={() => navigateTo('A07_COUNTER_QR')}
          activeOpacity={0.85}
          style={styles.counterQrBtn}
        >
          <View style={styles.counterQrLeft}>
            <View style={styles.counterQrIconBox}>
              <Ionicons name="storefront-outline" size={18} color={Colors.onTertiary} />
            </View>
            <Text style={styles.counterQrText}>{t.showCounterQrBtn}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
        </TouchableOpacity>

        {/* Stitch A01 Today KPI 2x2 Grid */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.todayHeading}</Text>
            <Text style={styles.timeMeta}>{t.liveUpdatedMeta}</Text>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t.kpiSuccessTx}</Text>
                <Text style={styles.kpiValue}>{txCount}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t.kpiTotalPayment}</Text>
                <Text style={[styles.kpiValue, { color: Colors.primary }]}>
                  {formatVND(totalRevenue)}
                </Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t.feeRate}</Text>
                <Text style={styles.kpiValue}>{formatVND(platformFee)}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t.estNetPayout}</Text>
                <Text style={[styles.kpiValue, { color: Colors.success }]}>
                  {formatVND(estNetPayout)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Stitch A01 Today Transaction Feed */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.latestTxHeading}</Text>
            <Text style={styles.seeAllLink}>{todayTransactions.length} {t.txCountShort}</Text>
          </View>

          <View style={styles.txGroupCard}>
            {todayTransactions.map((tx, idx) => (
              <View
                key={tx.id}
                style={[styles.txRow, idx < todayTransactions.length - 1 && styles.txRowDivider]}
              >
                <View style={styles.txLeft}>
                  <TranslatedText
                    text={tx.description}
                    translations={tx.descriptionTranslations}
                    style={styles.txTitle}
                    numberOfLines={1}
                  />
                  <Text style={styles.txMeta}>
                    {new Date(tx.createdAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })} · {tx.code}
                  </Text>
                </View>
                <View style={styles.txRight}>
                  <Text style={styles.txAmount}>{formatVND(tx.amount)}</Text>
                  <View style={styles.txBadge}>
                    <Text style={styles.txBadgeText}>{t.statusPaid}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: 112,
    gap: 18,
  },
  scanHeroBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.hero,
  },
  scanHeroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  scanHeroIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryHover,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanHeroTextCol: {
    flex: 1,
  },
  scanHeroTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.onPrimary,
  },
  scanHeroSub: {
    fontSize: 12,
    color: Colors.primaryContainer,
    marginTop: 2,
  },
  counterQrBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.card,
  },
  counterQrLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  counterQrIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: Colors.goldContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterQrText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },

  sectionBlock: {
    gap: 12,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  timeMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  seeAllLink: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },

  kpiGrid: {
    gap: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 4,
    ...Shadows.card,
  },
  kpiLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },

  txGroupCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    gap: 12,
  },
  txRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  txLeft: {
    flex: 1,
    minWidth: 0,
  },
  txTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  txMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  txBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.successContainer,
  },
  txBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
});
