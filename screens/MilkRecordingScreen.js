import { StyleSheet, View, Text, TouchableOpacity, FlatList, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, query, where, onSnapshot, writeBatch, setDoc, getDoc } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';

export default function MilkRecordingScreen({ navigation }) {
  const { t } = useTranslation(['milkRecording', 'common', 'authUtils']);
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
        Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
        navigation.navigate('Login');
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigation, t]);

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
        Alert.alert(t('common:error'), t('milkRecording:errorLoadCows', { message: error.message }));
      }
    }, (error) => {
      console.error('Cows snapshot error:', error);
      Alert.alert(t('common:error'), t('milkRecording:errorListenCows', { message: error.message }));
    });

    return () => unsubscribeCows();
  }, [user, t]);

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
      Alert.alert(t('common:error'), t('milkRecording:errorUpdateMilkStock', { message: error.message }));
    }
  }, [user, db, t]);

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
      Alert.alert(t('common:error'), t('milkRecording:errorUpdateCowStats', { message: error.message }));
    }
  }, [cows, db, t]);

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
        Alert.alert(t('common:error'), t('milkRecording:errorLoadRecords', { message: error.message }));
        setIsLoading(false);
      }
    }, (error) => {
      console.error('Records snapshot error:', error);
      Alert.alert(t('common:error'), t('milkRecording:errorListenRecords', { message: error.message }));
      setIsLoading(false);
    });

    return () => {
      unsubscribeRecords();
      clearTimeout(debounceTimeout);
    };
  }, [user, updateCowStats, t]);

  // Add or edit milk record with optimistic update
  const saveRecord = useCallback(async () => {
    if (!user) {
      Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
      return;
    }
    if (!selectedCowId) {
      Alert.alert(t('common:error'), t('milkRecording:errorNoCowSelected'));
      return;
    }
    if (!liters || isNaN(liters) || parseFloat(liters) <= 0) {
      Alert.alert(t('common:error'), t('milkRecording:errorInvalidLiters'));
      return;
    }

    const recordData = {
      date: new Date().toISOString().split('T')[0],
      cowId: parseInt(selectedCowId),
      cowName: cows.find(cow => cow.cowId.toString() === selectedCowId)?.name || t('milkRecording:unknownCow'),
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
      Alert.alert(t('common:success'), editRecord ? t('milkRecording:successUpdateRecord') : t('milkRecording:successAddRecord'));
    } catch (error) {
      console.error('Error saving record:', error);
      // Revert optimistic update
      setRecords(prev => {
        if (editRecord) {
          return prev.map(record => (record.firestoreDocId === editRecord.firestoreDocId ? editRecord : record));
        }
        return prev.filter(record => record.firestoreDocId !== newRecordId);
      });
      Alert.alert(t('common:error'), t('milkRecording:errorSaveRecord', { message: error.message }));
    }
  }, [user, selectedCowId, liters, editRecord, cows, db, updateMilkStock, t]);

  // Edit milk record
  const editMilkRecord = useCallback((record) => {
    setEditRecord(record);
    setSelectedCowId(record.cowId.toString());
    setLiters(record.liters.toString());
  }, []);

  // Delete milk record with undo option
  const deleteRecord = useCallback((record) => {
    Alert.alert(
      t('milkRecording:deleteRecord'),
      t('milkRecording:confirmDeleteRecord'),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:delete'),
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
                t('common:success'),
                t('milkRecording:successDeleteRecord'),
                [
                  {
                    text: t('notification:undo'),
                    onPress: async () => {
                      try {
                        await addDoc(collection(db, 'milkRecords'), {
                          ...lastDeletedRecord,
                          userId: user.uid,
                        });
                        // Restore milk stock
                        await updateMilkStock(parseFloat(lastDeletedRecord.liters));
                        setLastDeletedRecord(null);
                        Alert.alert(t('common:success'), t('milkRecording:successRestoreRecord'));
                      } catch (error) {
                        console.error('Error restoring record:', error);
                        // Revert optimistic delete
                        setRecords(prev => [...prev, lastDeletedRecord]);
                        Alert.alert(t('common:error'), t('milkRecording:errorRestoreRecord', { message: error.message }));
                      }
                    },
                  },
                  { text: t('common:ok') },
                ]
              );
            } catch (error) {
              console.error('Error deleting record:', error);
              // Revert optimistic delete
              setRecords(prev => [...prev, record]);
              Alert.alert(t('common:error'), t('milkRecording:errorDeleteRecord', { message: error.message }));
            }
          },
        },
      ]
    );
  }, [user, db, records, updateCowStats, updateMilkStock, t]);

  const renderRecord = useCallback(({ item }) => (
    <View style={styles.recordCard}>
      <View style={styles.recordContent}>
        <Text style={styles.recordText}>{t('milkRecording:dateLabel')}: {item.date}</Text>
        <Text style={styles.recordText}>{t('milkRecording:cowLabel')}: {item.cowName}</Text>
        <Text style={styles.recordText}>{t('milkRecording:litersLabel')}: {item.liters} {t('cowManagement:litersPerDay')}</Text>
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
  ), [editMilkRecord, deleteRecord, t]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>{t('milkRecording:title')}</Text>
      </View>
      <View style={styles.inputContainer}>
        <Text style={styles.label}>{t('milkRecording:selectCowLabel')}</Text>
        <View style={styles.picker}>
          {cows.map(cow => (
            <TouchableOpacity
              key={cow.cowId}
              style={styles.pickerButton}
              onPress={() => setSelectedCowId(cow.cowId.toString())}
            >
              <Text style={selectedCowId === cow.cowId.toString() ? styles.selectedText : styles.pickerText}>
                {cow.name} ({t('cowManagement:cowIdLabel')}: {cow.cowId})
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>{t('milkRecording:litersProducedLabel')}</Text>
        <TextInput
          style={styles.input}
          value={liters}
          onChangeText={setLiters}
          keyboardType="numeric"
          placeholder={t('milkRecording:litersPlaceholder')}
        />
        <TouchableOpacity
          style={[styles.addButton, !selectedCowId ? styles.disabledButton : {}]}
          onPress={saveRecord}
          disabled={!selectedCowId}
        >
          <Text style={styles.addButtonText}>
            {editRecord ? t('milkRecording:updateRecord') : t('milkRecording:addRecord')}
          </Text>
        </TouchableOpacity>
      </View>
      {isLoading ? (
        <Text style={styles.loadingText}>{t('common:loading')}</Text>
      ) : (
        <FlatList
          data={records}
          renderItem={renderRecord}
          keyExtractor={(item) => item.firestoreDocId}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.emptyText}>{t('milkRecording:noRecordsFound')}</Text>}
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
    textAlign: 'auto', // Support RTL for Tamil
  },
  inputContainer: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    color: '#333',
    marginBottom: 5,
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
  },
  selectedText: {
    color: '#0288D1',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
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