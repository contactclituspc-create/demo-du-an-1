import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { Input } from '../common/Input';
import { QRCodeView } from '../common/QRCodeView';
import { useTranslatedText } from '../../services/translator';

export const CashierCounterQRModal: React.FC = () => {
  const { user, t, language, goBack, showToast } = useApp();

  const [tableName, setTableName] = useState(t.defaultTableName);
  const rawBranchName = user?.merchantName || 'Kingdom KTV Luxury';
  const translatedBranchName = useTranslatedText(rawBranchName, language, user?.merchantTranslations);
  const [qrToken, setQrToken] = useState('BRANCH_QR:kingdom_ktv_hbt:TABLE_08');

  useEffect(() => {
    if (tableName === 'Bàn 08' || tableName === 'Table 08' || tableName === '8号桌') {
      setTableName(t.defaultTableName);
    }
  }, [language, t.defaultTableName]);

  const handleUpdateTable = (tbl: string) => {
    setTableName(tbl);
    setQrToken(`BRANCH_QR:kingdom_ktv_hbt:${tbl.replace(/\s+/g, '_').toUpperCase()}`);
  };

  const handleCopyToken = () => {
    showToast(`${t.copiedQrTokenToast} ${qrToken}`, 'success');
  };

  return (
    <SafeContainer>
      <Header title={t.counterQrTitle} showBack onBack={goBack} rightBadge={t.partnerBadge} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>{t.counterQrSubtitle}</Text>

        {/* Counter Standee Card (Stitch Dark Emerald & Gold border) */}
        <Card variant="darkEmerald" style={styles.standeeCard} borderRadius={Radius.cardLarge}>
          <View style={styles.standeeHeader}>
            <Ionicons name="storefront" size={20} color={Colors.tertiaryGold} />
            <Text style={styles.venueName}>{translatedBranchName}</Text>
          </View>

          <Badge
            label={tableName}
            variant="gold"
            size="md"
            style={styles.tableBadge}
          />

          {/* Standee QR Box */}
          <View style={styles.qrWrapper}>
            <QRCodeView
              value={qrToken}
              size={220}
              color={Colors.primary}
            />
          </View>

          <Text style={styles.qrHint}>
            {t.counterQrHint}
          </Text>
        </Card>

        {/* Table Selector Card */}
        <Card variant="flat" style={styles.tableSelectorCard}>
          <Text style={styles.selectorLabel}>{t.tableRoomLabel}</Text>
          <Input
            placeholder={t.tableRoomPlaceholder}
            value={tableName}
            onChangeText={handleUpdateTable}
            leftIcon={<Ionicons name="pricetag-outline" size={20} color={Colors.textSecondary} />}
          />

          <View style={styles.presetButtonsRow}>
            {t.tablePresets.map((preset) => (
              <TouchableOpacity
                key={preset}
                onPress={() => handleUpdateTable(preset)}
                style={[
                  styles.presetPill,
                  tableName === preset && styles.presetPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    tableName === preset && styles.presetTextActive,
                  ]}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Copy QR Token Button */}
        <Button
          title={t.copyStandardQrBtn}
          onPress={handleCopyToken}
          variant="outline"
          size="md"
          style={styles.copyBtn}
          icon={<Ionicons name="copy-outline" size={16} color={Colors.primary} />}
        />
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
  standeeCard: {
    width: '100%',
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.tertiaryGold,
  },
  standeeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Spacing.xs,
  },
  venueName: {
    fontSize: Typography.sizes.base,
    fontWeight: '800',
    color: Colors.textInverse,
  },
  tableBadge: {
    marginVertical: Spacing.sm,
  },
  qrWrapper: {
    marginVertical: Spacing.md,
    padding: 6,
    backgroundColor: Colors.surface,
    borderRadius: Radius.cardMedium,
  },
  qrHint: {
    fontSize: Typography.sizes.xs,
    color: '#DCEFE9',
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  tableSelectorCard: {
    width: '100%',
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  selectorLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  presetButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: Spacing.sm,
  },
  presetPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  presetText: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  presetTextActive: {
    color: Colors.onPrimary,
  },
  copyBtn: {
    width: '100%',
  },
});
