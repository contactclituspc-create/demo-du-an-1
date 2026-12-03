import React from 'react';
import { Text, TextProps } from 'react-native';
import { useApp } from '../../context/AppContext';
import { TranslationsMap } from '../../types';
import { useTranslatedText } from '../../services/translator';

interface TranslatedTextProps extends TextProps {
  text?: string;
  translations?: TranslationsMap;
  prefix?: string;
  suffix?: string;
  fallback?: string;
}

export const TranslatedText: React.FC<TranslatedTextProps> = ({
  text,
  translations,
  prefix = '',
  suffix = '',
  fallback = '',
  ...textProps
}) => {
  const { language } = useApp();
  const translated = useTranslatedText(text || fallback, language, translations);
  return (
    <Text {...textProps}>
      {prefix}
      {translated}
      {suffix}
    </Text>
  );
};
