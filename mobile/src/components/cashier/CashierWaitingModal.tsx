import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { formatCurrency } from '../../services/translator';

export const CashierWaitingModal: React.FC = () => {
  const { t, language, goBack, navigateTo, navigationParams, showToast } = useApp();

  const intent = navigationParams?.intent;
  const memberCode = navigationParams?.memberCode || '0901234821';
  const tableName = navigationParams?.tableName || t.defaultVipRoomName;
  const originalAmount = navigationParams?.originalAmount || 1450000;
  const finalAmount = navigationParams?.finalAmount || 1305000;
  const intentCode = intent?.intentCode || `INT${Math.floor(100000 + Math.random() * 900000)}`;

  const [timeLeft, setTimeLeft] = useState(120);
  const [isConfirmed, setIsConfirmed] = useState(false);

  useEffect(() => {
    if (timeLeft <= 0) {
      showToast(t.intentTimeoutToast, 'error');
      goBack();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatVND = (num: number) => formatCurrency(num, language);

  const handleSimulateMemberAccept = () => {
    setIsConfirmed(true);
    showToast(t.intentConfirmedNotice, 'success');
    setTimeout(() => {
      navigateTo('A01_DASHBOARD');
    }, 1800);
  };

  return (
    <SafeContainer>
      <Header title={t.waitingModalTitle} showBack onBack={goBack} rightBadge={t.partnerBadge} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>{t.waitingSubtitle}</Text>

        {/* Live Status Card */}
        <Card variant="elevated" style={styles.statusCard} borderRadius={Radius.cardLarge}>
          {isConfirmed ? (
            <View style={styles.successBox}>
              <View style={styles.successIconCircle}>
                <Ionicons name="checkmark" size={48} color={Colors.onPrimary} />
              </View>
              <Text style={styles.successTitle}>{t.waitingSuccessTitle}</Text>
              <Text style={styles.successSub}>{t.waitingSuccessSub}</Text>
            </View>
          ) : (
            <View style={styles.waitingBox}>
              <View style={styles.spinnerCircle}>
                <ActivityIndicator size="large" color={Colors.primary} />
              </View>

              {/* Countdown circle/timer */}
              <View style={styles.timerRow}>
                <Ionicons name="time-outline" size={18} color={Colors.primary} />
                <Text style={styles.timerText}>
                  {t.autoCancelIn}: <Text style={styles.timerHighlight}>{timeLeft}s</Text>
                </Text>
              </View>

              <Badge label={t.waitingPinBadge} variant="primary" size="md" />
            </View>
          )}

          {/* Intent Summary */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t.intentCode}</Text>
              <Text style={styles.summaryCode}>{intentCode}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t.memberPhoneSummaryLabel}</Text>
              <Text style={styles.summaryVal}>{memberCode}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t.tableRoomLabel}</Text>
              <Text style={styles.summaryVal}>{tableName}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t.amountToCollectLabel}</Text>
              <Text style={styles.summaryAmount}>{formatVND(finalAmount)}</Text>
            </View>
          </View>
        </Card>

        {/* Simulate Confirmation for Demo Testing */}
        {!isConfirmed && (
          <TouchableOpacity
            onPress={handleSimulateMemberAccept}
            style={styles.simulateBtn}
            activeOpacity={0.85}
          >
            <Ionicons name="flash" size={18} color={Colors.goldDark} />
            <Text style={styles.simulateBtnText}>{t.simulateMemberAcceptBtn}</Text>
          </TouchableOpacity>
        )}

        {/* Cancel Button */}
        {!isConfirmed && (
          <Button
            title={t.cancelIntentBtn}
            onPress={goBack}
            variant="ghost"
            size="md"
            style={styles.cancelBtn}
          />
        )}
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    alignItems: 'center',
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  statusCard: {
    width: '100%',
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  waitingBox: {
    alignItems: 'center',
    marginVertical: Spacing.md,
    gap: 12,
  },
  spinnerCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  timerHighlight: {
    fontWeight: '800',
    color: Colors.primary,
  },
  successBox: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.success,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  successTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  successSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  summaryBox: {
    width: '100%',
    backgroundColor: Colors.surfaceMuted,
    padding: Spacing.md,
    borderRadius: Radius.cardMedium,
    marginTop: Spacing.lg,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  summaryCode: {
    fontSize: Typography.sizes.xs,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: 1,
  },
  summaryVal: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },
  summaryAmount: {
    fontSize: Typography.sizes.lg,
    fontWeight: '800',
    color: Colors.primary,
  },
  simulateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.goldContainer,
    borderWidth: 1,
    borderColor: Colors.tertiaryGold,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    width: '100%',
    marginVertical: Spacing.md,
  },
  simulateBtnText: {
    fontSize: Typography.sizes.xs,
    fontWeight: '800',
    color: Colors.goldDark,
  },
  cancelBtn: {
    marginTop: Spacing.xs,
  },
});
