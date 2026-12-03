import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Button } from '../common/Button';
import { QRCodeView } from '../common/QRCodeView';
import { Api } from '../../services/api';

export const MemberMyQRScreen: React.FC = () => {
  const { user, t, goBack, showToast } = useApp();

  const [qrPayload, setQrPayload] = useState<string>('MEMBER_QR:MEM_DEMO_0901234821');
  const [tokenCode, setTokenCode] = useState<string>('MEM_DEMO_0901234821');
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchNewQr = async () => {
    setIsLoading(true);
    try {
      const res = await Api.getMemberQr();
      setQrPayload(res.qrPayload);
      setTokenCode(res.tokenCode);
      setTimeLeft(120);
      showToast(t.qrGeneratedToast, 'success');
    } catch {
      const fallbackCode = `MEM_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      setQrPayload(`MEMBER_QR:${fallbackCode}`);
      setTokenCode(fallbackCode);
      setTimeLeft(120);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNewQr();
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      fetchNewQr();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const maskedPhone = user?.phone ? `••${user.phone.slice(-4)}` : '••4821';
  const cleanName = user?.fullName?.replace(/\s*\(.*?\)\s*/g, '').trim() || t.memberFallback;

  return (
    <SafeContainer>
      <Header title={t.myQrTitle} showBack onBack={goBack} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stitch B16 High-Contrast White QR Card */}
        <View style={styles.qrCard}>
          <Text style={styles.memberIdentity}>
            {cleanName} · {t.memberCodePrefix} {maskedPhone}
          </Text>

          <View style={styles.qrQuietBox}>
            <QRCodeView value={qrPayload} size={200} color={Colors.textPrimary} />
          </View>

          <View style={styles.tokenBadge}>
            <Text style={styles.tokenText}>{tokenCode}</Text>
          </View>

          <View style={[styles.timerPill, timeLeft < 20 && styles.timerPillUrgent]}>
            <Ionicons
              name="time-outline"
              size={16}
              color={timeLeft < 20 ? Colors.error : Colors.onTertiary}
            />
            <Text style={[styles.timerText, timeLeft < 20 && { color: Colors.error }]}>
              {t.qrValidForPrefix} {formatTimer(timeLeft)}
            </Text>
          </View>

          <Text style={styles.qrGuide}>
            {t.myQrSubtitle}
          </Text>

          <Button
            title={t.refreshQrBtn}
            onPress={fetchNewQr}
            loading={isLoading}
            variant="outline"
            size="md"
            style={styles.refreshBtn}
            icon={<Ionicons name="refresh-outline" size={16} color={Colors.primary} />}
          />
        </View>

        {/* Bottom Security Card (Stitch B16) */}
        <View style={styles.securityCard}>
          <Ionicons name="shield-checkmark-outline" size={20} color={Colors.primary} />
          <Text style={styles.securityText}>
            {t.qrSecurityNote}
          </Text>
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: 20,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  qrCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 24,
    alignItems: 'center',
    gap: 16,
    ...Shadows.card,
  },
  memberIdentity: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  qrQuietBox: {
    padding: 4,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  tokenBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  tokenText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.warningContainer,
  },
  timerPillUrgent: {
    backgroundColor: Colors.errorContainer,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onTertiary,
    fontVariant: ['tabular-nums'],
  },
  qrGuide: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  refreshBtn: {
    width: '100%',
  },
  securityCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  securityText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
