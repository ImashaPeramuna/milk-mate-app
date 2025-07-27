import { StyleSheet, View, TouchableOpacity, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useState, useEffect } from 'react';
import { onAuthStateChanged, getAuth } from 'firebase/auth';

export default function BottomBar() {
  const navigation = useNavigation();
  const [avatarUrl, setAvatarUrl] = useState('');
  const defaultAvatar = 'https://api.dicebear.com/9.x/fun-emoji/png?seed=Caleb';

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const emailSeed = encodeURIComponent(user.email || 'default');
        setAvatarUrl(`https://api.dicebear.com/9.x/avatars/png?seed=${emailSeed}`);
      } else {
        setAvatarUrl(defaultAvatar);
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.tab}
        onPress={() => navigation.navigate('Notifications')}
      >
        <MaterialCommunityIcons name="bell-outline" size={28} color="#FFFFFF" />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.tab}
        onPress={() => navigation.navigate('Home')}
      >
        <MaterialCommunityIcons name="home-outline" size={28} color="#FFFFFF" />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.tab}
        onPress={() => navigation.navigate('Profile')}
      >
        <Image
          source={{ uri: avatarUrl || defaultAvatar }}
          style={styles.profileAvatar}
          onError={() => setAvatarUrl(defaultAvatar)}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0288D1',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
  },
  profileAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
});
