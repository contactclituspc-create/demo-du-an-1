import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Button } from '../common/Button';
import { PinModal } from '../common/PinModal';
import { Api } from '../../services/api';
import { useTranslatedText, formatCurrency, translateErrorMessage } from '../../services/translator';

export const MemberPaymentReviewModal: React.FC = () => {
  const { wallet, t, language, goBack, navigateTo, navigationParams, updateBalance, showToast } = useApp();

  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const originalAmount = navigationParams?.originalAmount || 850000;
  const discountAmount = Math.round(originalAmount * 0.1);
  const finalPayable = originalAmount - discountAmount;
  const currentBalance = wallet?.balance ?? 2450000;
  const balanceAfter = Math.max(0, currentBalance - finalPayable);

  const merchantName = navigationParams?.merchantName || 'Nhà Hàng Hoàng Yến Cuisine';
  const merchantTranslations =
    navigationParams?.merchantTranslations ||
    (!navigationParams?.merchantName
      ? { vi: 'Nhà Hàng Hoàng Yến Cuisine', en: 'Hoang Yen Cuisine Restaurant', zh: '黄燕特色美食餐厅' }
      : undefined);
  const branchName = navigationParams?.branchName || 'Chi nhánh Quận 1';
  const branchTranslations =
    navigationParams?.branchTranslations ||
    (!navigationParams?.branchName
      ? { vi: 'Chi nhánh Quận 1', en: 'District 1 Branch', zh: '第1郡分店' }
      : undefined);
  const branchId = navigationParams?.branchId || 'b1';

  const translatedMerchantName = useTranslatedText(merchantName, language, merchantTranslations);
  const translatedBranchName = useTranslatedText(branchName, language, branchTranslations);

  const formatVND = (num: number) => formatCurrency(num, language);

  const handleAuthorizeWithPin = (pin: string) => {
    setIsPinModalVisible(false);
    setIsProcessing(true);

    setTimeout(async () => {
      try {
        const res = await Api.payBranch(branchId, originalAmount, pin);
        updateBalance(-finalPayable, false);

        navigateTo('B12_RECEIPT', {
          transaction: res.transaction,
          merchantName,
          merchantTranslations,
          branchName,
          branchTranslations,
          originalAmount,
          discountAmount,
          finalPayable,
          balanceAfter,
        });
      } catch (err: any) {
        const msg = await translateErrorMessage(err, language, t.payFailedToast);
        showToast(msg, 'error');
      } finally {
        setIsProcessing(false);
      }
    }, 400);
  };

  return (
    <SafeContainer>
      <Header title={t.confirmPayTitle} showBack onBack={goBack} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stitch B10 Merchant & Amount Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.venueIconSquare}>
            <Ionicons name="restaurant-outline" size={24} color={Colors.primary} />
          </View>
          <View style={styles.venueInfo}>
            <Text style={styles.merchantTitle}>{translatedMerchantName}</Text>
            <Text style={styles.branchSub}>{translatedBranchName}</Text>
          </View>
          <View style={styles.heroAmountWrap}>
            <Text style={styles.heroAmountLabel}>{t.payAmountLabel}</Text>
            <Text style={styles.heroAmountValue}>{formatVND(finalPayable)}</Text>
          </View>
        </View>

        {/* Financial Breakdown */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardTitle}>{t.txDetailsTitle}</Text>

          <View style={styles.row}>
            <Text style={styles.label}>{t.originalBill}</Text>
            <Text style={styles.val}>{formatVND(originalAmount)}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>{t.memberDiscount}</Text>
            <Text style={[styles.val, { color: Colors.goldDark }]}>
              -{formatVND(discountAmount)}
            </Text>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{t.finalPayable}</Text>
            <Text style={styles.totalVal}>{formatVND(finalPayable)}</Text>
          </View>
        </View>

        {/* Wallet Balance Impact */}
        <View style={styles.sectionCard}>
          <View style={styles.row}>
            <Text style={styles.label}>{t.availableBalanceLabel}</Text>
            <Text style={styles.val}>{formatVND(currentBalance)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t.balanceAfter}</Text>
            <Text style={[styles.val, { color: Colors.success, fontWeight: '700' }]}>
              {formatVND(balanceAfter)}
            </Text>
          </View>
        </View>

        {/* Helper Guidance */}
        <View style={styles.infoNote}>
          <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
          <Text style={styles.infoNoteText}>
            {t.confirmPayInfoNote}
          </Text>
        </View>
      </ScrollView>

      {/* Sticky Bottom Actions (Stitch B10) */}
      <View style={styles.stickyFooter}>
        <Button
          title={t.confirmPayBtn}
          onPress={() => setIsPinModalVisible(true)}
          loading={isProcessing}
          variant="primary"
          size="lg"
          icon={<Ionicons name="lock-closed-outline" size={18} color={Colors.onPrimary} />}
        />
        <Button
          title={t.cancelTxBtn}
          onPress={goBack}
          variant="ghost"
          size="md"
        />
      </View>

      <PinModal
        visible={isPinModalVisible}
        onClose={() => setIsPinModalVisible(false)}
        onSuccess={handleAuthorizeWithPin}
        title={t.pinModalTitle}
        description={`${t.confirmPayPinDescPrefix} ${formatVND(finalPayable)}`}
      />
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: 24,
    gap: 18,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 20,
    alignItems: 'center',
    gap: 12,
    ...Shadows.card,
  },
  venueIconSquare: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.secondaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  venueInfo: {
    alignItems: 'center',
    gap: 3,
  },
  merchantTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  branchSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  heroAmountWrap: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 14,
    alignItems: 'center',
    gap: 4,
  },
  heroAmountLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  heroAmountValue: {
    fontSize: 32,
    fontWeight: '700',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },

  sectionCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 20,
    gap: 12,
    ...Shadows.card,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  val: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  totalVal: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },

  infoNote: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoNoteText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textPrimary,
    lineHeight: 18,
  },

  stickyFooter: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: 6,
  },
});
