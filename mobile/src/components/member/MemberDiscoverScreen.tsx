import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, Image, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { TranslatedText } from '../common/TranslatedText';
import { Api } from '../../services/api';
import { Merchant } from '../../types';

export const MemberDiscoverScreen: React.FC = () => {
  const { t, language, navigateTo } = useApp();

  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'ALL' | 'RESTAURANT' | 'KTV' | 'MASSAGE'>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const loadMerchants = async () => {
    try {
      const list = await Api.getMerchants();
      setMerchants(Array.isArray(list) ? list : []);
    } catch {
      // Fallback handled by Api
    }
  };

  useEffect(() => {
    loadMerchants();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMerchants();
    setRefreshing(false);
  };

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

  const filteredList = (Array.isArray(merchants) ? merchants : []).filter((m) => {
    const code = (m.categoryCode || '').toUpperCase();
    const catId = (m.categoryId || '').toLowerCase();
    const catName = (m.categoryName || '').toLowerCase();

    if (activeCategory === 'RESTAURANT' && !(code === 'RESTAURANT' || catId.includes('restaurant') || catName.includes('nhà hàng'))) {
      return false;
    }
    if (activeCategory === 'KTV' && !(code === 'KTV' || catId.includes('ktv') || catName.includes('ktv'))) {
      return false;
    }
    if (activeCategory === 'MASSAGE' && !(code === 'MASSAGE' || catId.includes('massage') || catName.includes('massage') || catName.includes('spa'))) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const branchMatch = (m.branches || []).some(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.translations?.[language] || '').toLowerCase().includes(q) ||
        (b.address || '').toLowerCase().includes(q) ||
        (b.addressTranslations?.[language] || '').toLowerCase().includes(q)
    );
    return (
      m.name.toLowerCase().includes(q) ||
      (m.translations?.[language] || '').toLowerCase().includes(q) ||
      (m.address || '').toLowerCase().includes(q) ||
      (m.addressTranslations?.[language] || '').toLowerCase().includes(q) ||
      (m.categoryName || '').toLowerCase().includes(q) ||
      (m.categoryTranslations?.[language] || '').toLowerCase().includes(q) ||
      (m.phone || '').includes(q) ||
      branchMatch
    );
  });

  return (
    <SafeContainer edges={['top', 'left', 'right']}>
      <Header />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
      >
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>{t.discoverTitle}</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{filteredList.length} {t.venueCountSuffix}</Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={Colors.textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t.searchVenuePlaceholder}
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'ALL', label: t.filterAll, icon: 'compass-outline' },
              { key: 'RESTAURANT', label: t.restaurant, icon: 'restaurant-outline' },
              { key: 'KTV', label: t.ktv, icon: 'mic-outline' },
              { key: 'MASSAGE', label: t.massage, icon: 'sparkles-outline' },
            ] as const
          ).map((cat) => {
            const active = activeCategory === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => setActiveCategory(cat.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
                activeOpacity={0.82}
              >
                <Ionicons
                  name={cat.icon}
                  size={15}
                  color={active ? Colors.onPrimary : Colors.primary}
                />
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Results List */}
        {filteredList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="search-outline" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>{t.noVenueFoundTitle}</Text>
            <Text style={styles.emptySub}>{t.noVenueFoundSub}</Text>
          </View>
        ) : (
          <View style={styles.venueList}>
            {filteredList.map((merchant) => (
              <TouchableOpacity
                key={merchant.id}
                onPress={() =>
                  navigateTo('B09_SCAN_QR', {
                    presetBranch: merchant.branches?.[0],
                  })
                }
                activeOpacity={0.88}
                style={styles.venueCard}
              >
                {merchant.coverImage ? (
                  <Image
                    source={{ uri: merchant.coverImage }}
                    style={styles.venueImage}
                    resizeMode="cover"
                  />
                ) : null}

                <View style={styles.venueBody}>
                  <View style={styles.venueHeaderRow}>
                    <TranslatedText
                      text={merchant.name}
                      translations={merchant.translations}
                      style={styles.venueName}
                      numberOfLines={1}
                    />
                    <View style={styles.categoryBadge}>
                      {isKnownCategory(merchant) ? (
                        <Text style={styles.categoryBadgeText}>{getCategoryLabel(merchant)}</Text>
                      ) : (
                        <TranslatedText
                          text={getCategoryLabel(merchant)}
                          translations={merchant.categoryTranslations}
                          style={styles.categoryBadgeText}
                        />
                      )}
                    </View>
                  </View>

                  <Text style={styles.venueAddress} numberOfLines={2}>
                    <Ionicons name="location-outline" size={12} color={Colors.textSecondary} />{' '}
                    <TranslatedText text={merchant.address} translations={merchant.addressTranslations} />
                  </Text>

                  <View style={styles.venueFooter}>
                    <Text style={styles.venuePhone}>
                      <Ionicons name="call-outline" size={12} color={Colors.primary} />{' '}
                      {merchant.phone || t.updatingLabel}
                    </Text>
                    <View style={styles.scanChip}>
                      <Ionicons name="qr-code-outline" size={14} color={Colors.onPrimary} />
                      <Text style={styles.scanChipText}>{t.payDiscountChip}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: 112,
    gap: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryContainer,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    minHeight: 48,
    ...Shadows.card,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 10,
  },
  clearBtn: {
    padding: 4,
  },

  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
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
  filterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  filterTextActive: {
    color: Colors.onPrimary,
  },

  venueList: {
    gap: 14,
  },
  venueCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  venueImage: {
    width: '100%',
    height: 150,
    backgroundColor: Colors.surfaceMuted,
  },
  venueBody: {
    padding: 16,
    gap: 8,
  },
  venueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  venueName: {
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
  venueAddress: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  venueFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  venuePhone: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scanChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  scanChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.onPrimary,
  },

  emptyCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
