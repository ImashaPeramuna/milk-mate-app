import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useTranslation } from 'react-i18next';
import i18n, { initI18n } from '../i18n'; // Adjust path
import { getFirestore, collection, addDoc, getDocs, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function SettingsScreen({ navigation }) {
  const [language, setLanguage] = useState(i18n.language || 'en');
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSync, setPendingSync] = useState(false);
  const { t } = useTranslation('settings');

  useEffect(() => {
    initI18n().then(() => {
      setLanguage(i18n.language);
    });

    // Monitor network status
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected);
      if (state.isConnected) {
        syncPendingData(); // Attempt to sync pending data when online
      }
    });

    // Check for pending offline data
    checkPendingSync();

    return () => unsubscribe();
  }, []);

  const checkPendingSync = async () => {
    try {
      const pendingData = await AsyncStorage.getItem('pendingSyncData');
      setPendingSync(!!pendingData);
    } catch (error) {
      console.error('Error checking pending sync data:', error);
    }
  };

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

  const syncPendingData = async () => {
    try {
      const pendingData = await AsyncStorage.getItem('pendingSyncData');
      if (!pendingData) return;

      const data = JSON.parse(pendingData);
      for (const item of data) {
        await addDoc(collection(db, item.collection), item.data);
      }

      // Clear pending data after successful sync
      await AsyncStorage.removeItem('pendingSyncData');
      setPendingSync(false);
      Alert.alert(t('syncSuccess'), t('syncSuccessMessage'));
    } catch (error) {
      console.error('Error syncing pending data:', error);
      Alert.alert('Error', t('errorSyncData', { 0: error.message }));
    }
  };

  const syncData = async () => {
    if (isOnline) {
      // Online: Trigger live sync
      try {
        await syncPendingData();
        Alert.alert(t('syncSuccess'), t('syncSuccessMessage'));
      } catch (error) {
        console.error('Error syncing data online:', error);
        Alert.alert('Error', t('errorSyncData', { 0: error.message }));
      }
    } else {
      // Offline: Store data in AsyncStorage for later sync
      try {
        const pendingData = await AsyncStorage.getItem('pendingSyncData');
        let data = pendingData ? JSON.parse(pendingData) : [];

        // Example: Store a notification or other data as pending
        const offlineData = {
          collection: 'notifications',
          data: {
            title: 'Offline Sync Request',
            message: 'Data sync requested while offline.',
            date: Timestamp.fromDate(new Date()),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
            userId: 'offline-user', // Replace with actual user ID if available
          },
        };

        data.push(offlineData);
        await AsyncStorage.setItem('pendingSyncData', JSON.stringify(data));
        setPendingSync(true);
        Alert.alert(t('offlineSync'), t('offlineSyncMessage'));
      } catch (error) {
        console.error('Error storing offline sync data:', error);
        Alert.alert('Error', t('errorSyncData', { 0: error.message }));
      }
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
          <Text style={styles.syncButtonText}>
            {pendingSync ? t('pendingSync') : t('syncData')}
          </Text>
        </TouchableOpacity>
        {pendingSync && (
          <Text style={styles.pendingText}>{t('pendingSyncMessage')}</Text>
        )}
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
  pendingText: {
    fontSize: 14,
    color: '#FF9800',
    marginTop: 10,
  },
});