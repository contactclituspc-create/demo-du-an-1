import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Api } from '../../services/api';
import { formatCurrency, translateErrorMessage } from '../../services/translator';

export const CashierCreatePaymentModal: React.FC = () => {
  const { t, language, goBack, navigateTo, showToast } = useApp();

  const [memberCode, setMemberCode] = useState('0901234821');
  const [tableName, setTableName] = useState(t.defaultVipRoomName);
  const [amountStr, setAmountStr] = useState('1450000');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (tableName === 'Phòng VIP 02' || tableName === 'VIP Room 02' || tableName === 'VIP 02包厢') {
      setTableName(t.defaultVipRoomName);
    }
  }, [language, t.defaultVipRoomName]);

  const parsedAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
  const discount10 = Math.round(parsedAmount * 0.1);
  const netDue = parsedAmount - discount10;

  const formatVND = (num: number) => formatCurrency(num, language);

  // Numeric keypad actions
  const handleNumpadPress = (val: string) => {
    if (val === '000') {
      if (amountStr && amountStr !== '0') {
        setAmountStr(amountStr + '000');
      }
    } else {
      if (amountStr === '0') {
        setAmountStr(val);
      } else {
        setAmountStr(amountStr + val);
      }
    }
  };

  const handleBackspace = () => {
    if (amountStr.length > 0) {
      setAmountStr(amountStr.slice(0, -1));
    }
  };

  const handleClear = () => {
    setAmountStr('');
  };

  const handleSendPaymentRequest = async () => {
    if (!memberCode.trim()) {
      showToast(t.missingMemberCodeToast, 'error');
      return;
    }
    if (parsedAmount <= 0) {
      showToast(t.missingBillAmountToast, 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const intent = await Api.createPaymentIntent({
        merchantId: 'm2',
        branchId: 'b2',
        memberPhoneOrCode: memberCode.trim(),
        originalAmount: parsedAmount,
        tableName: tableName.trim(),
      });

      showToast(t.sentIntentToast, 'success');
      navigateTo('A04_WAITING_INTENT', {
        intent,
        memberCode,
        tableName,
        originalAmount: parsedAmount,
        finalAmount: netDue,
      });
    } catch (err: any) {
      const msg = await translateErrorMessage(err, language, t.sendIntentErrorToast);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeContainer>
      <Header title={t.createIntentTitle} showBack onBack={goBack} rightBadge={t.partnerBadge} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Member Input Card */}
        <Card variant="flat" style={styles.inputCard}>
          <View style={styles.memberHeaderRow}>
            <Text style={styles.label}>{t.memberCodeLabel}</Text>
            <TouchableOpacity
              onPress={() => {
                setMemberCode('0901234821');
                showToast(t.quickFillMemberToast, 'info');
              }}
            >
              <Text style={styles.quickMemberLink}>{t.quickFillMemberLink}</Text>
            </TouchableOpacity>
          </View>
          <Input
            placeholder={t.memberCodePlaceholder}
            value={memberCode}
            onChangeText={setMemberCode}
            keyboardType="phone-pad"
            leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
          />

          <Text style={styles.label}>{t.tableRoomLabel}</Text>
          <Input
            placeholder={t.tableRoomPlaceholder}
            value={tableName}
            onChangeText={setTableName}
            leftIcon={<Ionicons name="bookmark-outline" size={20} color={Colors.textSecondary} />}
          />
        </Card>

        {/* Large Bill Amount Display */}
        <Card variant="darkEmerald" style={styles.amountDisplayCard}>
          <Text style={styles.amountDisplayLabel}>{t.billAmountLabel}</Text>
          <Text style={styles.amountDisplayText}>
            {parsedAmount > 0 ? formatVND(parsedAmount) : formatVND(0)}
          </Text>

          <View style={styles.previewDiscountRow}>
            <Text style={styles.previewDiscountText}>
              {t.previewDiscount}{' '}
              <Text style={styles.previewDiscountHighlight}>-{formatVND(discount10)}</Text>
            </Text>
            <Text style={styles.previewNetText}>
              {t.previewNet}{' '}
              <Text style={styles.previewNetHighlight}>{formatVND(netDue)}</Text>
            </Text>
          </View>
        </Card>

        {/* Full-screen Numpad */}
        <View style={styles.numpadContainer}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['000', '0', 'DEL'],
          ].map((row, rIdx) => (
            <View key={rIdx} style={styles.numpadRow}>
              {row.map((btn) => {
                if (btn === 'DEL') {
                  return (
                    <TouchableOpacity
                      key={btn}
                      onPress={handleBackspace}
                      style={styles.numpadBtn}
                    >
                      <Ionicons name="backspace-outline" size={24} color={Colors.textPrimary} />
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={btn}
                    onPress={() => handleNumpadPress(btn)}
                    style={styles.numpadBtn}
                  >
                    <Text style={styles.numpadDigit}>{btn}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* Send Request Button */}
        <Button
          title={`${t.sendRequestBtn} (${formatVND(netDue)})`}
          onPress={handleSendPaymentRequest}
          loading={isSubmitting}
          variant="primary"
          size="lg"
          style={styles.submitBtn}
          icon={<Ionicons name="send" size={18} color={Colors.onPrimary} />}
        />
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  inputCard: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  memberHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  quickMemberLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.goldDark,
  },
  amountDisplayCard: {
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    alignItems: 'center',
  },
  amountDisplayLabel: {
    fontSize: Typography.sizes.xs,
    color: '#DCEFE9',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  amountDisplayText: {
    fontSize: Typography.sizes.hero,
    fontWeight: '700',
    color: Colors.textInverse,
    marginVertical: Spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  previewDiscountRow: {
    width: '100%',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
    gap: 4,
  },
  previewDiscountText: {
    fontSize: Typography.sizes.xs,
    color: '#DCEFE9',
  },
  previewDiscountHighlight: {
    fontWeight: '800',
    color: Colors.tertiaryGold,
  },
  previewNetText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textInverse,
    fontWeight: '700',
  },
  previewNetHighlight: {
    fontWeight: '800',
    color: Colors.tertiaryGold,
  },
  numpadContainer: {
    gap: 10,
    marginBottom: Spacing.lg,
  },
  numpadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  numpadBtn: {
    flex: 1,
    height: 54,
    marginHorizontal: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  numpadDigit: {
    fontSize: Typography.sizes.xl,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  submitBtn: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
});
