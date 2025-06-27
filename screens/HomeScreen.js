import { StyleSheet, View, Text, TouchableOpacity, Image, Animated, ScrollView, Easing, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import * as Font from 'expo-font';
import { checkAuthState, logoutUser } from '../authUtils';

export default function HomeScreen({ navigation }) {
  const [fontLoaded, setFontLoaded] = useState(false);
  const [userData, setUserData] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const features = [
    { name: 'Manage Cows', icon: 'cow', screen: 'CowManagement', color: '#4ECDC4', textColor: '#FFFFFF' },
    { name: 'Record Milk', icon: 'cup-water', screen: 'MilkRecording', color: '#45B7D1', textColor: '#FFFFFF' },
    { name: 'Income Reports', icon: 'chart-bar', screen: 'IncomeAnalysis', color: '#96CEB4', textColor: '#FFFFFF' },
    { name: 'Health & Feeding', icon: 'heart-pulse', screen: 'HealthFeeding', color: '#FF6B6B', textColor: '#FFFFFF' },
    { name: 'AI Insights', icon: 'brain', screen: 'AIInsights', color: '#A3BFFA', textColor: '#FFFFFF' },
    { name: 'Resources', icon: 'book-open', screen: 'Resources', color: '#D4A4EB', textColor: '#FFFFFF' },
    { name: 'Scanner', icon: 'qrcode-scan', screen: 'Scanner', color: '#FFAE42', textColor: '#FFFFFF', description: 'Scan cow skin to identify diseases' },
    { name: 'Calendar', icon: 'calendar', screen: 'Calendar', color: '#A3BFFA', textColor: '#FFFFFF' },
  ];

  useEffect(() => {
    async function initialize() {
      // Load fonts
      await Font.loadAsync({
        ...MaterialCommunityIcons.font,
      });
      setFontLoaded(true);

      // Check authentication state
      const unsubscribe = checkAuthState((authState) => {
        if (authState.isLoggedIn && authState.user) {
          setUserData(authState.user);
          setAvatarUrl(`https://api.dicebear.com/9.x/avatars/svg?seed=${authState.user.email}`);
        } else if (authState.error) {
          Alert.alert('Error', authState.error);
          navigation.navigate('Login');
        } else {
          navigation.navigate('Login');
        }
      });

      // Start animation
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();

      // Cleanup subscription
      return () => unsubscribe();
    }

    initialize();
  }, [navigation]);

  const handleLogout = async () => {
    try {
      await logoutUser(navigation);
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const defaultAvatarUrl = 'https://api.dicebear.com/9.x/fun-emoji/svg?seed=Caleb';

  if (!fontLoaded || !userData) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading...</Text>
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
          >
            <Image
              source={{ uri: avatarUrl || defaultAvatarUrl }}
              style={styles.profileAvatar}
              onError={() => setAvatarUrl(defaultAvatarUrl)}
            />
          </TouchableOpacity>
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>Welcome, {userData.name}</Text>
          <View style={styles.headerIcons}>
            <TouchableOpacity onPress={() => navigation.navigate('Notifications')}>
              <MaterialCommunityIcons
                name="bell-outline"
                size={30}
                color="#FFFFFF"
              />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => navigation.navigate('Settings')} 
              style={{ marginLeft: 15 }}
            >
              <MaterialCommunityIcons name="cog-outline" size={30} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={handleLogout} 
              style={{ marginLeft: 15 }}
            >
              <MaterialCommunityIcons name="logout" size={30} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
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
    backgroundColor: '#F5F5F5',
  },
  header: {
    height: 200,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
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
  profileAvatarWrapper: {
    position: 'absolute',
    top: 10,
    left: 10,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#E0E0E0',
    textAlign: 'center',
    marginTop: 5,
  },
  headerIcons: {
    position: 'absolute',
    top: 25,
    right: 15,
    flexDirection: 'row',
    gap: 5,
  },
  contentContainer: {
    flex: 1,
    marginTop: 180,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    zIndex: 1,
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
    textAlign: 'center',
    color: '#ffff',
  },
  buttonDescription: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 5,
    opacity: 0.8,
    color: '#ffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});