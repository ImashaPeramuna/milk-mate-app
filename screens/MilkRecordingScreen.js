import { StyleSheet, View, Text, TouchableOpacity, FlatList, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';

// Sample milk records
const initialRecords = [
  { id: '1', date: '2025-05-01', cow: 'Bessie', liters: 20 },
  { id: '2', date: '2025-05-01', cow: 'Daisy', liters: 15 },
  { id: '3', date: '2025-05-02', cow: 'Bessie', liters: 22 },
];

export default function MilkRecordingScreen({ navigation }) {
  const [records, setRecords] = useState(initialRecords);
  const [liters, setLiters] = useState('');
  const [selectedCow, setSelectedCow] = useState('Bessie');

  const addRecord = () => {
    if (!liters || isNaN(liters)) {
      alert('Please enter a valid amount of liters');
      return;
    }
    const newRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      cow: selectedCow,
      liters: parseFloat(liters),
    };
    setRecords([newRecord, ...records]);
    setLiters('');
  };

  const renderRecord = ({ item }) => (
    <View style={styles.recordCard}>
      <Text style={styles.recordText}>Date: {item.date}</Text>
      <Text style={styles.recordText}>Cow: {item.cow}</Text>
      <Text style={styles.recordText}>Liters: {item.liters}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>Record Milk</Text>
      </View>
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Select Cow:</Text>
        <View style={styles.picker}>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setSelectedCow('Bessie')}
          >
            <Text style={selectedCow === 'Bessie' ? styles.selectedText : styles.pickerText}>
              Bessie
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setSelectedCow('Daisy')}
          >
            <Text style={selectedCow === 'Daisy' ? styles.selectedText : styles.pickerText}>
              Daisy
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.label}>Liters Produced:</Text>
        <TextInput
          style={styles.input}
          value={liters}
          onChangeText={setLiters}
          keyboardType="numeric"
          placeholder="Enter liters"
        />
        <TouchableOpacity style={styles.addButton} onPress={addRecord}>
          <Text style={styles.addButtonText}>Add Record</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={records}
        renderItem={renderRecord}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.emptyText}>No records added yet.</Text>}
      />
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
  inputContainer: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    color: '#333',
    marginBottom: 5,
  },
  picker: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  pickerButton: {
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#F5F5F5',
  },
  pickerText: {
    color: '#333',
    fontSize: 16,
  },
  selectedText: {
    color: '#0288D1',
    fontSize: 16,
    fontWeight: 'bold',
  },
  input: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 5,
    padding: 10,
    fontSize: 16,
    marginBottom: 15,
  },
  addButton: {
    backgroundColor: '#0288D1',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  list: {
    padding: 20,
  },
  recordCard: {
    backgroundColor: '#F5F5F5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  recordText: {
    fontSize: 14,
    color: '#333',
  },
  emptyText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginTop: 20,
  },
});