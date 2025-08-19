import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot, addDoc, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import ModalForm from '../components/ModalForm';
import { useTranslation } from 'react-i18next';

// Form fields for health and feeding records
const healthFields = (t, cows) => [
  { 
    name: 'cowId', 
    placeholder: t('healthFeeding:cowIdPlaceholder'), 
    type: 'select', 
    options: cows.map(cow => `${cow.cowId} (${cow.cowName})`), 
    required: true 
  },
  { 
    name: 'status', 
    placeholder: t('healthFeeding:healthStatusPlaceholder'), 
    type: 'text', 
    required: true 
  },
  { 
    name: 'notes', 
    placeholder: t('healthFeeding:notesPlaceholder'), 
    type: 'text' 
  },
];

const feedingFields = (t, cows) => [
  { 
    name: 'cowId', 
    placeholder: t('healthFeeding:cowIdPlaceholder'), 
    type: 'select', 
    options: cows.map(cow => `${cow.cowId} (${cow.cowName})`), 
    required: true 
  },
  { 
    name: 'feedType', 
    placeholder: t('healthFeeding:feedTypePlaceholder'), 
    type: 'text', 
    required: true 
  },
  { 
    name: 'quantity', 
    placeholder: t('healthFeeding:quantityPlaceholder'), 
    type: 'text', 
    required: true 
  },
];

export default function HealthFeedingScreen({ navigation }) {
  const { t } = useTranslation(['healthFeeding', 'common', 'authUtils']);
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('health'); // 'health' or 'feeding'
  const [healthRecords, setHealthRecords] = useState([]);
  const [feedingRecords, setFeedingRecords] = useState([]);
  const [cows, setCows] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [editType, setEditType] = useState(null); // 'health' or 'feeding'
  const [lastDeletedRecord, setLastDeletedRecord] = useState(null);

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

  // Fetch cows for dropdown
  useEffect(() => {
    if (!user) return;

    const cowsQuery = query(collection(db, 'cows'), where('userId', '==', user.uid));
    const unsubscribeCows = onSnapshot(cowsQuery, (snapshot) => {
      const cowData = snapshot.docs.map(doc => ({
        id: doc.id,
        cowId: doc.data().cowId.toString(), // Ensure cowId is a string
        cowName: doc.data().name || t('healthFeeding:defaultCowName', { cowId: doc.data().cowId }),
      }));
      setCows(cowData);
      console.log('Fetched cows:', cowData); // Debug log
      if (cowData.length === 0) {
        Alert.alert(t('common:error'), t('healthFeeding:noCowsWarning'));
      }
    }, (error) => {
      console.error('Error fetching cows:', error);
      Alert.alert(t('common:error'), t('healthFeeding:errorFetchCows', { message: error.message }));
    });

    return () => unsubscribeCows();
  }, [user, t]);

  // Fetch health records
  useEffect(() => {
    if (!user) return;

    const healthQuery = query(collection(db, 'healthRecords'), where('userId', '==', user.uid));
    const unsubscribeHealth = onSnapshot(healthQuery, (snapshot) => {
      const healthData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      setHealthRecords(healthData);
      console.log('Fetched health records:', healthData); // Debug log
    }, (error) => {
      console.error('Error fetching health records:', error);
      Alert.alert(t('common:error'), t('healthFeeding:errorFetchHealthRecords', { message: error.message }));
    });

    return () => unsubscribeHealth;
  }, [user, t]);

  // Fetch feeding records
  useEffect(() => {
    if (!user) return;

    const feedingQuery = query(collection(db, 'feedingRecords'), where('userId', '==', user.uid));
    const unsubscribeFeeding = onSnapshot(feedingQuery, (snapshot) => {
      const feedingData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      setFeedingRecords(feedingData);
      console.log('Fetched feeding records:', feedingData); // Debug log
    }, (error) => {
      console.error('Error fetching feeding records:', error);
      Alert.alert(t('common:error'), t('healthFeeding:errorFetchFeedingRecords', { message: error.message }));
    });

    return () => unsubscribeFeeding;
  }, [user, t]);

  // Handle adding or updating records
  const handleSaveRecord = useCallback(async (data) => {
    if (!user) {
      Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
      return;
    }

    // Validate required fields
    const requiredFields = editType === 'health' 
      ? ['cowId', 'status'] 
      : ['cowId', 'feedType', 'quantity'];
    for (const field of requiredFields) {
      if (!data[field] || (typeof data[field] === 'string' && data[field].trim() === '')) {
        Alert.alert(t('common:error'), t('healthFeeding:errorMissingField', { field: field === 'cowId' ? t('healthFeeding:cowLabel') : field }));
        return;
      }
    }

    // Extract cowId from the dropdown value (e.g., "11 (jvnowlen)" -> "11")
    const selectedCowId = data.cowId.split(' ')[0];
    const selectedCow = cows.find(cow => cow.cowId === selectedCowId);
    if (!selectedCow) {
      Alert.alert(t('common:error'), t('healthFeeding:errorInvalidCow'));
      return;
    }

    // Create record without including data.cowId to avoid incorrect format
    const { cowId, ...otherData } = data; // Exclude cowId from data spread
    const record = {
      cowId: selectedCow.cowId, // Use the clean cowId (e.g., "11")
      cowName: selectedCow.cowName,
      date: Timestamp.fromDate(new Date()),
      userId: user.uid,
      ...otherData,
    };

    try {
      const collectionName = editType === 'health' ? 'healthRecords' : 'feedingRecords';
      const optimisticRecord = { ...record, id: editRecord ? editRecord.id : Date.now().toString() };

      if (editType === 'health') {
        setHealthRecords(prev => {
          if (editRecord) {
            return prev.map(r => (r.id === editRecord.id ? optimisticRecord : r));
          }
          return [optimisticRecord, ...prev];
        });
      } else {
        setFeedingRecords(prev => {
          if (editRecord) {
            return prev.map(r => (r.id === editRecord.id ? optimisticRecord : r));
          }
          return [optimisticRecord, ...prev];
        });
      }

      if (editRecord) {
        const recordRef = doc(db, collectionName, editRecord.id);
        await updateDoc(recordRef, record);
      } else {
        await addDoc(collection(db, collectionName), record);
      }

      setModalVisible(false);
      setEditRecord(null);
      setEditType(null);
      Alert.alert(t('common:success'), editRecord ? t('healthFeeding:successUpdateRecord') : t('healthFeeding:successAddRecord'));
    } catch (error) {
      console.error('Error saving record:', error);
      if (editType === 'health') {
        setHealthRecords(prev => {
          if (editRecord) {
            return prev.map(r => (r.id === editRecord.id ? editRecord : r));
          }
          return prev.filter(r => r.id !== optimisticRecord.id);
        });
      } else {
        setFeedingRecords(prev => {
          if (editRecord) {
            return prev.map(r => (r.id === editRecord.id ? editRecord : r));
          }
          return prev.filter(r => r.id !== optimisticRecord.id);
        });
      }
      Alert.alert(t('common:error'), t('healthFeeding:errorSaveRecord', { message: error.message }));
    }
  }, [user, cows, editRecord, editType, t]);

  // Handle editing a record
  const handleEditRecord = useCallback((record, type) => {
    // Format cowId for dropdown compatibility, handling legacy records and numbers
    const formattedCowId = record.cowId
      ? typeof record.cowId === 'string' && record.cowId.includes(' ')
        ? record.cowId
        : `${record.cowId} (${record.cowName})`
      : `${record.cowName}`; // Fallback if cowId is undefined
    const formattedRecord = {
      ...record,
      cowId: formattedCowId,
    };
    setEditRecord(formattedRecord);
    setEditType(type);
    setModalVisible(true);
  }, []);

  // Handle deleting a record with undo option
  const handleDeleteRecord = useCallback((record, type) => {
    // Use clean cowId for alert
    const displayCowId = record.cowId
      ? typeof record.cowId === 'string' && record.cowId.includes(' ')
        ? record.cowId.split(' ')[0]
        : record.cowId.toString()
      : record.cowName;
    Alert.alert(
      t('healthFeeding:deleteRecord'),
      t('healthFeeding:confirmDeleteRecord', { type: type === 'health' ? t('healthFeeding:healthLabel') : t('healthFeeding:feedingLabel'), cowId: displayCowId }),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              const collectionName = type === 'health' ? 'healthRecords' : 'feedingRecords';
              if (type === 'health') {
                setHealthRecords(prev => prev.filter(r => r.id !== record.id));
              } else {
                setFeedingRecords(prev => prev.filter(r => r.id !== record.id));
              }
              setLastDeletedRecord({ record, type });

              const recordRef = doc(db, collectionName, record.id);
              await deleteDoc(recordRef);

              Alert.alert(
                t('common:success'),
                t('healthFeeding:successDeleteRecord'),
                [
                  {
                    text: t('notification:undo'),
                    onPress: async () => {
                      try {
                        await addDoc(collection(db, collectionName), {
                          ...lastDeletedRecord.record,
                          userId: user.uid,
                        });
                        setLastDeletedRecord(null);
                        Alert.alert(t('common:success'), t('healthFeeding:successRestoreRecord'));
                      } catch (error) {
                        console.error('Error restoring record:', error);
                        if (lastDeletedRecord.type === 'health') {
                          setHealthRecords(prev => [...prev, lastDeletedRecord.record]);
                        } else {
                          setFeedingRecords(prev => [...prev, lastDeletedRecord.record]);
                        }
                        Alert.alert(t('common:error'), t('healthFeeding:errorRestoreRecord', { message: error.message }));
                      }
                    },
                  },
                  { text: t('common:ok') },
                ]
              );
            } catch (error) {
              console.error('Error deleting record:', error);
              if (type === 'health') {
                setHealthRecords(prev => [...prev, record]);
              } else {
                setFeedingRecords(prev => [...prev, record]);
              }
              Alert.alert(t('common:error'), t('healthFeeding:errorDeleteRecord', { message: error.message }));
            }
          },
        },
      ]
    );
  }, [user, t]);

  // Render health or feeding record
  const renderRecord = useCallback(({ item, type }) => {
    // Extract clean cowId for display
    const displayCowId = item.cowId
      ? typeof item.cowId === 'string' && item.cowId.includes(' ')
        ? item.cowId.split(' ')[0]
        : item.cowId.toString()
      : item.cowName; // Fallback if cowId is undefined
    return (
      <View style={styles.card}>
        <MaterialCommunityIcons
          name={type === 'health' ? 'heart-pulse' : 'food'}
          size={30}
          color="#8B4513"
        />
        <Text style={styles.cardTitle}>
          {t('healthFeeding:cowLabel')}: {displayCowId} ({item.cowName})
        </Text>
        <Text style={styles.cardText}>
          {t('healthFeeding:dateLabel')}: {new Date(item.date.toDate()).toLocaleDateString()}
        </Text>
        {type === 'health' ? (
          <>
            <Text style={styles.cardText}>
              {t('healthFeeding:statusLabel')}: {item.status || t('healthFeeding:noData')}
            </Text>
            <Text style={styles.cardText}>
              {t('healthFeeding:notesLabel')}: {item.notes || t('healthFeeding:noNotes')}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.cardText}>
              {t('healthFeeding:feedTypeLabel')}: {item.feedType || t('healthFeeding:noData')}
            </Text>
            <Text style={styles.cardText}>
              {t('healthFeeding:quantityLabel')}: {item.quantity || t('healthFeeding:noData')}
            </Text>
          </>
        )}
        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => handleEditRecord(item, type)}
            style={styles.actionButton}
          >
            <MaterialCommunityIcons name="pencil-outline" size={20} color="#0288D1" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDeleteRecord(item, type)}
            style={styles.actionButton}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={20} color="#D32F2F" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [handleEditRecord, handleDeleteRecord, t]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('healthFeeding:title')}</Text>
      </View>
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'health' ? styles.activeTab : null]}
          onPress={() => setActiveTab('health')}
        >
          <Text style={[styles.tabText, activeTab === 'health' ? styles.activeTabText : null]}>
            {t('healthFeeding:healthTab')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'feeding' ? styles.activeTab : null]}
          onPress={() => setActiveTab('feeding')}
        >
          <Text style={[styles.tabText, activeTab === 'feeding' ? styles.activeTabText : null]}>
            {t('healthFeeding:feedingTab')}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {activeTab === 'health' ? (
          <>
            <Text style={styles.sectionTitle}>{t('healthFeeding:healthTab')}</Text>
            <View style={styles.cardGrid}>
              {healthRecords.length > 0 ? (
                healthRecords.map(record => (
                  <View key={record.id}>
                    {renderRecord({ item: record, type: 'health' })}
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>{t('healthFeeding:noHealthRecords')}</Text>
              )}
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{t('healthFeeding:feedingTab')}</Text>
            <View style={styles.cardGrid}>
              {feedingRecords.length > 0 ? (
                feedingRecords.map(record => (
                  <View key={record.id}>
                    {renderRecord({ item: record, type: 'feeding' })}
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>{t('healthFeeding:noFeedingRecords')}</Text>
              )}
            </View>
          </>
        )}
        <TouchableOpacity
          style={[styles.addButton, { opacity: cows.length === 0 ? 0.5 : 1 }]}
          onPress={() => {
            if (cows.length === 0) {
              Alert.alert(t('common:error'), t('healthFeeding:noCowsError'));
              return;
            }
            setEditRecord(null);
            setEditType(activeTab);
            setModalVisible(true);
          }}
          disabled={cows.length === 0}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>
            {t('healthFeeding:addRecordButton', { type: activeTab === 'health' ? t('healthFeeding:healthLabel') : t('healthFeeding:feedingLabel') })}
          </Text>
        </TouchableOpacity>
      </ScrollView>
      <ModalForm
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditRecord(null);
          setEditType(null);
        }}
        onSave={handleSaveRecord}
        record={editRecord}
        fields={editType === 'health' ? healthFields(t, cows) : feedingFields(t, cows)}
        title={editRecord 
          ? t('healthFeeding:editRecordTitle', { type: editType === 'health' ? t('healthFeeding:healthLabel') : t('healthFeeding:feedingLabel') })
          : t('healthFeeding:addRecordTitle', { type: editType === 'health' ? t('healthFeeding:healthLabel') : t('healthFeeding:feedingLabel') })}
      />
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
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF8DC',
    borderBottomWidth: 1,
    borderBottomColor: '#D2B48C',
    paddingVertical: 10,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#4A2F0C',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B3A0A',
  },
  activeTabText: {
    color: '#4A2F0C',
    fontWeight: '700',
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
    marginBottom: 20,
    gap: 15,
  },
  card: {
    width: '100%',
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
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
    gap: 10,
  },
  actionButton: {
    padding: 5,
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
  emptyText: {
    fontSize: 16,
    color: '#6B3A0A',
    textAlign: 'center',
    marginVertical: 20,
  },
});