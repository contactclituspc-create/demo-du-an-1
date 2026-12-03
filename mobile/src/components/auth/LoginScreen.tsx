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

export const LoginScreen: React.FC = () => {
  const { t, language, navigateTo, showToast, setAuthSession } = useApp();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showToast(t.loginInvalidEmail, 'error');
      return;
    }

    setIsLoading(true);
    try {
      const res = await Api.quickLogin(cleanEmail);
      setAuthSession({
        token: res.token,
        user: res.user,
        wallet: res.wallet,
        activeRole: res.activeRole,
      });
      showToast(t.loginSuccessToast, 'success');
    } catch (err: any) {
      const msg = await translateErrorMessage(err, language, t.loginNetworkError);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeContainer>
      <Header authMode title={t.login} showRoleSwitcher={false} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandBox}>
          <View style={styles.brandIconWrapper}>
            <Ionicons name="shield-checkmark" size={30} color={Colors.onPrimary} />
          </View>
          <Text style={styles.title}>{t.loginTitle}</Text>
          <Text style={styles.subtitle}>{t.loginSubtitle}</Text>
        </View>

        <View style={styles.formCard}>
          <Input
            label={t.emailLabel}
            placeholder={t.loginEmailPlaceholder}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Ionicons name="mail-outline" size={20} color={Colors.textSecondary} />}
          />

          <Button
            title={t.loginBtn}
            onPress={handleLogin}
            loading={isLoading}
            variant="primary"
            size="lg"
            style={styles.actionBtn}
          />

          <TouchableOpacity
            onPress={() => navigateTo('AUTH_REGISTER')}
            style={styles.switchAuthBtn}
          >
            <Text style={styles.switchAuthText}>{t.noAccount}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoBox}>
          <View style={styles.infoHeader}>
            <Ionicons name="information-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.infoTitle}>{t.roleByEmailTitle}</Text>
          </View>
          <Text style={styles.infoLine}>{t.roleByEmailOwner}</Text>
          <Text style={styles.infoLine}>{t.roleByEmailCashier}</Text>
          <Text style={styles.infoLine}>{t.roleByEmailOther}</Text>
        </View>
      </ScrollView>
    </SafeContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: 20,
  },
  brandBox: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  brandIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    ...Shadows.hero,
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
  actionBtn: {
    marginTop: 6,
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
  infoBox: {
    backgroundColor: Colors.secondaryContainer,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 16,
    gap: 4,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  infoLine: {
    fontSize: 12,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
});
