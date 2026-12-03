import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { SafeContainer } from '../common/SafeContainer';
import { Header } from '../common/Header';
import { TranslatedText } from '../common/TranslatedText';
import { Api } from '../../services/api';
import { getImmediateTranslatedText, formatCurrency } from '../../services/translator';
import { TranslationsMap } from '../../types';

export const MemberScanQRScreen: React.FC = () => {
  const { t, language, goBack, navigateTo, showToast } = useApp();
  const [torchOn, setTorchOn] = useState(false);

  const [sampleVenues, setSampleVenues] = useState<Array<{
    id: string;
    name: string;
    translations?: TranslationsMap;
    branchName: string;
    branchTranslations?: TranslationsMap;
    token: string;
    amount: number;
    category: string;
    categoryCode?: string;
    categoryTranslations?: TranslationsMap;
  }>>([
    {
      id: 'b1',
      name: 'Nhà Hàng Hoàng Yến Cuisine',
      translations: { vi: 'Nhà Hàng Hoàng Yến Cuisine', en: 'Hoang Yen Cuisine Restaurant', zh: '黄燕特色美食餐厅' },
      branchName: 'Chi nhánh Quận 1',
      branchTranslations: { vi: 'Chi nhánh Quận 1', en: 'District 1 Branch', zh: '第1郡分店' },
      token: 'BRANCH_QR:hoang_yen_q1',
      amount: 850000,
      category: 'Nhà hàng',
      categoryCode: 'RESTAURANT',
    },
    {
      id: 'b2',
      name: 'Kingdom KTV Luxury',
      translations: { vi: 'Kingdom KTV Luxury', en: 'Kingdom Luxury KTV Club', zh: '王国豪华KTV娱乐会所' },
      branchName: 'Chi nhánh Trung Tâm',
      branchTranslations: { vi: 'Chi nhánh Trung Tâm', en: 'Central Branch', zh: '中心分店' },
      token: 'BRANCH_QR:kingdom_ktv_hbt',
      amount: 1450000,
      category: 'KTV',
      categoryCode: 'KTV',
    },
    {
      id: 'b3',
      name: 'An Nam Traditional Spa & Massage',
      translations: { vi: 'An Nam Traditional Spa & Massage', en: 'An Nam Wellness Spa & Massage', zh: '安南传统养生水疗按摩' },
      branchName: 'Chi nhánh Thảo Điền',
      branchTranslations: { vi: 'Chi nhánh Thảo Điền', en: 'Thao Dien Branch', zh: '草田分店' },
      token: 'BRANCH_QR:annam_spa_td',
      amount: 600000,
      category: 'Massage',
      categoryCode: 'MASSAGE',
    },
  ]);

  useEffect(() => {
    (async () => {
      try {
        const merchants = await Api.getMerchants();
        if (Array.isArray(merchants) && merchants.length > 0) {
          const allBranches = merchants.flatMap((m) =>
            (m.branches || []).map((b) => ({
              ...b,
              merchantName: m.name,
              merchantTranslations: m.translations,
              categoryCode: m.categoryCode,
              categoryTranslations: m.categoryTranslations,
            }))
          );
          setSampleVenues((prev) =>
            prev.map((v) => {
              const matched = allBranches.find((b) => b.counterQrToken === v.token);
              return matched
                ? {
                    ...v,
                    id: matched.id,
                    name: matched.merchantName || v.name,
                    translations: matched.merchantTranslations || v.translations,
                    branchName: matched.name || v.branchName,
                    branchTranslations: matched.translations || v.branchTranslations,
                    categoryCode: matched.categoryCode || v.categoryCode,
                    categoryTranslations: matched.categoryTranslations || v.categoryTranslations,
                  }
                : v;
            })
          );
        }
      } catch {
        // Keep defaults
      }
    })();
  }, []);

  const handleSimulateScan = (venue: typeof sampleVenues[0]) => {
    const localizedName = getImmediateTranslatedText(venue.name, language, venue.translations);
    showToast(`${t.qrRecognizedToast} ${localizedName}`, 'success');
    navigateTo('B10_CONFIRM_PAY', {
      venue,
      originalAmount: venue.amount,
      branchId: venue.id,
      merchantName: venue.name,
      merchantTranslations: venue.translations,
      branchName: venue.branchName,
      branchTranslations: venue.branchTranslations,
    });
  };

  return (
    <SafeContainer backgroundColor={Colors.surfaceInverse} statusBarStyle="light">
      <Header
        title={t.scanTitle}
        showBack
        onBack={goBack}
        variant="dark"
        rightAction={
          <TouchableOpacity
            onPress={() => {
              setTorchOn(!torchOn);
              showToast(torchOn ? t.torchOffToast : t.torchOnToast, 'info');
            }}
            style={[styles.torchIconBtn, torchOn && styles.torchIconBtnActive]}
          >
            <Ionicons
              name={torchOn ? 'flash' : 'flash-outline'}
              size={20}
              color={torchOn ? Colors.onTertiary : Colors.onPrimary}
            />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stitch B09 Square Scan Window with Gold Corner Markers */}
        <View style={styles.viewfinderSection}>
          <View style={styles.viewfinderBox}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            <View style={styles.scanLine} />
            <Ionicons name="qr-code-outline" size={56} color="rgba(220, 239, 233, 0.25)" />
          </View>

          <Text style={styles.scanHeadline}>{t.scanHeadline}</Text>
          <Text style={styles.scanSub}>{t.scanHint}</Text>
        </View>

        {/* Sample Counter QRs for 1-tap Demo */}
        <View style={styles.sampleSection}>
          <Text style={styles.sampleTitle}>{t.sampleVenues}</Text>
          <View style={styles.sampleList}>
            {sampleVenues.map((v) => (
              <TouchableOpacity
                key={v.id}
                onPress={() => handleSimulateScan(v)}
                activeOpacity={0.85}
                style={styles.sampleCard}
              >
                <View style={styles.sampleLeft}>
                  <View style={styles.sampleTopRow}>
                    <TranslatedText
                      text={v.name}
                      translations={v.translations}
                      style={styles.sampleName}
                      numberOfLines={1}
                    />
                    <View style={styles.sampleCategoryPill}>
                      <Text style={styles.sampleCategoryText}>
                        {v.categoryCode === 'RESTAURANT'
                          ? t.restaurant
                          : v.categoryCode === 'KTV'
                          ? t.ktv
                          : v.categoryCode === 'MASSAGE'
                          ? t.massage
                          : v.category}
                      </Text>
                    </View>
                  </View>
                  <TranslatedText
                    text={v.branchName}
                    translations={v.branchTranslations}
                    style={styles.sampleBranch}
                  />
                  <Text style={styles.sampleAmount}>
                    {formatCurrency(v.amount, language)}
                  </Text>
                </View>
                <View style={styles.scanSimulateBadge}>
                  <Ionicons name="scan" size={16} color={Colors.onPrimary} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Stitch B09 Bottom Controls */}
        <View style={styles.footerControls}>
          <TouchableOpacity
            onPress={() => navigateTo('B16_MY_QR')}
            activeOpacity={0.85}
            style={styles.switchMyQrBtn}
          >
            <Ionicons name="qr-code-outline" size={20} color={Colors.onPrimary} />
            <Text style={styles.switchMyQrText}>{t.switchToMyQrBtn}</Text>
          </TouchableOpacity>

          <Text style={styles.securityCaption}>
            {t.scanSecurityCaption}
          </Text>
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
    gap: 24,
  },
  torchIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  torchIconBtnActive: {
    backgroundColor: Colors.tertiaryGold,
  },

  viewfinderSection: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: 14,
  },
  viewfinderBox: {
    width: 248,
    height: 248,
    borderRadius: Radius.xl,
    borderWidth: 2,
    borderColor: 'rgba(220, 239, 233, 0.35)',
    backgroundColor: '#192723',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: Colors.tertiaryGold,
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: Radius.lg,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: Radius.lg,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: Radius.lg,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: Radius.lg,
  },
  scanLine: {
    position: 'absolute',
    width: 204,
    height: 2,
    backgroundColor: Colors.tertiaryGold,
  },
  scanHeadline: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.onPrimary,
    textAlign: 'center',
  },
  scanSub: {
    fontSize: 12,
    color: Colors.primaryContainer,
    textAlign: 'center',
    maxWidth: 280,
  },

  sampleSection: {
    gap: 10,
  },
  sampleTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryContainer,
  },
  sampleList: {
    gap: 10,
  },
  sampleCard: {
    backgroundColor: '#192723',
    borderWidth: 1,
    borderColor: '#29403A',
    borderRadius: Radius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sampleLeft: {
    flex: 1,
    gap: 3,
  },
  sampleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sampleName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.onPrimary,
  },
  sampleCategoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldContainer,
  },
  sampleCategoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.onTertiary,
  },
  sampleBranch: {
    fontSize: 12,
    color: Colors.primaryContainer,
  },
  sampleAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.tertiaryGold,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  scanSimulateBadge: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  footerControls: {
    gap: 12,
  },
  switchMyQrBtn: {
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  switchMyQrText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onPrimary,
  },
  securityCaption: {
    fontSize: 12,
    color: Colors.primaryContainer,
    textAlign: 'center',
  },
});
