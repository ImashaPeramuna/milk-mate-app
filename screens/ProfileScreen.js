import {
  StyleSheet, View, Text, TouchableOpacity,
  TextInput, Image, Alert, FlatList
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import { getAuth, updatePassword, updateEmail } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

const AVATAR_SEEDS = ['CoolCat', 'Alien', 'Cowboy', 'Penguin', 'Dragon', 'Robot', 'Bunny', 'Octopus', 'Fox', 'Frog'];

export default function ProfileScreen({ navigation }) {
  const auth = getAuth();
  const db = getFirestore();

  const user = auth.currentUser;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [avatarSeed, setAvatarSeed] = useState('Caleb');
  const [isEditing, setIsEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    const loadUser = async () => {
      if (!user) return;
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setName(data.name || '');
        setEmail(data.email || user.email);
        setAvatarSeed(data.avatarSeed || 'Caleb');
      } else {
        setName(user.displayName || '');
        setEmail(user.email);
        setAvatarSeed('Caleb');
      }
    };

    loadUser();
  }, [user]);

  useEffect(() => {
    setAvatarUrl(`https://api.dicebear.com/9.x/fun-emoji/png?seed=${avatarSeed}`);
  }, [avatarSeed]);

  const handleSave = async () => {
    try {
      await setDoc(doc(db, 'users', user.uid), {
        name,
        email,
        avatarSeed,
      });
      if (user.email !== email) {
        await updateEmail(user, email);
      }
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
    setIsEditing(false);
  };

  const handleChangePassword = () => {
    Alert.prompt(
      'Change Password',
      'Enter new password (min 6 characters):',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Update',
          onPress: async (newPass) => {
            try {
              if (newPass.length < 6) throw new Error('Password too short');
              await updatePassword(user, newPass);
              Alert.alert('Success', 'Password changed successfully');
            } catch (err) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ],
      'secure-text'
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          auth.signOut();
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>Profile</Text>
        <TouchableOpacity onPress={isEditing ? handleSave : () => setIsEditing(true)}>
          <MaterialCommunityIcons
            name={isEditing ? 'content-save' : 'pencil-outline'}
            size={30}
            color="#0288D1"
          />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Image source={{ uri: avatarUrl }} style={styles.avatar} resizeMode="contain" />

        {isEditing && (
          <FlatList
            data={AVATAR_SEEDS}
            keyExtractor={(item) => item}
            horizontal
            contentContainerStyle={styles.avatarList}
            renderItem={({ item }) => (
              <TouchableOpacity onPress={() => setAvatarSeed(item)}>
                <Image
                  source={{ uri: `https://api.dicebear.com/9.x/fun-emoji/png?seed=${item}` }}
                  style={[
                    styles.selectableAvatar,
                    item === avatarSeed && { borderColor: '#0288D1', borderWidth: 2 },
                  ]}
                />
              </TouchableOpacity>
            )}
          />
        )}

        <View style={styles.fieldContainer}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={[styles.input, !isEditing && styles.inputDisabled]}
            value={name}
            onChangeText={setName}
            editable={isEditing}
          />
        </View>

        <View style={styles.fieldContainer}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, !isEditing && styles.inputDisabled]}
            value={email}
            onChangeText={setEmail}
            editable={isEditing}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity style={styles.actionButton} onPress={handleChangePassword} disabled={isEditing}>
          <Text style={styles.actionButtonText}>Change Password</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionButton, styles.signOutButton]} onPress={handleSignOut} disabled={isEditing}>
          <Text style={styles.actionButtonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  content: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 20,
    backgroundColor: '#F5F5F5',
  },
  fieldContainer: {
    width: '100%',
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    color: '#0288D1',
    fontWeight: 'bold',
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 5,
    padding: 10,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#FFFFFF',
  },
  inputDisabled: {
    backgroundColor: '#F5F5F5',
    color: '#666',
  },
  actionButton: {
    backgroundColor: '#0288D1',
    padding: 15,
    borderRadius: 5,
    width: '80%',
    alignItems: 'center',
    marginVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  signOutButton: {
    backgroundColor: '#D32F2F',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  avatarList: {
    marginVertical: 15,
    paddingHorizontal: 0,
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  selectableAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginHorizontal: 8,
    backgroundColor: '#EEE',
  },
});