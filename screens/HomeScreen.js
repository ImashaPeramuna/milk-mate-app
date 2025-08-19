import { StyleSheet, View, Text, TouchableOpacity, Image, Animated, ScrollView, Easing, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import * as Font from 'expo-font';
import { getFirestore, doc, getDoc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { checkAuthState, logoutUser } from '../authUtils';
import { useTranslation } from 'react-i18next';

export default function HomeScreen({ navigation }) {
  const { t } = useTranslation('home');
  const { t: tCommon } = useTranslation('common');
  const [fontLoaded, setFontLoaded] = useState(false);
  const [userData, setUserData] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [notificationCount, setNotificationCount] = useState(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const db = getFirestore();

  const features = [
    { name: t('manageCows'), icon: 'cow', screen: 'CowManagement', color: '#4ECDC4', textColor: '#FFFFFF' },
    { name: t('recordMilk'), icon: 'cup-water', screen: 'MilkRecording', color: '#45B7D1', textColor: '#FFFFFF' },
    { name: t('incomeReports'), icon: 'chart-bar', screen: 'IncomeAnalysis', color: '#96CEB4', textColor: '#FFFFFF' },
    { name: t('healthFeeding'), icon: 'heart-pulse', screen: 'HealthFeeding', color: '#FF6B6B', textColor: '#FFFFFF' },
    { name: t('aiInsights'), icon: 'brain', screen: 'AIInsights', color: '#A3BFFA', textColor: '#FFFFFF' },
    { name: t('resources'), icon: 'book-open', screen: 'Resources', color: '#D4A4EB', textColor: '#FFFFFF' },
    { name: t('scanner'), icon: 'qrcode-scan', screen: 'Scanner', color: '#FFAE42', textColor: '#FFFFFF', description: t('scannerDescription') },
    { name: t('calendar'), icon: 'calendar', screen: 'Calendar', color: '#A3BFFA', textColor: '#FFFFFF' },
  ];

  const defaultAvatarUrl = 'https://api.dicebear.com/9.x/fun-emoji/png?seed=Caleb';

  useEffect(() => {
    async function initialize() {
      await Font.loadAsync({
        ...MaterialCommunityIcons.font,
      });
      setFontLoaded(true);

      const unsubscribeAuth = checkAuthState((authState) => {
        if (authState.isLoggedIn && authState.user) {
          setUserData(authState.user);
        } else if (authState.error) {
          Alert.alert(t('common.error', { ns: 'common' }), authState.error);
          navigation.navigate('Login');
        } else {
          navigation.navigate('Login');
        }
      });

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      return () => unsubscribeAuth();
    }

    initialize();
  }, [navigation, t]);

  // Fetch user data and avatar seed
  useEffect(() => {
    if (!userData) return;

    const userDocRef = doc(db, 'users', userData.uid);
    const unsubscribeUser = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const avatarSeed = data.avatarSeed || 'Caleb';
        setAvatarUrl(`https://api.dicebear.com/9.x/fun-emoji/png?seed=${avatarSeed}`);
        console.log('Fetched avatar seed:', avatarSeed);
      } else {
        setAvatarUrl(defaultAvatarUrl);
        console.log('No user document found, using default avatar');
      }
    }, (error) => {
      console.error('Error fetching user data:', error.message, error.code);
      setAvatarUrl(defaultAvatarUrl);
    });

    return () => unsubscribeUser();
  }, [userData]);

  // Fetch notification count
  useEffect(() => {
    if (!userData) return;

    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', userData.uid)
    );
    const unsubscribeNotifications = onSnapshot(notificationsQuery, (snapshot) => {
      const count = snapshot.docs.length;
      setNotificationCount(count);
      console.log('Notification count:', count);
    }, (error) => {
      console.error('Error fetching notification count:', error.message, error.code);
    });

    return () => unsubscribeNotifications();
  }, [userData]);

  const handleLogout = async () => {
    try {
      await logoutUser(navigation);
    } catch (error) {
      Alert.alert(t('common.error', { ns: 'common' }), t('authUtils.errorLogout', { ns: 'authUtils' }));
    }
  };

  if (!fontLoaded || !userData) {
    return (
      <View style={styles.loadingContainer}>
        <Text>{tCommon('loading')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Section */}
      <View style={styles.header}>
        <Image
          source={require('../assets/farm_scene.jpg')}
          style={styles.headerImage}
          resizeMode="cover"
        />
        <View style={styles.headerOverlay}>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Profile')} 
            style={styles.profileAvatarWrapper}
            activeOpacity={0.7}
          >
            <Image
              source={{ uri: avatarUrl || defaultAvatarUrl }}
              style={styles.profileAvatar}
              onError={() => setAvatarUrl(defaultAvatarUrl)}
            />
          </TouchableOpacity>
          <Text style={styles.title}>{t('title')}</Text>
          <Text style={styles.subtitle}>{t('subtitle', { name: userData.name })}</Text>
          <View style={styles.headerIcons}>
            <TouchableOpacity 
              onPress={() => navigation.navigate('Notification')} 
              style={styles.iconButton}
              activeOpacity={0.7}
            >
              <View style={styles.notificationWrapper}>
                <MaterialCommunityIcons
                  name="bell-outline"
                  size={30}
                  color="#FFFFFF"
                />
                {notificationCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{notificationCount}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => navigation.navigate('Settings')} 
              style={[styles.iconButton, { marginLeft: 15 }]}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="cog-outline" size={30} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={handleLogout} 
              style={[styles.iconButton, { marginLeft: 15 }]}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="logout" size={30} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.headerBottomBox} />
      </View>

      {/* Content Section */}
      <ScrollView 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <View style={styles.buttonGrid}>
            {features.map((feature) => (
              <TouchableOpacity
                key={feature.name}
                style={[
                  styles.button,
                  { backgroundColor: feature.color }
                ]}
                onPress={() => navigation.navigate(feature.screen)}
                activeOpacity={0.9}
              >
                <MaterialCommunityIcons 
                  name={feature.icon} 
                  size={40} 
                  color={feature.textColor} 
                />
                <Text style={[styles.buttonText, { color: feature.textColor }]}>
                  {feature.name}
                </Text>
                {feature.description && (
                  <Text style={[styles.buttonDescription, { color: feature.textColor }]}>
                    {feature.description}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 139, 0.6)',
  },
  header: {
    height: 250,
    position: 'relative',
    zIndex: 10,
    marginTop: -35,
  },
  headerImage: {
    width: '100%',
    height: '100%',
    opacity: 0.7,
  },
  headerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 139, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  headerBottomBox: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: 20,
    borderColor: '#FFFFFF',
    borderWidth: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomWidth: 0,
  },
  profileAvatarWrapper: {
    position: 'absolute',
    top: 35,
    left: 20,
    zIndex: 11,
  },
  profileAvatar: {
    width: 35,
    height: 35,
    borderColor: '#FFFFFF',
    borderWidth: 2,
    borderRadius: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'auto', // Support RTL for Tamil
  },
  subtitle: {
    fontSize: 14,
    color: '#E0E0E0',
    textAlign: 'auto', // Support RTL for Tamil
    marginTop: 5,
  },
  headerIcons: {
    position: 'absolute',
    top: 35,
    right: 20,
    flexDirection: 'row',
    gap: 5,
    zIndex: 11,
  },
  iconButton: {
    padding: 10,
  },
  notificationWrapper: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FF0000',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  contentContainer: {
    flexGrow: 1,
    marginTop: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 0,
  },
  content: {
    padding: 20,
  },
  buttonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  button: {
    width: '48%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'auto', // Support RTL for Tamil
  },
  buttonDescription: {
    fontSize: 12,
    textAlign: 'auto', // Support RTL for Tamil
    marginTop: 5,
    opacity: 0.8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});