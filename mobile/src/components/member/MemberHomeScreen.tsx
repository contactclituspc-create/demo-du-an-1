import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, RefreshControl, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { TranslatedText } from '../common/TranslatedText';
import { Api } from '../../services/api';
import { formatCurrency, getDateLocale } from '../../services/translator';
import { Transaction, Merchant } from '../../types';

export const MemberHomeScreen: React.FC = () => {
  const {
    wallet,
    t,
    language,
    navigateTo,
    isBalanceHidden,
    toggleBalanceVisibility,
    refreshUserData,
  } = useApp();

  const [refreshing, setRefreshing] = useState(false);
  const [recentTx, setRecentTx] = useState<Transaction[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [activeCategory, setActiveCategory] = useState<'ALL' | 'RESTAURANT' | 'KTV' | 'MASSAGE'>('ALL');

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshUserData();
    await loadInitialData();
    setRefreshing(false);
  };

  const loadInitialData = async () => {
    try {
      const [txList, merchList] = await Promise.all([
        Api.getMemberTransactions(),
        Api.getMerchants(),
      ]);
      setRecentTx(Array.isArray(txList) ? txList.slice(0, 3) : []);
      setMerchants(Array.isArray(merchList) ? merchList : []);
    } catch {
      // Fallback handled by Api
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const dateLocale = getDateLocale(language);

  const formatVND = (num?: number) => formatCurrency(num, language);

  const filteredMerchants = (Array.isArray(merchants) ? merchants : []).filter((m) => {
    if (activeCategory === 'ALL') return true;
    const code = (m.categoryCode || '').toUpperCase();
    const catId = (m.categoryId || '').toLowerCase();
    const catName = (m.categoryName || '').toLowerCase();
    if (activeCategory === 'RESTAURANT') {
      return code === 'RESTAURANT' || catId.includes('restaurant') || catName.includes('nhà hàng') || catName.includes('ẩm thực');
    }
    if (activeCategory === 'KTV') {
      return code === 'KTV' || catId.includes('ktv') || catName.includes('ktv') || catName.includes('karaoke');
    }
    if (activeCategory === 'MASSAGE') {
      return code === 'MASSAGE' || catId.includes('massage') || catName.includes('massage') || catName.includes('spa');
    }
    return true;
  });

  const featuredMerchant = filteredMerchants[0];
  const secondaryMerchants = filteredMerchants.slice(1, 3);

  const isKnownCategory = (m: Merchant) => {
    const code = (m.categoryCode || '').toUpperCase();
    return code === 'RESTAURANT' || code === 'KTV' || code === 'MASSAGE';
  };

  const getCategoryLabel = (m: Merchant) => {
    const code = (m.categoryCode || '').toUpperCase();
    if (code === 'RESTAURANT') return t.restaurant;
    if (code === 'KTV') return t.ktv;
    if (code === 'MASSAGE') return t.massage;
    return m.categoryName || t.partnerFallback;
  };

  return (
    <SafeContainer edges={['top', 'left', 'right']}>
      <Header />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
      >
        {/* Stitch B01 Wallet Balance Hero Card */}
        <View style={styles.walletCard}>
          <View style={styles.walletTopRow}>
            <View style={styles.walletLabelGroup}>
              <Ionicons name="wallet-outline" size={16} color={Colors.primaryContainer} />
              <Text style={styles.walletLabel}>{t.availableBalance}</Text>
            </View>
            <TouchableOpacity
              onPress={toggleBalanceVisibility}
              style={styles.eyeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isBalanceHidden ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={Colors.primaryContainer}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.walletBottomRow}>
            <View style={styles.walletBalanceCol}>
              <Text style={styles.balanceText}>
                {isBalanceHidden ? `•••••••• ${language === 'vi' ? 'đ' : 'VND'}` : formatVND(wallet?.balance ?? 2450000)}
              </Text>
              <Text style={styles.promoText}>
                {t.promotionalBalance}:{' '}
                {isBalanceHidden ? `•••••• ${language === 'vi' ? 'đ' : 'VND'}` : formatVND(wallet ? wallet.promotionalBalance : 150000)}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => navigateTo('B02_TOPUP')}
              activeOpacity={0.85}
              style={styles.topupHeroBtn}
            >
              <Ionicons name="add" size={17} color={Colors.onTertiary} />
              <Text style={styles.topupHeroText}>{t.topupBtn}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stitch B01 Quick Actions (3 Cards) */}
        <View style={styles.quickGrid}>
          <TouchableOpacity
            onPress={() => navigateTo('B09_SCAN_QR')}
            style={styles.quickCard}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIconBox, { backgroundColor: Colors.primary }]}>
              <Ionicons name="scan-outline" size={20} color={Colors.onPrimary} />
            </View>
            <Text style={styles.quickLabel} numberOfLines={1}>
              {t.scanQrBtn}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigateTo('B16_MY_QR')}
            style={styles.quickCard}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIconBox, { backgroundColor: Colors.secondaryContainer }]}>
              <Ionicons name="qr-code-outline" size={20} color={Colors.primary} />
            </View>
            <Text style={styles.quickLabel} numberOfLines={1}>
              {t.myQrBtn}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigateTo('B14_HISTORY')}
            style={styles.quickCard}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIconBox, { backgroundColor: Colors.goldContainer }]}>
              <Ionicons name="receipt-outline" size={20} color={Colors.onTertiary} />
            </View>
            <Text style={styles.quickLabel} numberOfLines={1}>
              {t.historyBtn}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stitch B01 Category Discovery */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.categoriesTitle}</Text>
            <TouchableOpacity onPress={() => navigateTo('B05_DISCOVER')}>
              <Text style={styles.seeAllLink}>{t.seeAll}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
          >
            <TouchableOpacity
              onPress={() => setActiveCategory('ALL')}
              style={[styles.categoryPill, activeCategory === 'ALL' && styles.categoryPillActive]}
              activeOpacity={0.82}
            >
              <Ionicons
                name="compass-outline"
                size={15}
                color={activeCategory === 'ALL' ? Colors.onPrimary : Colors.primary}
              />
              <Text style={[styles.categoryText, activeCategory === 'ALL' && styles.categoryTextActive]}>
                {t.filterAll}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveCategory('RESTAURANT')}
              style={[styles.categoryPill, activeCategory === 'RESTAURANT' && styles.categoryPillActive]}
              activeOpacity={0.82}
            >
              <Ionicons
                name="restaurant-outline"
                size={15}
                color={activeCategory === 'RESTAURANT' ? Colors.onPrimary : Colors.primary}
              />
              <Text style={[styles.categoryText, activeCategory === 'RESTAURANT' && styles.categoryTextActive]}>
                {t.restaurant}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveCategory('KTV')}
              style={[styles.categoryPill, activeCategory === 'KTV' && styles.categoryPillActive]}
              activeOpacity={0.82}
            >
              <Ionicons
                name="mic-outline"
                size={15}
                color={activeCategory === 'KTV' ? Colors.onPrimary : Colors.primary}
              />
              <Text style={[styles.categoryText, activeCategory === 'KTV' && styles.categoryTextActive]}>
                {t.ktv}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveCategory('MASSAGE')}
              style={[styles.categoryPill, activeCategory === 'MASSAGE' && styles.categoryPillActive]}
              activeOpacity={0.82}
            >
              <Ionicons
                name="sparkles-outline"
                size={15}
                color={activeCategory === 'MASSAGE' ? Colors.onPrimary : Colors.primary}
              />
              <Text style={[styles.categoryText, activeCategory === 'MASSAGE' && styles.categoryTextActive]}>
                {t.massage}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Featured Merchant Hero Card */}
          {featuredMerchant && (
            <TouchableOpacity
              onPress={() =>
                navigateTo('B09_SCAN_QR', {
                  presetBranch: featuredMerchant.branches?.[0],
                })
              }
              activeOpacity={0.9}
              style={styles.featuredCard}
            >
              {featuredMerchant.coverImage ? (
                <Image
                  source={{ uri: featuredMerchant.coverImage }}
                  style={styles.featuredImage}
                  resizeMode="cover"
                />
              ) : null}
              <View style={styles.featuredBody}>
                <View style={styles.featuredTitleRow}>
                  <TranslatedText
                    text={featuredMerchant.name}
                    translations={featuredMerchant.translations}
                    style={styles.featuredName}
                    numberOfLines={1}
                  />
                  <View style={styles.categoryBadge}>
                    {isKnownCategory(featuredMerchant) ? (
                      <Text style={styles.categoryBadgeText}>{getCategoryLabel(featuredMerchant)}</Text>
                    ) : (
                      <TranslatedText
                        text={getCategoryLabel(featuredMerchant)}
                        translations={featuredMerchant.categoryTranslations}
                        style={styles.categoryBadgeText}
                      />
                    )}
                  </View>
                </View>
                <TranslatedText
                  text={featuredMerchant.address}
                  translations={featuredMerchant.addressTranslations}
                  style={styles.featuredAddress}
                  numberOfLines={1}
                />
              </View>
            </TouchableOpacity>
          )}

          {/* Compact 2-Column Secondary Venues */}
          {secondaryMerchants.length > 0 && (
            <View style={styles.compactGrid}>
              {secondaryMerchants.map((merchant) => (
                <TouchableOpacity
                  key={merchant.id}
                  onPress={() =>
                    navigateTo('B09_SCAN_QR', {
                      presetBranch: merchant.branches?.[0],
                    })
                  }
                  activeOpacity={0.88}
                  style={styles.compactCard}
                >
                  {merchant.coverImage ? (
                    <Image
                      source={{ uri: merchant.coverImage }}
                      style={styles.compactImage}
                      resizeMode="cover"
                    />
                  ) : null}
                  <View style={styles.compactBody}>
                    {isKnownCategory(merchant) ? (
                      <Text style={styles.compactCategory}>{getCategoryLabel(merchant)}</Text>
                    ) : (
                      <TranslatedText
                        text={getCategoryLabel(merchant)}
                        translations={merchant.categoryTranslations}
                        style={styles.compactCategory}
                      />
                    )}
                    <TranslatedText
                      text={merchant.name}
                      translations={merchant.translations}
                      style={styles.compactName}
                      numberOfLines={1}
                    />
                    <TranslatedText
                      text={merchant.address}
                      translations={merchant.addressTranslations}
                      style={styles.compactAddress}
                      numberOfLines={1}
                    />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Stitch B01 Recent Transactions (Single Clean Card with Dividers) */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.recentTxTitle}</Text>
            <TouchableOpacity onPress={() => navigateTo('B14_HISTORY')}>
              <Text style={styles.seeAllLink}>{t.history}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.txGroupCard}>
            {recentTx.length === 0 ? (
              <Text style={styles.emptyText}>{t.noTxYet}</Text>
            ) : (
              recentTx.map((tx, idx) => (
                <View
                  key={tx.id}
                  style={[styles.txRow, idx < recentTx.length - 1 && styles.txRowDivider]}
                >
                  <View style={styles.txLeft}>
                    <View
                      style={[
                        styles.txIconBox,
                        tx.type === 'TOPUP'
                          ? { backgroundColor: Colors.successContainer }
                          : { backgroundColor: Colors.surfaceMuted },
                      ]}
                    >
                      <Ionicons
                        name={tx.type === 'TOPUP' ? 'arrow-down-outline' : 'restaurant-outline'}
                        size={18}
                        color={Colors.primary}
                      />
                    </View>
                    <View style={styles.txInfoCol}>
                      <TranslatedText
                        text={tx.merchantName || tx.description}
                        translations={tx.merchantName ? tx.merchantTranslations : tx.descriptionTranslations}
                        style={styles.txName}
                        numberOfLines={1}
                      />
                      <Text style={styles.txMeta} numberOfLines={1}>
                        {new Date(tx.createdAt).toLocaleDateString(dateLocale)} · {tx.code}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.txRight}>
                    <Text
                      style={[
                        styles.txAmount,
                        tx.type === 'TOPUP' ? { color: Colors.success } : { color: Colors.textPrimary },
                      ]}
                    >
                      {tx.type === 'TOPUP' ? '+' : '-'}
                      {formatVND(tx.amount)}
                    </Text>
                    <View style={styles.txStatusPill}>
                      <Text style={styles.txStatusText}>
                        {tx.type === 'TOPUP' ? t.statusSuccess : t.statusPaid}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
    paddingBottom: 112,
    gap: 22,
  },
  // Wallet Hero Card (Stitch Primary #154C43)
  walletCard: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: 20,
    gap: 14,
    ...Shadows.hero,
  },
  walletTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryContainer,
  },
  eyeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  walletBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  walletBalanceCol: {
    flex: 1,
  },
  balanceText: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.onPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  promoText: {
    fontSize: 12,
    color: Colors.primaryContainer,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  topupHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    backgroundColor: Colors.goldContainer,
    borderRadius: Radius.md,
  },
  topupHeroText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.onTertiary,
  },

  // Quick Actions (3 equal cards)
  quickGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  quickCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 8,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Shadows.card,
  },
  quickIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'center',
  },

  // Sections
  sectionBlock: {
    gap: 12,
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
  seeAllLink: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },

  // Category Pills
  categoryScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    minHeight: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  categoryTextActive: {
    color: Colors.onPrimary,
  },

  // Featured Venue Card
  featuredCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  featuredImage: {
    width: '100%',
    height: 164,
    backgroundColor: Colors.surfaceMuted,
  },
  featuredBody: {
    padding: 16,
    gap: 6,
  },
  featuredTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  featuredName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.secondaryContainer,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  featuredAddress: {
    fontSize: 12,
    color: Colors.textSecondary,
  },

  // Compact 2-Column Venue Cards
  compactGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  compactCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  compactImage: {
    width: '100%',
    height: 92,
    backgroundColor: Colors.surfaceMuted,
  },
  compactBody: {
    padding: 12,
    gap: 3,
  },
  compactCategory: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  compactName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  compactAddress: {
    fontSize: 11,
    color: Colors.textSecondary,
  },

  // Recent Transactions Group Card
  txGroupCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  txIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  txName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  txMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  txStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.successContainer,
  },
  txStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
});
