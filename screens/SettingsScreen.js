import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';

export default function SettingsScreen({ navigation }) {
  const [language, setLanguage] = useState('English');

  const changeLanguage = (lang) => {
    setLanguage(lang);
    Alert.alert('Language Changed', `App language set to ${lang}`);
  };

  const syncData = () => {
    Alert.alert('Sync Data', 'Offline data synced successfully!');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Language</Text>
        <View style={styles.optionRow}>
          <TouchableOpacity
            style={[styles.optionButton, language === 'English' && styles.selectedOption]}
            onPress={() => changeLanguage('English')}
          >
            <Text style={styles.optionText}>English</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.optionButton, language === 'Sinhala' && styles.selectedOption]}
            onPress={() => changeLanguage('Sinhala')}
          >
            <Text style={styles.optionText}>Sinhala</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.optionButton, language === 'Tamil' && styles.selectedOption]}
            onPress={() => changeLanguage('Tamil')}
          >
            <Text style={styles.optionText}>Tamil</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>Data Sync</Text>
        <TouchableOpacity style={styles.syncButton} onPress={syncData}>
          <MaterialCommunityIcons name="sync-outline" size={24} color="#FFFFFF" />
          <Text style={styles.syncButtonText}>Sync Offline Data</Text>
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