import { StyleSheet, View, Text, TouchableOpacity, Dimensions, Alert, FlatList, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart } from 'react-native-gifted-charts';
import { useState, useEffect, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot, addDoc, doc, setDoc, getDoc, getDocs, deleteDoc, writeBatch, updateDoc } from 'firebase/firestore';
import ModalForm from '../components/ModalForm';
import { Picker } from '@react-native-picker/picker';
import { Timestamp } from 'firebase/firestore';

// Sale form fields
const saleFields = [
  { name: 'litersSold', placeholder: 'Liters Sold', keyboardType: 'numeric', type: 'number' },
  { name: 'price', placeholder: 'Price per Liter (LKR)', keyboardType: 'numeric', type: 'number' },
];

// Months for dropdown
const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function IncomeAnalysisScreen({ navigation }) {
  const [totalMilk, setTotalMilk] = useState(0);
  const [sales, setSales] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editSale, setEditSale] = useState(null);
  const [lastDeletedSale, setLastDeletedSale] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth()); // Current month (0-11)
  const [incomeData, setIncomeData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [zoomLevel, setZoomLevel] = useState('days'); // Zoom levels: days, weeks, months, years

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

  // Initialize and fetch total milk from milkStock
  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    const milkStockRef = doc(db, 'users', user.uid, 'milkStock', 'total');

    const initializeMilkStock = async () => {
      try {
        const milkStockDoc = await getDoc(milkStockRef);
        if (!milkStockDoc.exists()) {
          const recordsQuery = query(collection(db, 'milkRecords'), where('userId', '==', user.uid));
          const salesQuery = query(collection(db, 'sales'), where('userId', '==', user.uid));

          const [recordsSnapshot, salesSnapshot] = await Promise.all([
            getDocs(recordsQuery),
            getDocs(salesQuery),
          ]);

          const totalMilkProduced = recordsSnapshot.docs.reduce((sum, doc) => sum + (parseFloat(doc.data().liters) || 0), 0);
          const totalMilkSold = salesSnapshot.docs.reduce((sum, doc) => sum + (parseFloat(doc.data().litersSold) || 0), 0);
          const initialMilkStock = Math.max(0, totalMilkProduced - totalMilkSold);

          await setDoc(milkStockRef, { totalMilk: initialMilkStock }, { merge: true });
          setTotalMilk(initialMilkStock);
        } else {
          setTotalMilk(milkStockDoc.data().totalMilk || 0);
        }
      } catch (error) {
        console.error('Error initializing milk stock:', error);
        Alert.alert('Error', 'Failed to initialize milk stock: ' + error.message);
      }
      setIsLoading(false);
    };

    initializeMilkStock();

    const unsubscribeMilkStock = onSnapshot(milkStockRef, (doc) => {
      if (doc.exists()) {
        setTotalMilk(doc.data().totalMilk || 0);
      }
    }, (error) => {
      console.error('Milk stock snapshot error:', error);
      Alert.alert('Error', 'Failed to fetch milk stock: ' + error.message);
    });

    return () => unsubscribeMilkStock();
  }, [user]);

  // Fetch sales data and prepare for line graph
  useEffect(() => {
    if (!user) return;

    const startOfMonth = new Date(2025, selectedMonth, 1);
    const endOfMonth = new Date(2025, selectedMonth + 1, 0);
    const salesQuery = query(
      collection(db, 'sales'),
      where('userId', '==', user.uid),
      where('date', '>=', Timestamp.fromDate(startOfMonth)),
      where('date', '<=', Timestamp.fromDate(endOfMonth))
    );

    const unsubscribeSales = onSnapshot(salesQuery, (querySnapshot) => {
      try {
        const salesData = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setSales(salesData);

        // Aggregate data based on zoom level
        const aggregatedData = aggregateData(salesData, zoomLevel, startOfMonth, endOfMonth);
        setIncomeData(aggregatedData);
      } catch (error) {
        console.error('Error fetching sales:', error);
        Alert.alert('Error', 'Failed to load sales data: ' + error.message);
      }
    }, (error) => {
      console.error('Sales snapshot error:', error);
      Alert.alert('Error', 'Failed to fetch sales data: ' + error.message);
    });

    return () => unsubscribeSales();
  }, [user, selectedMonth, zoomLevel]);

  // Aggregate data based on zoom level
  const aggregateData = (salesData, zoomLevel, startOfMonth, endOfMonth) => {
    const dataPoints = [];
    let labels = [];
    const incomeMap = {};

    if (zoomLevel === 'days') {
      const daysInMonth = endOfMonth.getDate();
      labels = Array.from({ length: daysInMonth }, (_, i) => (i + 1).toString());
      salesData.forEach(sale => {
        const date = new Date(sale.date.toDate());
        const day = date.getDate();
        incomeMap[day] = (incomeMap[day] || 0) + sale.totalIncome;
      });
      labels.forEach(label => {
        dataPoints.push({ value: incomeMap[label] || 0, label });
      });
    } else if (zoomLevel === 'weeks') {
      const weeks = Math.ceil(endOfMonth.getDate() / 7);
      labels = Array.from({ length: weeks }, (_, i) => `Week ${i + 1}`);
      salesData.forEach(sale => {
        const date = new Date(sale.date.toDate());
        const week = Math.floor((date.getDate() - 1) / 7) + 1;
        incomeMap[week] = (incomeMap[week] || 0) + sale.totalIncome;
      });
      labels.forEach((label, index) => {
        dataPoints.push({ value: incomeMap[index + 1] || 0, label });
      });
    } else if (zoomLevel === 'months') {
      labels = [months[selectedMonth]];
      const totalIncome = salesData.reduce((sum, sale) => sum + sale.totalIncome, 0);
      dataPoints.push({ value: totalIncome, label: months[selectedMonth] });
    } else if (zoomLevel === 'years') {
      labels = ['2025'];
      const totalIncome = salesData.reduce((sum, sale) => sum + sale.totalIncome, 0);
      dataPoints.push({ value: totalIncome, label: '2025' });
    }

    return dataPoints;
  };

  // Handle zoom in/out
  const handleZoom = (direction) => {
    const zoomLevels = ['years', 'months', 'weeks', 'days'];
    const currentIndex = zoomLevels.indexOf(zoomLevel);
    let newIndex;
    if (direction === 'in' && currentIndex < zoomLevels.length - 1) {
      newIndex = currentIndex + 1;
    } else if (direction === 'out' && currentIndex > 0) {
      newIndex = currentIndex - 1;
    } else {
      return;
    }
    setZoomLevel(zoomLevels[newIndex]);
  };

  // Recalculate milk stock and delete all sales
  const recalculateMilkStock = useCallback(() => {
    Alert.alert(
      'Recalculate Milk Stock',
      'This will delete all sales history and recalculate total milk based on milk records. Proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            try {
              const salesQuery = query(collection(db, 'sales'), where('userId', '==', user.uid));
              const salesSnapshot = await getDocs(salesQuery);
              const salesBackup = salesSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));

              const batch = writeBatch(db);
              salesSnapshot.docs.forEach(doc => {
                batch.delete(doc.ref);
              });
              await batch.commit();

              const recordsQuery = query(collection(db, 'milkRecords'), where('userId', '==', user.uid));
              const recordsSnapshot = await getDocs(recordsQuery);
              const totalMilkProduced = recordsSnapshot.docs.reduce((sum, doc) => sum + (parseFloat(doc.data().liters) || 0), 0);

              const milkStockRef = doc(db, 'users', user.uid, 'milkStock', 'total');
              await setDoc(milkStockRef, { totalMilk: totalMilkProduced }, { merge: true });
              setTotalMilk(totalMilkProduced);

              Alert.alert(
                'Success',
                'Milk stock recalculated and sales history deleted.',
                [
                  {
                    text: 'Undo',
                    onPress: async () => {
                      try {
                        const batch = writeBatch(db);
                        let totalMilkSold = 0;
                        salesBackup.forEach(sale => {
                          batch.set(doc(db, 'sales', sale.id), sale);
                          totalMilkSold += parseFloat(sale.litersSold);
                        });
                        await batch.commit();

                        const milkStockDoc = await getDoc(milkStockRef);
                        const currentTotalMilk = milkStockDoc.exists() ? milkStockDoc.data().totalMilk || 0 : 0;
                        await setDoc(milkStockRef, { totalMilk: currentTotalMilk - totalMilkSold }, { merge: true });
                        setTotalMilk(currentTotalMilk - totalMilkSold);

                        Alert.alert('Success', 'Sales history restored.');
                      } catch (error) {
                        console.error('Error restoring sales:', error);
                        Alert.alert('Error', 'Failed to restore sales: ' + error.message);
                      }
                    },
                  },
                  { text: 'OK' },
                ]
              );
            } catch (error) {
              console.error('Error recalculating milk stock:', error);
              Alert.alert('Error', 'Failed to recalculate milk stock: ' + error.message);
            }
          },
        },
      ]
    );
  }, [user, db]);

  // Handle sell milk submission
  const handleSellMilk = useCallback(async (saleData) => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated.');
      return;
    }

    const litersSold = parseFloat(saleData.litersSold);
    const price = parseFloat(saleData.price);

    if (isNaN(litersSold) || litersSold <= 0) {
      Alert.alert('Error', 'Liters Sold must be a valid positive number.');
      return;
    }
    if (isNaN(price) || price <= 0) {
      Alert.alert('Error', 'Price must be a valid positive number.');
      return;
    }
    if (litersSold > totalMilk) {
      Alert.alert('Error', 'Cannot sell more milk than available.');
      return;
    }

    const totalIncome = litersSold * price;
    const saleRecord = {
      litersSold,
      price,
      totalIncome,
      date: Timestamp.fromDate(new Date()),
      userId: user.uid,
    };

    try {
      let saleId = editSale ? editSale.id : null;
      const optimisticSale = { ...saleRecord, id: saleId || Date.now().toString() };

      setSales(prev => {
        if (editSale) {
          return prev.map(sale => (sale.id === editSale.id ? optimisticSale : sale));
        }
        return [optimisticSale, ...prev];
      });

      const milkStockRef = doc(db, 'users', user.uid, 'milkStock', 'total');
      const milkStockDoc = await getDoc(milkStockRef);
      const currentTotalMilk = milkStockDoc.exists() ? milkStockDoc.data().totalMilk || 0 : 0;
      const litersChange = editSale ? litersSold - parseFloat(editSale.litersSold) : litersSold;
      const newTotalMilk = Math.max(0, currentTotalMilk - litersChange);
      await setDoc(milkStockRef, { totalMilk: newTotalMilk }, { merge: true });
      setTotalMilk(newTotalMilk);

      if (editSale) {
        const saleRef = doc(db, 'sales', editSale.id);
        await updateDoc(saleRef, saleRecord);
      } else {
        const docRef = await addDoc(collection(db, 'sales'), saleRecord);
        saleId = docRef.id;
      }

      setEditSale(null);
      Alert.alert('Success', editSale ? 'Sale updated successfully!' : 'Milk sale recorded successfully!');
      setModalVisible(false);
    } catch (error) {
      console.error('Error saving sale:', error);
      setSales(prev => {
        if (editSale) {
          return prev.map(sale => (sale.id === editSale.id ? editSale : sale));
        }
        return prev.filter(sale => sale.id !== optimisticSale.id);
      });
      Alert.alert('Error', 'Failed to record sale: ' + error.message);
    }
  }, [user, totalMilk, editSale]);

  // Edit sale record
  const editSaleRecord = useCallback((sale) => {
    setEditSale(sale);
    setModalVisible(true);
  }, []);

  // Delete sale record with undo option
  const deleteSaleRecord = useCallback((sale) => {
    Alert.alert(
      'Delete Sale',
      'Are you sure you want to delete this sale record?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setSales(prev => prev.filter(s => s.id !== sale.id));
              setLastDeletedSale(sale);

              const saleRef = doc(db, 'sales', sale.id);
              await deleteDoc(saleRef);

              const milkStockRef = doc(db, 'users', user.uid, 'milkStock', 'total');
              const milkStockDoc = await getDoc(milkStockRef);
              const currentTotalMilk = milkStockDoc.exists() ? milkStockDoc.data().totalMilk || 0 : 0;
              const newTotalMilk = currentTotalMilk + parseFloat(sale.litersSold);
              await setDoc(milkStockRef, { totalMilk: newTotalMilk }, { merge: true });
              setTotalMilk(newTotalMilk);

              Alert.alert(
                'Success',
                'Sale deleted successfully!',
                [
                  {
                    text: 'Undo',
                    onPress: async () => {
                      try {
                        await addDoc(collection(db, 'sales'), {
                          ...lastDeletedSale,
                          userId: user.uid,
                        });

                        const milkStockDoc = await getDoc(milkStockRef);
                        const currentTotalMilk = milkStockDoc.exists() ? milkStockDoc.data().totalMilk || 0 : 0;
                        const newTotalMilk = currentTotalMilk - parseFloat(lastDeletedSale.litersSold);
                        await setDoc(milkStockRef, { totalMilk: newTotalMilk }, { merge: true });
                        setTotalMilk(newTotalMilk);

                        setLastDeletedSale(null);
                        Alert.alert('Success', 'Sale restored successfully!');
                      } catch (error) {
                        console.error('Error restoring sale:', error);
                        setSales(prev => [...prev, lastDeletedSale]);
                        Alert.alert('Error', 'Failed to restore sale: ' + error.message);
                      }
                    },
                  },
                  { text: 'OK' },
                ]
              );
            } catch (error) {
              console.error('Error deleting sale:', error);
              setSales(prev => [...prev, sale]);
              Alert.alert('Error', 'Failed to delete sale: ' + error.message);
            }
          },
        },
      ]
    );
  }, [user]);

  // Render sale record
  const renderSale = useCallback(({ item }) => (
    <View style={styles.saleCard}>
      <View style={styles.saleContent}>
        <Text style={styles.saleText}>Date: {new Date(item.date.toDate()).toLocaleDateString()}</Text>
        <Text style={styles.saleText}>Liters Sold: {item.litersSold}</Text>
        <Text style={styles.saleText}>Price: {item.price} LKR/Liter</Text>
        <Text style={styles.saleText}>Total: {item.totalIncome} LKR</Text>
      </View>
      <View style={styles.saleActions}>
        <TouchableOpacity onPress={() => editSaleRecord(item)} style={styles.actionButton}>
          <MaterialCommunityIcons name="pencil-outline" size={20} color="#0288D1" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => deleteSaleRecord(item)} style={styles.actionButton}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color="#D32F2F" />
        </TouchableOpacity>
      </View>
    </View>
  ), [editSaleRecord, deleteSaleRecord]);

  // Handle data point click
  const handleDataPointClick = (item) => {
    const { value, label } = item;
    Alert.alert(
      'Income Details',
      `Period: ${label}\nIncome: ${value.toFixed(2)} LKR`,
      [{ text: 'OK' }]
    );
  };

  // Render header content
  const renderHeader = () => (
    <View>
      <View style={styles.milkStockBox}>
        <Text style={styles.milkStockText}>
          Total Milk Remaining: {isLoading ? 'Loading...' : `${totalMilk.toFixed(2)} L`}
        </Text>
        <TouchableOpacity style={styles.recalculateButton} onPress={recalculateMilkStock}>
          <MaterialCommunityIcons name="refresh" size={20} color="#fff" />
          <Text style={styles.recalculateButtonText}>Recalculate Milk Stock</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.content}>
        <View style={styles.monthSelector}>
          <Picker
            selectedValue={selectedMonth}
            onValueChange={(value) => setSelectedMonth(value)}
            style={styles.picker}
          >
            {months.map((month, index) => (
              <Picker.Item key={index} label={month} value={index} />
            ))}
          </Picker>
        </View>
        <View style={styles.zoomControls}>
          <TouchableOpacity style={styles.zoomButton} onPress={() => handleZoom('in')}>
            <Text style={styles.zoomButtonText}>
              <MaterialCommunityIcons name="magnify-plus-outline" size={20} color="#fff" />
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.zoomButton} onPress={() => handleZoom('out')}>
            <Text style={styles.zoomButtonText}>
              <MaterialCommunityIcons name="magnify-minus-outline" size={20} color="#fff" />
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.chartTitle}>Income for {months[selectedMonth]} 2025 (LKR)</Text>
        <ScrollView horizontal>
          <LineChart
            data={sales.length > 0 ? incomeData : [{ value: 0, label: 'No Data' }]}
            width={Math.max(Dimensions.get('window').width, incomeData.length * 50)}
            height={250}
            yAxisLabel="LKR "
            yAxisSuffix=""
            dataPointsRadius={6}
            dataPointsColor="#4CAF50"
            textColor="#333"
            textFontSize={12}
            xAxisLabelStyle={{ fontSize: 10, color: '#333' }}
            lineColor="#4CAF50"
            thickness={2}
            areaChart
            startFillColor="#4CAF50"
            endFillColor="#4CAF50"
            startOpacity={0.8}
            endOpacity={0.2}
            onDataPointClick={handleDataPointClick}
            scrollable
            showVerticalLines
            verticalLinesColor="#ccc"
            noOfSections={5}
            maxValue={Math.max(...incomeData.map(d => d.value), 1000)}
            adjustToWidth={false}
          />
        </ScrollView>
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            Total Income ({months[selectedMonth]}): {sales.reduce((sum, sale) => sum + sale.totalIncome, 0)} LKR
          </Text>
          <Text style={styles.summaryText}>
            Average Income: {(sales.reduce((sum, sale) => sum + sale.totalIncome, 0) / (incomeData.length || 1)).toFixed(2)} LKR
          </Text>
        </View>
        <Text style={styles.salesHistoryTitle}>Sales History</Text>
        {isLoading && (
          <Text style={styles.loadingText}>Loading sales...</Text>
        )}
      </View>
    </View>
  );

  // Render footer content
  const renderFooter = () => (
    <View style={styles.content}>
      <TouchableOpacity
        style={styles.downloadButton}
        onPress={() => {
          const latex = generatePDFReport();
          Alert.alert('PDF Download', 'PDF generation triggered. Check implementation for download.');
          console.log('LaTeX Content:', latex);
        }}
      >
        <MaterialCommunityIcons name="download" size={20} color="#fff" />
        <Text style={styles.downloadButtonText}>Download Report</Text>
      </TouchableOpacity>
    </View>
  );

  // Generate PDF report
  const generatePDFReport = () => {
    const monthName = months[selectedMonth];
    const totalIncome = sales.reduce((sum, sale) => sum + sale.totalIncome, 0);

    const latexContent = `
\\documentclass[a4paper,12pt]{article}
\\usepackage{geometry}
\\usepackage{booktabs}
\\usepackage{amsmath}
\\usepackage{noto}

\\geometry{margin=1in}

\\begin{document}

\\section*{Income Report for ${monthName} 2025}

\\subsection*{Sales History}
\\begin{tabular}{l c c c}
\\toprule
Date & Liters Sold & Price (LKR/Liter) & Total Income (LKR) \\\\
\\midrule
${sales.map(sale => {
  const date = new Date(sale.date.toDate()).toLocaleDateString();
  return `${date} & ${sale.litersSold} & ${sale.price} & ${sale.totalIncome} \\\\`;
}).join('\n')}
\\bottomrule
\\end{tabular}

\\subsection*{Summary}
\\begin{itemize}
  \\item Total Income: ${totalIncome} LKR
  \\item Number of Sales: ${sales.length}
\\end{itemize}

\\end{document}
`;
    return latexContent;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>Income Analysis</Text>
        <TouchableOpacity onPress={() => setModalVisible(true)}>
          <MaterialCommunityIcons name="cart" size={30} color="#4CAF50" />
        </TouchableOpacity>
      </View>
      <FlatList
        data={sales}
        renderItem={renderSale}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={isLoading ? null : <Text style={styles.emptyText}>No sales recorded for this month.</Text>}
        contentContainerStyle={styles.list}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
      />
      <ModalForm
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditSale(null);
        }}
        onSave={handleSellMilk}
        record={editSale}
        fields={saleFields}
        title={editSale ? 'Edit Milk Sale' : 'Record Milk Sale'}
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
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  list: {
    paddingBottom: 20,
  },
  milkStockBox: {
    backgroundColor: '#E8F5E9',
    padding: 15,
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  milkStockText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0288D1',
    marginBottom: 10,
  },
  recalculateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D32F2F',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  recalculateButtonText: {
    color: '#fff',
    fontSize: 16,
    marginLeft: 6,
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  monthSelector: {
    width: '50%',
    marginBottom: 10,
  },
  picker: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  zoomControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 10,
  },
  zoomButton: {
    backgroundColor: '#0288D1',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 8,
    marginHorizontal: 5,
  },
  zoomButtonText: {
    color: '#fff',
    fontSize: 14,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0288D1',
    marginBottom: 10,
  },
  summary: {
    marginTop: 20,
    alignItems: 'center',
  },
  summaryText: {
    fontSize: 16,
    color: '#333',
    marginVertical: 5,
  },
  salesHistoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0288D1',
    marginTop: 20,
    marginBottom: 10,
  },
  saleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    marginHorizontal: 20,
  },
  saleContent: {
    flex: 1,
  },
  saleText: {
    fontSize: 14,
    color: '#333',
  },
  saleActions: {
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
    marginHorizontal: 20,
  },
  loadingText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginTop: 20,
    marginHorizontal: 20,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0288D1',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginTop: 20,
    alignSelf: 'center',
  },
  downloadButtonText: {
    color: '#fff',
    fontSize: 16,
    marginLeft: 6,
  },
});