import { StyleSheet, View, Text, TouchableOpacity, FlatList, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, query, where, onSnapshot } from 'firebase/firestore';
import BottomBar from '../components/BottomBar';
import SearchBar from '../components/SearchBar';
import ModalForm from '../components/ModalForm';
import FilterComponent from '../components/FilterComponent';
import { LinearGradient } from 'expo-linear-gradient';

// Field configuration for cow records
const cowFields = [
  { name: 'cowId', placeholder: 'Cow ID (e.g., 001)', keyboardType: 'numeric' },
  { name: 'name', placeholder: 'Name', keyboardType: 'default' },
  { name: 'breed', placeholder: 'Breed', keyboardType: 'default' },
  { name: 'age', placeholder: 'Age (years)', keyboardType: 'numeric' },
  { name: 'health', placeholder: 'Select Health Status', keyboardType: 'default', options: ['Healthy', 'Affected', 'Sick', 'Under Observation'] },
];

export default function CowManagementScreen({ navigation }) {
  const [cows, setCows] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editCow, setEditCow] = useState(null);
  const [filters, setFilters] = useState({
    breed: '',
    age: '',
    milkProduction: { min: 0, max: 100 },
  });
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [breedOptions, setBreedOptions] = useState([]);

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
    const unsubscribe = onSnapshot(cowsQuery, (querySnapshot) => {
      try {
        const cowsData = querySnapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id }));
        setCows(cowsData);
        // Update breed options dynamically
        const uniqueBreeds = [...new Set(cowsData.map(cow => cow.breed))].filter(Boolean);
        setBreedOptions(uniqueBreeds);
        setIsLoading(false);
      } catch (error) {
        console.error('Error processing snapshot:', error);
        Alert.alert('Error', 'Failed to load cows: ' + error.message);
        setIsLoading(false);
      }
    }, (error) => {
      console.error('Snapshot error:', error);
      if (error.code === 'permission-denied') {
        Alert.alert(
          'Permission Error',
          'You do not have permission to access the cows collection. Please check Firestore security rules.'
        );
      } else {
        Alert.alert('Error', 'Failed to listen for cow updates: ' + error.message);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Memoize handleFilterChange
  const handleFilterChange = useCallback((key) => (value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Filter cows based on search query and filters
  const filteredCows = cows.filter((cow) => {
    const matchesSearch =
      cow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(cow.cowId).toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesBreed = filters.breed ? cow.breed === filters.breed : true;
    const matchesAge = filters.age ? parseInt(cow.age) === parseInt(filters.age) : true;
    const milkValue = parseFloat(cow.milkProduction) || 0;
    const matchesMilk =
      milkValue >= filters.milkProduction.min && milkValue <= filters.milkProduction.max;

    return matchesSearch && matchesBreed && matchesAge && matchesMilk;
  });

  // Save cow (add or edit)
  const saveCow = async (newRecord) => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated.');
      return;
    }

    // Validate numeric fields
    const cowIdNum = parseInt(newRecord.cowId);
    const ageNum = parseInt(newRecord.age);

    if (isNaN(cowIdNum) || cowIdNum < 0) {
      Alert.alert('Error', 'Cow ID must be a valid positive number.');
      return;
    }
    if (isNaN(ageNum) || ageNum < 0) {
      Alert.alert('Error', 'Age must be a valid positive number.');
      return;
    }

    // Check for duplicate cowId
    const isDuplicateId = cows.some(
      (cow) => parseInt(cow.cowId) === cowIdNum && (!editCow || cow.docId !== editCow.docId)
    );
    if (isDuplicateId) {
      Alert.alert('Error', 'Cow ID must be unique.');
      return;
    }

    // Prepare record with numeric values
    const validatedRecord = {
      ...newRecord,
      cowId: cowIdNum,
      age: ageNum,
      userId: user.uid,
    };

    try {
      if (editCow) {
        // Edit existing cow
        const cowRef = doc(db, 'cows', editCow.docId);
        await updateDoc(cowRef, validatedRecord);
        Alert.alert('Success', 'Cow updated successfully!');
      } else {
        // Add new cow
        await addDoc(collection(db, 'cows'), validatedRecord);
        Alert.alert('Success', 'Cow added successfully!');
      }
      setModalVisible(false);
      setEditCow(null);
    } catch (error) {
      console.error('Error saving cow:', error);
      if (error.code === 'permission-denied') {
        Alert.alert(
          'Permission Error',
          'You do not have permission to save cows. Please check Firestore security rules.'
        );
      } else {
        Alert.alert('Error', 'Failed to save cow: ' + error.message);
      }
    }
  };

  // Open modal for adding a new cow
  const addCow = () => {
    setEditCow(null);
    setModalVisible(true);
  };

  // Open modal for editing an existing cow
  const handleEditCow = (cow) => {
    setEditCow(cow);
    setModalVisible(true);
  };

  // Delete cow with confirmation
  const deleteCow = (docId) => {
    Alert.alert(
      'Delete Cow',
      'Are you sure you want to delete this cow?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'cows', docId));
              Alert.alert('Success', 'Cow deleted successfully!');
            } catch (error) {
              console.error('Error deleting cow:', error);
              if (error.code === 'permission-denied') {
                Alert.alert(
                  'Permission Error',
                  'You do not have permission to delete cows. Please check Firestore security rules.'
                );
              } else {
                Alert.alert('Error', 'Failed to delete cow: ' + error.message);
              }
            }
          },
        },
      ]
    );
  };

  const renderCow = ({ item }) => (
    <LinearGradient
      colors={['#FFFFFF', '#E8F5E9']}
      style={styles.cowCard}
    >
      <View style={styles.cowHeader}>
        <View style={styles.cowNameContainer}>
          <MaterialCommunityIcons name="cow" size={24} color="#0288D1" style={styles.cowIcon} />
          <Text style={styles.cowName}>{item.name}</Text>
        </View>
        <View style={[
          styles.healthIndicator,
          { backgroundColor: item.health === 'Healthy' ? '#4CAF50' : '#D32F2F' }
        ]}>
          <Text style={styles.healthText}>{item.health}</Text>
        </View>
      </View>
      <View style={styles.cowDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="barcode" size={18} color="#0288D1" />
          <Text style={styles.cowDetail}>ID: {item.cowId}</Text>
        </View>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="dna" size={18} color="#0288D1" />
          <Text style={styles.cowDetail}>Breed: {item.breed}</Text>
        </View>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="calendar" size={18} color="#0288D1" />
          <Text style={styles.cowDetail}>Age: {item.age} years</Text>
        </View>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="water" size={18} color="#4CAF50" />
          <Text style={[styles.cowDetail, { color: '#4CAF50', fontWeight: '600' }]}>
            Milk: {item.milkProduction} L/day
          </Text>
        </View>
      </View>
      <View style={styles.cowActions}>
        <TouchableOpacity
          onPress={() => handleEditCow(item)}
          style={[styles.actionButton, { backgroundColor: 'transparent' }]}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="pencil-outline" size={20} color="#0288D1" />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => deleteCow(item.docId)}
          style={[styles.actionButton, { backgroundColor: 'transparent' }]}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={20} color="#D32F2F" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Manage Cows</Text>
        <TouchableOpacity onPress={addCow}>
          <MaterialCommunityIcons name="plus-circle-outline" size={30} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      {/* Search Bar */}
      <SearchBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        placeholder="Search cows by name or ID..."
        iconColor="#0288D1"
      />
      {/* Filter Section */}
      <View style={styles.filterSection}>
        <View style={styles.filterControls}>
          <TouchableOpacity
            style={styles.toggleFilterButton}
            onPress={() => setShowFilters(!showFilters)}
          >
            <MaterialCommunityIcons
              name={showFilters ? 'filter-remove' : 'filter'}
              size={20}
              color="#0288D1"
            />
            <Text style={styles.toggleFilterText}>
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </Text>
          </TouchableOpacity>
        </View>
        {showFilters && (
          <View style={styles.filterContainer}>
            <FilterComponent
              type="text"
              label="Breed"
              options={breedOptions}
              onFilterChange={handleFilterChange('breed')}
              placeholder="Select Breed"
            />
            <FilterComponent
              type="number"
              label="Age"
              onFilterChange={handleFilterChange('age')}
              placeholder="Enter Age"
            />
            <FilterComponent
              type="range"
              label="Milk Production"
              onFilterChange={handleFilterChange('milkProduction')}
            />
          </View>
        )}
      </View>
      {/* Cow List Container */}
      <View style={styles.cowListContainer}>
        {isLoading ? (
          <Text style={styles.loadingText}>Loading cows...</Text>
        ) : (
          <FlatList
            data={filteredCows}
            renderItem={renderCow}
            keyExtractor={(item) => item.docId}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<Text style={styles.emptyText}>No cows found. Add a cow to get started!</Text>}
          />
        )}
      </View>
      {/* Modal Form for Add/Edit Cow */}
      <ModalForm
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditCow(null);
        }}
        onSave={saveCow}
        record={editCow}
        fields={cowFields}
        title={editCow ? 'Update Cow' : 'Add Cow'}
        existingRecords={cows}
      />
      {/* Bottom Navigation Bar */}
      <BottomBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#0288D1',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  filterSection: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#F5F5F5',
    zIndex: 1500,
  },
  filterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  toggleFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  toggleFilterText: {
    fontSize: 14,
    color: '#0288D1',
    marginLeft: 5,
  },
  filterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 1600,
  },
  cowListContainer: {
    flex: 1,
    marginTop: 20,
    marginBottom: 60,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 15,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  cowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cowNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cowIcon: {
    marginRight: 8,
  },
  cowName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0288D1',
  },
  healthIndicator: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  healthText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cowDetails: {
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cowDetail: {
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
  },
  cowActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ccc',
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