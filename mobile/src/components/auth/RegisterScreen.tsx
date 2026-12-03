import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Shadows } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Api } from '../../services/api';
import { translateErrorMessage } from '../../services/translator';

export const RegisterScreen: React.FC = () => {
  const { t, language, navigateTo, showToast, setAuthSession } = useApp();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim()) {
      showToast(t.registerMissingName, 'error');
      return;
    }
    if (!phone.trim()) {
      showToast(t.registerMissingPhone, 'error');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      showToast(t.registerInvalidEmail, 'error');
      return;
    }
    if (pin.length !== 6) {
      showToast(t.registerInvalidPin, 'error');
      return;
    }

    setIsLoading(true);
    try {
      const res = await Api.quickLogin(email.trim().toLowerCase(), fullName.trim(), phone.trim(), pin.trim());
      setAuthSession({
        token: res.token,
        user: res.user,
        wallet: res.wallet,
        activeRole: res.activeRole,
      });
      showToast(t.registerSuccessToast, 'success');
    } catch (err: any) {
      const msg = await translateErrorMessage(err, language, t.registerFailToast);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeContainer>
      <Header
        title={t.registerHeaderTitle}
        showBack
        onBack={() => navigateTo('AUTH_LOGIN')}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandBox}>
          <View style={styles.badgePromo}>
            <Ionicons name="sparkles" size={14} color={Colors.onTertiary} />
            <Text style={styles.badgePromoText}>{t.registerPromoBadge}</Text>
          </View>
          <Text style={styles.title}>{t.registerTitle}</Text>
          <Text style={styles.subtitle}>{t.registerSubtitle}</Text>
        </View>

        <View style={styles.formCard}>
          <Input
            label={t.fullNameLabel}
            placeholder={t.fullNamePlaceholder}
            value={fullName}
            onChangeText={setFullName}
            leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label={t.phoneLabel}
            placeholder={t.phonePlaceholder}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            leftIcon={<Ionicons name="call-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label={t.emailLabel}
            placeholder={t.registerEmailPlaceholder}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Ionicons name="mail-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label={t.pinLabel}
            placeholder={t.pinPlaceholder}
            value={pin}
            onChangeText={setPin}
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry
            helper={t.pinHint}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} />}
          />

          <Button
            title={t.registerCta}
            onPress={handleRegister}
            loading={isLoading}
            variant="primary"
            size="lg"
            style={styles.registerBtn}
          />

          <TouchableOpacity
            onPress={() => navigateTo('AUTH_LOGIN')}
            style={styles.switchAuthBtn}
          >
            <Text style={styles.switchAuthText}>{t.hasAccount}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: 16,
  },
  brandBox: {
    alignItems: 'center',
    gap: 6,
  },
  badgePromo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.goldContainer,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  badgePromoText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.onTertiary,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 20,
    ...Shadows.card,
  },
  registerBtn: {
    marginTop: 8,
  },
  switchAuthBtn: {
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  switchAuthText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
});
