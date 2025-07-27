// i18n/index.js
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en';
import ta from './ta';
import si from './si';

const resources = {
  en: { settings: en.settings },
  ta: { settings: ta.settings },
  si: { settings: si.settings },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    ns: ['settings'],
    defaultNS: 'settings',
    interpolation: {
      escapeValue: false, // React Native handles escaping
    },
  });

export const initI18n = async () => {
  try {
    const savedLanguage = await AsyncStorage.getItem('appLanguage');
    if (savedLanguage) {
      await i18n.changeLanguage(savedLanguage);
    } else {
      await i18n.changeLanguage('en');
    }
  } catch (error) {
    console.error('Error loading language:', error);
  }
};

export default i18n;