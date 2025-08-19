import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en';
import ta from './ta';
import si from './si';

const resources = {
  en: {
    common: en.common,
    welcome: en.welcome,
    signup: en.signup,
    login: en.login,
    home: en.home,
    profile: en.profile,
    notification: en.notification,
    cowManagement: en.cowManagement,
    milkRecording: en.milkRecording,
    incomeAnalysis: en.incomeAnalysis,
    settings: en.settings,
    scanner: en.scanner,
    healthFeeding: en.healthFeeding,
    aiInsights: en.aiInsights,
    resources: en.resources,
    calendar: en.calendar,
    authUtils: en.authUtils,
  },
  si: {
    common: si.common,
    welcome: si.welcome,
    signup: si.signup,
    login: si.login,
    home: si.home,
    profile: si.profile,
    notification: si.notification,
    cowManagement: si.cowManagement,
    milkRecording: si.milkRecording,
    incomeAnalysis: si.incomeAnalysis,
    settings: si.settings,
    scanner: si.scanner,
    healthFeeding: si.healthFeeding,
    aiInsights: si.aiInsights,
    resources: si.resources,
    calendar: si.calendar,
    authUtils: si.authUtils,
  },
  ta: {
    common: ta.common,
    welcome: ta.welcome,
    signup: ta.signup,
    login: ta.login,
    home: ta.home,
    profile: ta.profile,
    notification: ta.notification,
    cowManagement: ta.cowManagement,
    milkRecording: ta.milkRecording,
    incomeAnalysis: ta.incomeAnalysis,
    settings: ta.settings,
    scanner: ta.scanner,
    healthFeeding: ta.healthFeeding,
    aiInsights: ta.aiInsights,
    resources: ta.resources,
    calendar: ta.calendar,
    authUtils: ta.authUtils,
  },
};

// Log cowManagement namespace for each language
console.log('en.cowManagement:', en.cowManagement);
console.log('si.cowManagement:', si.cowManagement);
console.log('ta.cowManagement:', ta.cowManagement);

i18n
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    ns: ['common', 'welcome', 'signup', 'login', 'home', 'profile', 'notification', 'cowManagement', 'milkRecording', 'incomeAnalysis', 'settings', 'scanner', 'healthFeeding', 'aiInsights', 'resources', 'calendar', 'authUtils'],
    defaultNS: 'common',
    interpolation: {
      escapeValue: false, 
    },
  }, (err) => {
    if (err) {
      console.error('i18n initialization failed:', err);
    } else {
      console.log('i18n initialized successfully with namespaces:', i18n.options.ns);
      console.log('Available languages:', i18n.languages);
      console.log('cowManagement translations loaded (en):', i18n.getResourceBundle('en', 'cowManagement'));
    }
  });

export const initI18n = async () => {
  try {
    const savedLanguage = await AsyncStorage.getItem('appLanguage');
    console.log('Saved language from AsyncStorage:', savedLanguage);
    if (savedLanguage) {
      await i18n.changeLanguage(savedLanguage);
      console.log('Language changed to:', savedLanguage);
    } else {
      await i18n.changeLanguage('en');
      console.log('Default language set to: en');
    }
  } catch (error) {
    console.error('Error loading language:', error);
  }
};

export default i18n;