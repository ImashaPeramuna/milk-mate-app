import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';

export default function HealthFeedingScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [healthRecords, setHealthRecords] = useState([
    { id: 1, cowId: 'COW001', date: '2025-05-27', status: 'Healthy', notes: 'Routine checkup' },
    { id: 2, cowId: 'COW002', date: '2025-05-26', status: 'Under Observation', notes: 'Slight fever' },
  ]);
  const [feedingRecords, setFeedingRecords] = useState([
    { id: 1, cowId: 'COW001', date: '2025-05-27', feedType: 'Hay', quantity: '10kg' },
    { id: 2, cowId: 'COW002', date: '2025-05-27', feedType: 'Grain', quantity: '5kg' },
  ]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Health & Feeding</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Health Logs</Text>
        <View style={styles.cardGrid}>
          {healthRecords.map((record) => (
            <View key={record.id} style={styles.card}>
              <MaterialCommunityIcons name="heart-pulse" size={30} color="#8B4513" />
              <Text style={styles.cardTitle}>Cow: {record.cowId}</Text>
              <Text style={styles.cardText}>Date: {record.date}</Text>
              <Text style={styles.cardText}>Status: {record.status}</Text>
              <Text style={styles.cardText}>Notes: {record.notes}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.sectionTitle}>Feeding Logs</Text>
        <View style={styles.cardGrid}>
          {feedingRecords.map((record) => (
            <View key={record.id} style={styles.card}>
              <MaterialCommunityIcons name="food" size={30} color="#8B4513" />
              <Text style={styles.cardTitle}>Cow: {record.cowId}</Text>
              <Text style={styles.cardText}>Date: {record.date}</Text>
              <Text style={styles.cardText}>Feed: {record.feedType}</Text>
              <Text style={styles.cardText}>Quantity: {record.quantity}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => navigation.navigate('AddHealthFeeding')}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>Add New Record</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0EAD6',
  },
  header: {
    backgroundColor: '#8B4513',
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#6B3A0A',
  },
  backButton: {
    position: 'absolute',
    top: 15,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFF',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#4A2F0C',
    marginBottom: 15,
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  card: {
    width: '48%',
    backgroundColor: '#FFF8DC',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#D2B48C',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A2F0C',
    marginTop: 10,
  },
  cardText: {
    fontSize: 14,
    color: '#6B3A0A',
    marginTop: 5,
  },
  addButton: {
    flexDirection: 'row',
    backgroundColor: '#6B3A0A',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#4A2F0C',
  },
  addButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
});