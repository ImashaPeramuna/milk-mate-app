import { StyleSheet, View, TouchableOpacity, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useState, useEffect } from 'react';

// Sample farmer data (same as HomeScreen)
const farmer = {
  username: 'JohnDoe',
};

export default function BottomBar() {
  const navigation = useNavigation();
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    setAvatarUrl(`https://api.dicebear.com/9.x/avatars/svg?seed=${farmer.username}`);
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
          source={{ uri: avatarUrl || 'https://api.dicebear.com/9.x/fun-emoji/svg?seed=default' }}
          style={styles.profileAvatar}
          onError={() => setAvatarUrl('https://api.dicebear.com/9.x/fun-emoji/svg?seed=default')}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0288D1', // Matches HomeScreen's blue tones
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
    shadowColor: '#000',           // Shadow color
  shadowOffset: { width: 0, height: 2 }, // Shadow offset (x, y)
  shadowOpacity: 0.2,           // Shadow transparency
  shadowRadius: 5,              // Shadow blur radius
  elevation: 3,                 // Elevation for Android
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
  },
});