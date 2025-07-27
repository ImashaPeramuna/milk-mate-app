import { StyleSheet, View, Text, TouchableOpacity, FlatList, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, query, where, onSnapshot, writeBatch, setDoc, getDoc } from 'firebase/firestore';

export default function MilkRecordingScreen({ navigation }) {
  const [records, setRecords] = useState([]);
  const [cows, setCows] = useState([]);
  const [liters, setLiters] = useState('');
  const [selectedCowId, setSelectedCowId] = useState('');
  const [editRecord, setEditRecord] = useState(null);
  const [lastDeletedRecord, setLastDeletedRecord] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const auth = getAuth();
  const db = getFirestore();
  const [user, setUser] = useState(auth.currentUser);

  // Monitor auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        Alert.alert('Error', 'User not authenticated. Please log in.');
        navigation.navigate('Login');
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigation]);

  // Fetch cows from Firestore with real-time updates
  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    const cowsQuery = query(collection(db, 'cows'), where('userId', '==', user.uid));
    const unsubscribeCows = onSnapshot(cowsQuery, (querySnapshot) => {
      try {
        const cowsData = querySnapshot.docs.map(doc => ({ ...doc.data(), firestoreDocId: doc.id }));
        setCows(cowsData);
        if (cowsData.length > 0 && !selectedCowId) {
          setSelectedCowId(cowsData[0].cowId.toString());
        }
      } catch (error) {
        console.error('Error fetching cows:', error);
        Alert.alert('Error', 'Failed to load cows: ' + error.message);
      }
    }, (error) => {
      console.error('Cows snapshot error:', error);
      Alert.alert('Error', 'Failed to listen for cow updates: ' + error.message);
    });

    return () => unsubscribeCows();
  }, [user]);

  // Update milk stock in Firestore
  const updateMilkStock = useCallback(async (litersChange) => {
    if (!user) return;
    const milkStockRef = doc(db, 'users', user.uid, 'milkStock', 'total');
    try {
      const milkStockDoc = await getDoc(milkStockRef);
      const currentTotalMilk = milkStockDoc.exists() ? milkStockDoc.data().totalMilk || 0 : 0;
      const newTotalMilk = Math.max(0, currentTotalMilk + litersChange); // Prevent negative values
      await setDoc(milkStockRef, { totalMilk: newTotalMilk }, { merge: true });
    } catch (error) {
      console.error('Error updating milk stock:', error);
      Alert.alert('Error', 'Failed to update milk stock: ' + error.message);
    }
  }, [user, db]);

  // Debounced function to update cow stats
  const updateCowStats = useCallback(async (recordsData) => {
    const cowStats = {};
    recordsData.forEach(record => {
      if (!cowStats[record.cowId]) {
        cowStats[record.cowId] = { totalMilk: 0, count: 0, lastRecordDate: null };
      }
      cowStats[record.cowId].totalMilk += parseFloat(record.liters);
      cowStats[record.cowId].count += 1;
      const recordDate = new Date(record.date);
      if (!cowStats[record.cowId].lastRecordDate || recordDate > new Date(cowStats[record.cowId].lastRecordDate)) {
        cowStats[record.cowId].lastRecordDate = record.date;
      }
    });

    const cowIdToFirestoreDocId = {};
    cows.forEach(cow => {
      cowIdToFirestoreDocId[cow.cowId] = cow.firestoreDocId;
    });

    const batch = writeBatch(db);
    for (const cowId in cowStats) {
      const { totalMilk, count, lastRecordDate } = cowStats[cowId];
      const milkProduction = count > 0 ? (totalMilk / count).toFixed(2) : 0;
      const cowFirestoreDocId = cowIdToFirestoreDocId[cowId];
      if (cowFirestoreDocId) {
        const cowRef = doc(db, 'cows', cowFirestoreDocId);
        batch.update(cowRef, {
          totalMilk,
          count,
          lastRecordDate,
          milkProduction: parseFloat(milkProduction),
        });
      }
    }

    cows.forEach(cow => {
      if (!cowStats[cow.cowId] && cow.count > 0) {
        const cowRef = doc(db, 'cows', cow.firestoreDocId);
        batch.update(cowRef, {
          totalMilk: 0,
          count: 0,
          lastRecordDate: null,
          milkProduction: 0,
        });
      }
    });

    try {
      await batch.commit();
    } catch (error) {
      console.error('Error updating cow stats:', error);
      Alert.alert('Error', 'Failed to update cow stats: ' + error.message);
    }
  }, [cows, db]);

  // Fetch milk records with real-time updates
  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    const recordsQuery = query(collection(db, 'milkRecords'), where('userId', '==', user.uid));
    let debounceTimeout;
    const unsubscribeRecords = onSnapshot(recordsQuery, (querySnapshot) => {
      try {
        const recordsData = querySnapshot.docs.map(doc => ({ ...doc.data(), firestoreDocId: doc.id }));
        setRecords(recordsData);
        setIsLoading(false);

        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
          updateCowStats(recordsData);
        }, 500);
      } catch (error) {
        console.error('Error processing milk records:', error);
        Alert.alert('Error', 'Failed to load milk records: ' + error.message);
        setIsLoading(false);
      }
    }, (error) => {
      console.error('Records snapshot error:', error);
      Alert.alert('Error', 'Failed to listen for milk record updates: ' + error.message);
      setIsLoading(false);
    });

    return () => {
      unsubscribeRecords();
      clearTimeout(debounceTimeout);
    };
  }, [user, updateCowStats]);

  // Add or edit milk record with optimistic update
  const saveRecord = useCallback(async () => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated.');
      return;
    }
    if (!selectedCowId) {
      Alert.alert('Error', 'Please select a cow.');
      return;
    }
    if (!liters || isNaN(liters) || parseFloat(liters) <= 0) {
      Alert.alert('Error', 'Please enter a valid amount of liters.');
      return;
    }

    const recordData = {
      date: new Date().toISOString().split('T')[0],
      cowId: parseInt(selectedCowId),
      cowName: cows.find(cow => cow.cowId.toString() === selectedCowId)?.name || 'Unknown',
      liters: parseFloat(liters),
      userId: user.uid,
    };

    try {
      let newRecordId = editRecord ? editRecord.firestoreDocId : Date.now().toString();
      const optimisticRecord = { ...recordData, firestoreDocId: newRecordId };

      // Calculate liters change for milk stock
      const litersChange = editRecord ? parseFloat(liters) - parseFloat(editRecord.liters) : parseFloat(liters);

      // Optimistic update
      setRecords(prev => {
        if (editRecord) {
          return prev.map(record => (record.firestoreDocId === editRecord.firestoreDocId ? optimisticRecord : record));
        }
        return [optimisticRecord, ...prev];
      });

      if (editRecord) {
        const recordRef = doc(db, 'milkRecords', editRecord.firestoreDocId);
        await updateDoc(recordRef, recordData);
      } else {
        const docRef = await addDoc(collection(db, 'milkRecords'), recordData);
        newRecordId = docRef.id;
      }

      // Update milk stock
      await updateMilkStock(litersChange);

      setLiters('');
      setEditRecord(null);
      Alert.alert('Success', editRecord ? 'Record updated successfully!' : 'Record added successfully!');
    } catch (error) {
      console.error('Error saving record:', error);
      // Revert optimistic update
      setRecords(prev => {
        if (editRecord) {
          return prev.map(record => (record.firestoreDocId === editRecord.firestoreDocId ? editRecord : record));
        }
        return prev.filter(record => record.firestoreDocId !== newRecordId);
      });
      Alert.alert('Error', 'Failed to save record: ' + error.message);
    }
  }, [user, selectedCowId, liters, editRecord, cows, db, updateMilkStock]);

  // Edit milk record
  const editMilkRecord = useCallback((record) => {
    setEditRecord(record);
    setSelectedCowId(record.cowId.toString());
    setLiters(record.liters.toString());
  }, []);

  // Delete milk record with undo option
  const deleteRecord = useCallback((record) => {
    Alert.alert(
      'Delete Record',
      'Are you sure you want to delete this milk record?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Optimistic update
              setRecords(prev => prev.filter(r => r.firestoreDocId !== record.firestoreDocId));
              setLastDeletedRecord(record);

              const recordRef = doc(db, 'milkRecords', record.firestoreDocId);
              await deleteDoc(recordRef);

              // Update milk stock
              await updateMilkStock(-parseFloat(record.liters));

              // Trigger immediate cow stats update
              const updatedRecords = records.filter(r => r.firestoreDocId !== record.firestoreDocId);
              await updateCowStats(updatedRecords);

              Alert.alert(
                'Success',
                'Record deleted successfully!',
                [
                  {
                    text: 'Undo',
                    onPress: async () => {
                      try {
                        await addDoc(collection(db, 'milkRecords'), {
                          ...lastDeletedRecord,
                          userId: user.uid,
                        });
                        // Restore milk stock
                        await updateMilkStock(parseFloat(lastDeletedRecord.liters));
                        setLastDeletedRecord(null);
                        Alert.alert('Success', 'Record restored successfully!');
                      } catch (error) {
                        console.error('Error restoring record:', error);
                        // Revert optimistic delete
                        setRecords(prev => [...prev, lastDeletedRecord]);
                        Alert.alert('Error', 'Failed to restore record: ' + error.message);
                      }
                    },
                  },
                  { text: 'OK' },
                ]
              );
            } catch (error) {
              console.error('Error deleting record:', error);
              // Revert optimistic delete
              setRecords(prev => [...prev, record]);
              Alert.alert('Error', 'Failed to delete record: ' + error.message);
            }
          },
        },
      ]
    );
  }, [user, db, records, updateCowStats, updateMilkStock]);

  const renderRecord = useCallback(({ item }) => (
    <View style={styles.recordCard}>
      <View style={styles.recordContent}>
        <Text style={styles.recordText}>Date: {item.date}</Text>
        <Text style={styles.recordText}>Cow: {item.cowName}</Text>
        <Text style={styles.recordText}>Liters: {item.liters}</Text>
      </View>
      <View style={styles.recordActions}>
        <TouchableOpacity onPress={() => editMilkRecord(item)} style={styles.actionButton}>
          <MaterialCommunityIcons name="pencil-outline" size={20} color="#0288D1" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => deleteRecord(item)} style={styles.actionButton}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color="#D32F2F" />
        </TouchableOpacity>
      </View>
    </View>
  ), [editMilkRecord, deleteRecord]);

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
          {cows.map(cow => (
            <TouchableOpacity
              key={cow.cowId}
              style={styles.pickerButton}
              onPress={() => setSelectedCowId(cow.cowId.toString())}
            >
              <Text style={selectedCowId === cow.cowId.toString() ? styles.selectedText : styles.pickerText}>
                {cow.name} (ID: {cow.cowId})
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Liters Produced:</Text>
        <TextInput
          style={styles.input}
          value={liters}
          onChangeText={setLiters}
          keyboardType="numeric"
          placeholder="Enter liters"
        />
        <TouchableOpacity
          style={[styles.addButton, !selectedCowId ? styles.disabledButton : {}]}
          onPress={saveRecord}
          disabled={!selectedCowId}
        >
          <Text style={styles.addButtonText}>{editRecord ? 'Update Record' : 'Add Record'}</Text>
        </TouchableOpacity>
      </View>
      {isLoading ? (
        <Text style={styles.loadingText}>Loading records...</Text>
      ) : (
        <FlatList
          data={records}
          renderItem={renderRecord}
          keyExtractor={(item) => item.firestoreDocId}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.emptyText}>No records added yet.</Text>}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
        />
      )}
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
    flexWrap: 'wrap',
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
  disabledButton: {
    backgroundColor: '#B0BEC5',
    opacity: 0.6,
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  recordContent: {
    flex: 1,
  },
  recordText: {
    fontSize: 14,
    color: '#333',
  },
  recordActions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    padding: 5,
  },
  emptyText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginTop: 20,
  },
  loadingText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginTop: 20,
  },
});