import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { TranslatedText } from '../common/TranslatedText';
import { Api } from '../../services/api';
import { formatCurrency, getDateLocale } from '../../services/translator';
import { Transaction } from '../../types';

export const MemberHistoryScreen: React.FC = () => {
  const { t, language, goBack } = useApp();

  const [filter, setFilter] = useState<'ALL' | 'TOPUP' | 'PAYMENT'>('ALL');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchTransactions = async () => {
    try {
      const data = await Api.getMemberTransactions();
      setTransactions(Array.isArray(data) ? data : []);
    } catch {
      // Fallback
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

  const filteredList = transactions.filter((item) => {
    if (filter === 'ALL') return true;
    return item.type === filter;
  });

  const dateLocale = getDateLocale(language);
  const formatVND = (num: number) => formatCurrency(num, language);

  return (
    <SafeContainer edges={['top', 'left', 'right']}>
      <Header title={t.historyTitle} showBack onBack={goBack} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
      >
        {/* Filter Pills */}
        <View style={styles.filterBar}>
          <TouchableOpacity
            onPress={() => setFilter('ALL')}
            style={[styles.filterPill, filter === 'ALL' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, filter === 'ALL' && styles.filterTextActive]}>
              {t.filterAll}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilter('TOPUP')}
            style={[styles.filterPill, filter === 'TOPUP' && styles.filterPillActive]}
          >
            <Ionicons
              name="arrow-down-circle"
              size={14}
              color={filter === 'TOPUP' ? Colors.onPrimary : Colors.success}
            />
            <Text style={[styles.filterText, filter === 'TOPUP' && styles.filterTextActive]}>
              {t.filterTopup}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilter('PAYMENT')}
            style={[styles.filterPill, filter === 'PAYMENT' && styles.filterPillActive]}
          >
            <Ionicons
              name="card"
              size={14}
              color={filter === 'PAYMENT' ? Colors.onPrimary : Colors.primary}
            />
            <Text style={[styles.filterText, filter === 'PAYMENT' && styles.filterTextActive]}>
              {t.filterPayment}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Transactions List */}
        <Card variant="flat" style={styles.listCard}>
          {filteredList.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="receipt-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>{t.noTxYet}</Text>
            </View>
          ) : (
            filteredList.map((tx, idx) => (
              <View
                key={tx.id}
                style={[
                  styles.txItem,
                  idx < filteredList.length - 1 && styles.txItemBorder,
                ]}
              >
                <View
                  style={[
                    styles.txIconBox,
                    tx.type === 'TOPUP' ? styles.txIconTopup : styles.txIconPay,
                  ]}
                >
                  <Ionicons
                    name={tx.type === 'TOPUP' ? 'arrow-down' : 'restaurant'}
                    size={20}
                    color={tx.type === 'TOPUP' ? Colors.success : Colors.primary}
                  />
                </View>

                <View style={styles.txMainCol}>
                  <View style={styles.txHeaderLine}>
                    <TranslatedText
                      text={tx.description}
                      translations={tx.descriptionTranslations}
                      style={styles.txDesc}
                      numberOfLines={1}
                    />
                    <Text
                      style={[
                        styles.txAmount,
                        tx.type === 'TOPUP' ? styles.txAmountTopup : styles.txAmountPay,
                      ]}
                    >
                      {tx.type === 'TOPUP' ? '+' : '-'}
                      {formatVND(tx.amount)}
                    </Text>
                  </View>

                  <View style={styles.txSubLine}>
                    <Text style={styles.txCode}>{tx.code}</Text>
                    <Text style={styles.txDate}>
                      {new Date(tx.createdAt).toLocaleDateString(dateLocale, {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </Text>
                  </View>

                  {tx.merchantName ? (
                    <Text style={styles.txVenueText}>
                      <Ionicons name="location-outline" size={11} color={Colors.textSecondary} />{' '}
                      <TranslatedText text={tx.merchantName} translations={tx.merchantTranslations} />{' '}
                      {tx.branchName ? (
                        <>
                          (<TranslatedText text={tx.branchName} translations={tx.branchTranslations} />)
                        </>
                      ) : null}
                    </Text>
                  ) : null}

                  {tx.promotionalAmount ? (
                    <Badge
                      label={`${t.vipDiscountBadgePrefix} -${formatVND(tx.promotionalAmount)}`}
                      variant="gold"
                      size="sm"
                      style={styles.promoBadge}
                    />
                  ) : null}
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: 112,
  },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    fontSize: Typography.sizes.sm,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  filterTextActive: {
    color: Colors.onPrimary,
  },
  listCard: {
    padding: Spacing.md,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: 8,
  },
  emptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.md,
  },
  txItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  txIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  txIconTopup: {
    backgroundColor: Colors.successContainer,
  },
  txIconPay: {
    backgroundColor: Colors.primaryContainer,
  },
  txMainCol: {
    flex: 1,
  },
  txHeaderLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txDesc: {
    fontSize: Typography.sizes.sm,
    fontWeight: '800',
    color: Colors.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  txAmount: {
    fontSize: Typography.sizes.sm,
    fontWeight: '800',
  },
  txAmountTopup: {
    color: Colors.success,
  },
  txAmountPay: {
    color: Colors.textPrimary,
  },
  txSubLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  txCode: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  txDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textMuted,
  },
  txVenueText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  promoBadge: {
    marginTop: 6,
  },
});
