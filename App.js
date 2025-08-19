import i18n, { initI18n } from './i18n';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { I18nManager, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, addDoc, getDocs } from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import { auth } from './firebaseConfig';

import WelcomeScreen from './screens/WelcomeScreen';
import HomeScreen from './screens/HomeScreen';
import CowManagementScreen from './screens/CowManagementScreen';
import MilkRecordingScreen from './screens/MilkRecordingScreen';
import IncomeAnalysisScreen from './screens/IncomeAnalysisScreen';
import SettingsScreen from './screens/SettingsScreen';
import ScannerScreen from './screens/ScannerScreen';
import ProfileScreen from './screens/ProfileScreen';
import HealthFeedingScreen from './screens/HealthFeedingScreen';
import AIInsightsScreen from './screens/AIInsightsScreen';
import ResourcesScreen from './screens/ResourcesScreen';
import CalendarScreen from './screens/CalendarScreen';
import SignupScreen from './screens/SignupScreen';
import LoginScreen from './screens/LoginScreen';
import NotificationScreen from './screens/NotificationScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [isFirstLaunch, setIsFirstLaunch] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(null);
  const db = getFirestore();

  useEffect(() => {
    initI18n();
    i18n.on('languageChanged', (lng) => {
      if (lng === 'ta') {
        I18nManager.allowRTL(true);
        I18nManager.forceRTL(true);
      } else {
        I18nManager.allowRTL(false);
        I18nManager.forceRTL(false);
      }
    });

    const checkFirstLaunch = async () => {
      try {
        const hasLaunched = await AsyncStorage.getItem('hasLaunched');
        if (hasLaunched === null) {
          await AsyncStorage.setItem('hasLaunched', 'true');
          setIsFirstLaunch(true);
        } else {
          setIsFirstLaunch(false);
        }
      } catch (error) {
        console.error('Error checking first launch:', error);
        setIsFirstLaunch(true);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setIsLoggedIn(!!user);
      if (user) {
        // Trigger Welcome notification (only once per user)
        const welcomeNotification = {
          title: 'Welcome to Farm App',
          message: `Welcome, ${user.email}!`,
          date: Timestamp.fromDate(new Date()),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
          userId: user.uid,
        };

        try {
          const notificationsQuery = query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            where('title', '==', 'Welcome to Farm App')
          );
          const snap = await getDocs(notificationsQuery);
          if (snap.empty) {
            console.log('Creating welcome notification');
            await addDoc(collection(db, 'notifications'), welcomeNotification);
          }
        } catch (error) {
          console.error('Error triggering welcome notification:', error.message, error.code);
          if (error.message.includes('offline')) {
            Alert.alert(
              'Connection Issue',
              'Your session may have expired or you are offline. Please check your internet connection and login again.'
            );
          }
        }

        // Trigger Login notification (only if no login notification exists for this session)
        const loginNotification = {
          title: 'Login Successful',
          message: `You logged in at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}.`,
          date: Timestamp.fromDate(new Date()),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
          userId: user.uid,
        };

        try {
          const loginQuery = query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            where('title', '==', 'Login Successful'),
            where('date', '>=', Timestamp.fromDate(new Date(Date.now() - 5 * 60 * 1000))) // Last 5 minutes
          );
          const loginSnap = await getDocs(loginQuery);
          if (loginSnap.empty) {
            console.log('Creating login notification');
            await addDoc(collection(db, 'notifications'), loginNotification);
          }
        } catch (error) {
          console.error('Error triggering login notification:', error.message, error.code);
        }
      }
    });

    checkFirstLaunch();

    return () => unsubscribe();
  }, []);

  if (isFirstLaunch === null || isLoggedIn === null) {
    return null; // Or a loading screen
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName={isFirstLaunch && !isLoggedIn ? 'Welcome' : isLoggedIn ? 'Home' : 'Login'}
          screenOptions={{
            headerShown: false,
          }}
        >
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Signup" component={SignupScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="CowManagement" component={CowManagementScreen} />
          <Stack.Screen name="MilkRecording" component={MilkRecordingScreen} />
          <Stack.Screen name="IncomeAnalysis" component={IncomeAnalysisScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="Scanner" component={ScannerScreen} />
          <Stack.Screen name="HealthFeeding" component={HealthFeedingScreen} />
          <Stack.Screen name="AIInsights" component={AIInsightsScreen} />
          <Stack.Screen name="Resources" component={ResourcesScreen} />
          <Stack.Screen name="Calendar" component={CalendarScreen} />
          <Stack.Screen name="Notification" component={NotificationScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}