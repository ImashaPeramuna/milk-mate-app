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
import { useTranslation } from 'react-i18next';

// Sale form fields
const saleFields = (t) => [
  { name: 'litersSold', placeholder: t('incomeAnalysis:litersSoldPlaceholder'), keyboardType: 'numeric', type: 'number' },
  { name: 'price', placeholder: t('incomeAnalysis:pricePlaceholder'), keyboardType: 'numeric', type: 'number' },
];

// Months for dropdown
const months = [
  t => t('incomeAnalysis:months.january'),
  t => t('incomeAnalysis:months.february'),
  t => t('incomeAnalysis:months.march'),
  t => t('incomeAnalysis:months.april'),
  t => t('incomeAnalysis:months.may'),
  t => t('incomeAnalysis:months.june'),
  t => t('incomeAnalysis:months.july'),
  t => t('incomeAnalysis:months.august'),
  t => t('incomeAnalysis:months.september'),
  t => t('incomeAnalysis:months.october'),
  t => t('incomeAnalysis:months.november'),
  t => t('incomeAnalysis:months.december')
];

export default function IncomeAnalysisScreen({ navigation }) {
  const { t } = useTranslation(['incomeAnalysis', 'common', 'authUtils']);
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
        Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
        navigation.navigate('Login');
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigation, t]);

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
        Alert.alert(t('common:error'), t('incomeAnalysis:errorInitMilkStock', { message: error.message }));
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
      Alert.alert(t('common:error'), t('incomeAnalysis:errorFetchMilkStock', { message: error.message }));
    });

    return () => unsubscribeMilkStock();
  }, [user, t]);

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
        Alert.alert(t('common:error'), t('incomeAnalysis:errorLoadSales', { message: error.message }));
      }
    }, (error) => {
      console.error('Sales snapshot error:', error);
      Alert.alert(t('common:error'), t('incomeAnalysis:errorFetchSales', { message: error.message }));
    });

    return () => unsubscribeSales();
  }, [user, selectedMonth, zoomLevel, t]);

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
      labels = Array.from({ length: weeks }, (_, i) => t('incomeAnalysis:weekLabel', { number: i + 1 }));
      salesData.forEach(sale => {
        const date = new Date(sale.date.toDate());
        const week = Math.floor((date.getDate() - 1) / 7) + 1;
        incomeMap[week] = (incomeMap[week] || 0) + sale.totalIncome;
      });
      labels.forEach((label, index) => {
        dataPoints.push({ value: incomeMap[index + 1] || 0, label });
      });
    } else if (zoomLevel === 'months') {
      labels = [months[selectedMonth](t)];
      const totalIncome = salesData.reduce((sum, sale) => sum + sale.totalIncome, 0);
      dataPoints.push({ value: totalIncome, label: months[selectedMonth](t) });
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
      t('incomeAnalysis:recalculateMilkStock'),
      t('incomeAnalysis:confirmRecalculateMilkStock'),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:confirm'),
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
                t('common:success'),
                t('incomeAnalysis:successRecalculateMilkStock'),
                [
                  {
                    text: t('notification:undo'),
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

                        Alert.alert(t('common:success'), t('incomeAnalysis:successRestoreSales'));
                      } catch (error) {
                        console.error('Error restoring sales:', error);
                        Alert.alert(t('common:error'), t('incomeAnalysis:errorRestoreSales', { message: error.message }));
                      }
                    },
                  },
                  { text: t('common:ok') },
                ]
              );
            } catch (error) {
              console.error('Error recalculating milk stock:', error);
              Alert.alert(t('common:error'), t('incomeAnalysis:errorRecalculateMilkStock', { message: error.message }));
            }
          },
        },
      ]
    );
  }, [user, db, t]);

  // Handle sell milk submission
  const handleSellMilk = useCallback(async (saleData) => {
    if (!user) {
      Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
      return;
    }

    const litersSold = parseFloat(saleData.litersSold);
    const price = parseFloat(saleData.price);

    if (isNaN(litersSold) || litersSold <= 0) {
      Alert.alert(t('common:error'), t('incomeAnalysis:errorInvalidLitersSold'));
      return;
    }
    if (isNaN(price) || price <= 0) {
      Alert.alert(t('common:error'), t('incomeAnalysis:errorInvalidPrice'));
      return;
    }
    if (litersSold > totalMilk) {
      Alert.alert(t('common:error'), t('incomeAnalysis:errorInsufficientMilk'));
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
      Alert.alert(t('common:success'), editSale ? t('incomeAnalysis:successUpdateSale') : t('incomeAnalysis:successAddSale'));
      setModalVisible(false);
    } catch (error) {
      console.error('Error saving sale:', error);
      setSales(prev => {
        if (editSale) {
          return prev.map(sale => (sale.id === editSale.id ? editSale : sale));
        }
        return prev.filter(sale => sale.id !== optimisticSale.id);
      });
      Alert.alert(t('common:error'), t('incomeAnalysis:errorSaveSale', { message: error.message }));
    }
  }, [user, totalMilk, editSale, t]);

  // Edit sale record
  const editSaleRecord = useCallback((sale) => {
    setEditSale(sale);
    setModalVisible(true);
  }, []);

  // Delete sale record with undo option
  const deleteSaleRecord = useCallback((sale) => {
    Alert.alert(
      t('incomeAnalysis:deleteSale'),
      t('incomeAnalysis:confirmDeleteSale'),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:delete'),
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
                t('common:success'),
                t('incomeAnalysis:successDeleteSale'),
                [
                  {
                    text: t('notification:undo'),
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
                        Alert.alert(t('common:success'), t('incomeAnalysis:successRestoreSale'));
                      } catch (error) {
                        console.error('Error restoring sale:', error);
                        setSales(prev => [...prev, lastDeletedSale]);
                        Alert.alert(t('common:error'), t('incomeAnalysis:errorRestoreSale', { message: error.message }));
                      }
                    },
                  },
                  { text: t('common:ok') },
                ]
              );
            } catch (error) {
              console.error('Error deleting sale:', error);
              setSales(prev => [...prev, sale]);
              Alert.alert(t('common:error'), t('incomeAnalysis:errorDeleteSale', { message: error.message }));
            }
          },
        },
      ]
    );
  }, [user, t]);

  // Render sale record
  const renderSale = useCallback(({ item }) => (
    <View style={styles.saleCard}>
      <View style={styles.saleContent}>
        <Text style={styles.saleText}>{t('incomeAnalysis:dateLabel')}: {new Date(item.date.toDate()).toLocaleDateString()}</Text>
        <Text style={styles.saleText}>{t('incomeAnalysis:litersSoldLabel')}: {item.litersSold}</Text>
        <Text style={styles.saleText}>{t('incomeAnalysis:priceLabel')}: {item.price} {t('incomeAnalysis:currency')}</Text>
        <Text style={styles.saleText}>{t('incomeAnalysis:totalLabel')}: {item.totalIncome} {t('incomeAnalysis:currency')}</Text>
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
  ), [editSaleRecord, deleteSaleRecord, t]);

  // Handle data point click
  const handleDataPointClick = (item) => {
    const { value, label } = item;
    Alert.alert(
      t('incomeAnalysis:incomeDetails'),
      t('incomeAnalysis:incomeDetailsMessage', { period: label, income: value.toFixed(2) }),
      [{ text: t('common:ok') }]
    );
  };

  // Render header content
  const renderHeader = () => (
    <View>
      <View style={styles.milkStockBox}>
        <Text style={styles.milkStockText}>
          {t('incomeAnalysis:totalMilkRemaining')}: {isLoading ? t('common:loading') : `${totalMilk.toFixed(2)} ${t('incomeAnalysis:liters')}`}
        </Text>
        <TouchableOpacity style={styles.recalculateButton} onPress={recalculateMilkStock}>
          <MaterialCommunityIcons name="refresh" size={20} color="#fff" />
          <Text style={styles.recalculateButtonText}>{t('incomeAnalysis:recalculateMilkStock')}</Text>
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
              <Picker.Item key={index} label={month(t)} value={index} />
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
        <Text style={styles.chartTitle}>{t('incomeAnalysis:chartTitle', { month: months[selectedMonth](t) })}</Text>
        <ScrollView horizontal>
          <LineChart
            data={sales.length > 0 ? incomeData : [{ value: 0, label: t('incomeAnalysis:noData') }]}
            width={Math.max(Dimensions.get('window').width, incomeData.length * 50)}
            height={250}
            yAxisLabel={`${t('incomeAnalysis:currency')} `}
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
            {t('incomeAnalysis:totalIncome', { month: months[selectedMonth](t), amount: sales.reduce((sum, sale) => sum + sale.totalIncome, 0) })}
          </Text>
          <Text style={styles.summaryText}>
            {t('incomeAnalysis:averageIncome', { amount: (sales.reduce((sum, sale) => sum + sale.totalIncome, 0) / (incomeData.length || 1)).toFixed(2) })}
          </Text>
        </View>
        <Text style={styles.salesHistoryTitle}>{t('incomeAnalysis:salesHistoryTitle')}</Text>
        {isLoading && (
          <Text style={styles.loadingText}>{t('common:loading')}</Text>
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
          Alert.alert(t('incomeAnalysis:pdfDownload'), t('incomeAnalysis:pdfDownloadMessage'));
          console.log('LaTeX Content:', latex);
        }}
      >
        <MaterialCommunityIcons name="download" size={20} color="#fff" />
        <Text style={styles.downloadButtonText}>{t('incomeAnalysis:downloadReport')}</Text>
      </TouchableOpacity>
    </View>
  );

  // Generate PDF report
  const generatePDFReport = () => {
    const monthName = months[selectedMonth](t);
    const totalIncome = sales.reduce((sum, sale) => sum + sale.totalIncome, 0);

    const latexContent = `
\\documentclass[a4paper,12pt]{article}
\\usepackage{geometry}
\\usepackage{booktabs}
\\usepackage{amsmath}
\\usepackage{noto}

\\geometry{margin=1in}

\\begin{document}

\\section*{${t('incomeAnalysis:reportTitle', { month: monthName })}}

\\subsection*{${t('incomeAnalysis:salesHistoryTitle')}}
\\begin{tabular}{l c c c}
\\toprule
${t('incomeAnalysis:dateLabel')} & ${t('incomeAnalysis:litersSoldLabel')} & ${t('incomeAnalysis:priceLabel')} (${t('incomeAnalysis:currency')}/Liter) & ${t('incomeAnalysis:totalLabel')} (${t('incomeAnalysis:currency')}) \\\\
\\midrule
${sales.map(sale => {
  const date = new Date(sale.date.toDate()).toLocaleDateString();
  return `${date} & ${sale.litersSold} & ${sale.price} & ${sale.totalIncome} \\\\`;
}).join('\n')}
\\bottomrule
\\end{tabular}

\\subsection*{${t('incomeAnalysis:summaryTitle')}}
\\begin{itemize}
  \\item ${t('incomeAnalysis:totalIncome', { month: '', amount: totalIncome })}
  \\item ${t('incomeAnalysis:saleCount', { count: sales.length })}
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
        <Text style={styles.title}>{t('incomeAnalysis:title')}</Text>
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
        ListEmptyComponent={isLoading ? null : <Text style={styles.emptyText}>{t('incomeAnalysis:noSalesFound')}</Text>}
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
        fields={saleFields(t)}
        title={editSale ? t('incomeAnalysis:editSale') : t('incomeAnalysis:recordSale')}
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
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
  },
  summary: {
    marginTop: 20,
    alignItems: 'center',
  },
  summaryText: {
    fontSize: 16,
    color: '#333',
    marginVertical: 5,
    textAlign: 'auto', // Support RTL for Tamil
  },
  salesHistoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0288D1',
    marginTop: 20,
    marginBottom: 10,
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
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
    textAlign: 'auto', // Support RTL for Tamil
  },
});