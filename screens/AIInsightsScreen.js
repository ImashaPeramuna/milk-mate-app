import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Animated, Easing, Platform, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useRef, useCallback } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { generateInsights, normalizeCowId } from '../services/AIInsightServices';
import { useTranslation } from 'react-i18next';

export default function AIInsightsScreen({ navigation }) {
  const { t } = useTranslation(['aiInsights', 'common', 'authUtils']);
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [insights, setInsights] = useState([]);
  const [milkRecords, setMilkRecords] = useState([]);
  const [healthRecords, setHealthRecords] = useState([]);
  const [feedingRecords, setFeedingRecords] = useState([]);
  const [cows, setCows] = useState([]);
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
      setIsLoading(true);
    });
    return () => unsubscribe();
  }, [navigation, t]);

  // Fetch cows
  useEffect(() => {
    if (!user) return;

    const cowsQuery = query(collection(db, 'cows'), where('userId', '==', user.uid));
    const unsubscribeCows = onSnapshot(cowsQuery, (snapshot) => {
      const cowData = snapshot.docs.map(doc => ({
        firestoreDocId: doc.id,
        ...doc.data(),
        cowId: doc.data().cowId.toString(),
        cowName: doc.data().name || t('aiInsights:defaultCowName', { cowId: doc.data().cowId }),
      }));
      setCows(cowData);
      console.log('Fetched cows:', cowData);
    }, (error) => {
      console.error('Error fetching cows:', error);
      Alert.alert(t('common:error'), t('aiInsights:errorFetchCows', { message: error.message }));
    });

    return () => unsubscribeCows();
  }, [user, t]);

  // Fetch milk records
  useEffect(() => {
    if (!user) return;

    const recordsQuery = query(collection(db, 'milkRecords'), where('userId', '==', user.uid));
    const unsubscribeRecords = onSnapshot(recordsQuery, (snapshot) => {
      const recordsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        firestoreDocId: doc.id,
        cowId: doc.data().cowId.toString(),
        cowName: doc.data().cowName || 
                 cows.find(c => c.cowId === doc.data().cowId.toString())?.name || 
                 t('aiInsights:unknownCow'),
      }));
      setMilkRecords(recordsData);
      console.log('Fetched milk records:', recordsData);
    }, (error) => {
      console.error('Error fetching milk records:', error);
      Alert.alert(t('common:error'), t('aiInsights:errorFetchMilkRecords', { message: error.message }));
    });

    return () => unsubscribeRecords;
  }, [user, cows, t]);

  // Fetch health records
  useEffect(() => {
    if (!user) return;

    const healthQuery = query(collection(db, 'healthRecords'), where('userId', '==', user.uid));
    const unsubscribeHealth = onSnapshot(healthQuery, (snapshot) => {
      const healthData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        cowId: doc.data().cowId.toString().split(' ')[0],
        cowName: doc.data().cowName || 
                 cows.find(c => c.cowId === doc.data().cowId.toString().split(' ')[0])?.name || 
                 t('aiInsights:unknownCow'),
      }));
      setHealthRecords(healthData);
      console.log('Fetched health records:', healthData);
    }, (error) => {
      console.error('Error fetching health records:', error);
      Alert.alert(t('common:error'), t('aiInsights:errorFetchHealthRecords', { message: error.message }));
    });

    return () => unsubscribeHealth;
  }, [user, cows, t]);

  // Fetch feeding records
  useEffect(() => {
    if (!user) return;

    const feedingQuery = query(collection(db, 'feedingRecords'), where('userId', '==', user.uid));
    const unsubscribeFeeding = onSnapshot(feedingQuery, (snapshot) => {
      const feedingData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        cowId: doc.data().cowId.toString(),
        cowName: doc.data().cowName || 
                 cows.find(c => c.cowId === doc.data().cowId.toString())?.name || 
                 t('aiInsights:unknownCow'),
      }));
      setFeedingRecords(feedingData);
      console.log('Fetched feeding records:', feedingData);
    }, (error) => {
      console.error('Error fetching feeding records:', error);
      Alert.alert(t('common:error'), t('aiInsights:errorFetchFeedingRecords', { message: error.message }));
    });

    return () => unsubscribeFeeding;
  }, [user, cows, t]);

  // Generate insights
  const updateInsights = useCallback(() => {
    setIsLoading(true);
    console.log('Starting insight generation...');
    const newInsights = generateInsights(cows, milkRecords, healthRecords, feedingRecords, navigation);
    setInsights(newInsights);
    setIsLoading(false);
    console.log('Generated insights:', newInsights);
  }, [cows, milkRecords, healthRecords, feedingRecords, navigation]);

  useEffect(() => {
    if (cows.length || milkRecords.length || healthRecords.length || feedingRecords.length) {
      updateInsights();
    } else {
      setIsLoading(false);
      console.log('No data available for insights.');
    }
  }, [cows, milkRecords, healthRecords, feedingRecords, updateInsights]);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('aiInsights:title')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {isLoading ? (
          <Text style={styles.loadingText}>{t('aiInsights:loadingText')}</Text>
        ) : (
          <Animated.View style={{ opacity: fadeAnim }}>
            {insights.length > 0 ? (
              insights.map((insight, index) => (
                <View key={index} style={styles.insightCard}>
                  <MaterialCommunityIcons name={insight.icon} size={32} color="#FFD700" />
                  <Text style={styles.insightTitle}>{t(insight.title)}</Text>
                  <Text style={styles.insightDescription}>{t(insight.description, insight.descriptionParams)}</Text>
                  <View style={styles.actionContainer}>
                    <TouchableOpacity style={styles.actionButton} onPress={insight.action}>
                      <Text style={styles.actionButtonText}>{t('aiInsights:actionButton')}</Text>
                    </TouchableOpacity>
                    {insight.scheduleVet && (
                      <TouchableOpacity style={styles.scheduleButton} onPress={() => insight.scheduleVet()}>
                        <Text style={styles.actionButtonText}>{t('aiInsights:scheduleVetButton')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>{t('aiInsights:noInsights')}</Text>
            )}
            <TouchableOpacity 
              style={styles.refreshButton}
              onPress={updateInsights}
            >
              <MaterialCommunityIcons name="refresh" size={24} color="#FFF" />
              <Text style={styles.refreshButtonText}>{t('aiInsights:refreshButton')}</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E',
  },
  header: {
    backgroundColor: '#4682B4',
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#2F4F4F',
  },
  backButton: {
    position: 'absolute',
    top: 15,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFF',
    textAlign: 'auto', // Support RTL for Tamil
  },
  content: {
    padding: 20,
  },
  insightCard: {
    backgroundColor: '#2F4F4F',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    borderLeftWidth: 5,
    borderLeftColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  insightTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
    marginTop: 10,
    textAlign: 'auto', // Support RTL for Tamil
  },
  insightDescription: {
    fontSize: 14,
    color: '#D3D3D3',
    marginTop: 5,
    lineHeight: 20,
    textAlign: 'auto', // Support RTL for Tamil
  },
  actionContainer: {
    justifyContent: 'flex-end',
    marginTop: 10,
    gap: 10,
  },
  actionButton: {
    backgroundColor: '#FFD700',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  scheduleButton: {
    backgroundColor: '#FF4500',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#1E1E1E',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'auto', // Support RTL for Tamil
  },
  refreshButton: {
    flexDirection: 'row',
    backgroundColor: '#4682B4',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  refreshButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
    textAlign: 'auto', // Support RTL for Tamil
  },
  emptyText: {
    fontSize: 16,
    color: '#D3D3D3',
    textAlign: 'center',
    marginVertical: 20,
    textAlign: 'auto', // Support RTL for Tamil
  },
  loadingText: {
    fontSize: 16,
    color: '#D3D3D3',
    textAlign: 'center',
    marginVertical: 20,
    textAlign: 'auto',
  },
});