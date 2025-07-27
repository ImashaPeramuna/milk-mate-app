// screens/SettingsScreen.js
import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useTranslation } from 'react-i18next';
import i18n, { initI18n } from '../i18n'; // Adjust path

export default function SettingsScreen({ navigation }) {
  const [language, setLanguage] = useState(i18n.language || 'en');
  const [isOnline, setIsOnline] = useState(true);
  const { t } = useTranslation('settings');

  useEffect(() => {
    initI18n().then(() => {
      setLanguage(i18n.language);
    });

    // Monitor network status
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected);
    });

    return () => unsubscribe();
  }, []);

  const changeLanguage = async (lang) => {
    try {
      await AsyncStorage.setItem('appLanguage', lang);
      await i18n.changeLanguage(lang);
      setLanguage(lang);
      Alert.alert(
        t('languageChanged'),
        t('languageChangedMessage', { 0: lang })
      );
    } catch (error) {
      console.error('Error changing language:', error);
      Alert.alert('Error', t('errorChangeLanguage'));
    }
  };

  const syncData = async () => {
    if (!isOnline) {
      Alert.alert(t('noConnection'), t('noConnectionMessage'));
      return;
    }

    try {
      // Placeholder for Firestore sync (handled automatically by offline persistence)
      Alert.alert(t('syncSuccess'), t('syncSuccessMessage'));
    } catch (error) {
      console.error('Error syncing data:', error);
      Alert.alert('Error', t('errorSyncData', { 0: error.message }));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>{t('title')}</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>{t('language')}</Text>
        <View style={styles.optionRow}>
          <TouchableOpacity
            style={[styles.optionButton, language === 'en' && styles.selectedOption]}
            onPress={() => changeLanguage('en')}
          >
            <Text style={styles.optionText}>English</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.optionButton, language === 'si' && styles.selectedOption]}
            onPress={() => changeLanguage('si')}
          >
            <Text style={styles.optionText}>Sinhala</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.optionButton, language === 'ta' && styles.selectedOption]}
            onPress={() => changeLanguage('ta')}
          >
            <Text style={styles.optionText}>Tamil</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>{t('syncData')}</Text>
        <TouchableOpacity style={styles.syncButton} onPress={syncData}>
          <MaterialCommunityIcons name="sync-outline" size={24} color="#FFFFFF" />
          <Text style={styles.syncButtonText}>{t('syncData')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginLeft: 10,
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0288D1',
    marginBottom: 10,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  optionButton: {
    flex: 1,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
  },
  selectedOption: {
    backgroundColor: '#4CAF50',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
  },
  syncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0288D1',
    padding: 15,
    borderRadius: 5,
  },
  syncButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
});