import React, { useState } from 'react';
import { StyleSheet, Text, View, Modal, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import { useApp } from '../../context/AppContext';

interface PinModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (pin: string) => void;
  title?: string;
  description?: string;
}

export const PinModal: React.FC<PinModalProps> = ({
  visible,
  onClose,
  onSuccess,
  title,
  description,
}) => {
  const { t } = useApp();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handlePressDigit = (num: string) => {
    if (pin.length < 6) {
      const nextPin = pin + num;
      setPin(nextPin);
      setErrorMsg('');

      if (nextPin.length === 6) {
        // Complete
        setTimeout(() => {
          onSuccess(nextPin);
          setPin('');
        }, 150);
      }
    }
  };

  const handleBackspace = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      setErrorMsg('');
    }
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const handleClose = () => {
    setPin('');
    setErrorMsg('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{title || t.pinModalTitle}</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.description}>{description || t.pinModalDesc}</Text>

          {/* 6 Dots Indicator */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3, 4, 5].map((index) => {
              const filled = index < pin.length;
              return (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    filled && styles.dotFilled,
                    !!errorMsg && styles.dotError,
                  ]}
                />
              );
            })}
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          {/* Quick Demo PIN Helper */}
          <TouchableOpacity
            onPress={() => {
              setPin('123456');
              setTimeout(() => {
                onSuccess('123456');
                setPin('');
              }, 150);
            }}
            style={styles.quickFillPill}
          >
            <Text style={styles.quickFillText}>{t.quickFillPin}</Text>
          </TouchableOpacity>

          {/* Numeric Keypad */}
          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['C', '0', 'DEL'],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((btn) => {
                  if (btn === 'DEL') {
                    return (
                      <TouchableOpacity
                        key={btn}
                        onPress={handleBackspace}
                        style={styles.keypadBtn}
                      >
                        <Ionicons name="backspace-outline" size={24} color={Colors.textPrimary} />
                      </TouchableOpacity>
                    );
                  }
                  if (btn === 'C') {
                    return (
                      <TouchableOpacity
                        key={btn}
                        onPress={handleClear}
                        style={styles.keypadBtn}
                      >
                        <Text style={styles.keypadActionText}>{t.numpadClear}</Text>
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={btn}
                      onPress={() => handlePressDigit(btn)}
                      style={styles.keypadBtn}
                    >
                      <Text style={styles.keypadDigitText}>{btn}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 43, 37, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.cardLarge,
    borderTopRightRadius: Radius.cardLarge,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  closeBtn: {
    padding: 6,
  },
  description: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: Spacing.lg,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.borderDark,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  dotError: {
    borderColor: Colors.error,
    backgroundColor: Colors.error,
  },
  errorText: {
    fontSize: Typography.sizes.sm,
    color: Colors.error,
    marginBottom: Spacing.sm,
  },
  quickFillPill: {
    backgroundColor: Colors.goldContainer,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    marginBottom: Spacing.lg,
  },
  quickFillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: '700',
    color: Colors.goldDark,
  },
  keypad: {
    width: '100%',
    maxWidth: 320,
    gap: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keypadBtn: {
    width: 72,
    height: 56,
    borderRadius: Radius.cardMedium,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keypadDigitText: {
    fontSize: Typography.sizes.xl,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  keypadActionText: {
    fontSize: Typography.sizes.sm,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
