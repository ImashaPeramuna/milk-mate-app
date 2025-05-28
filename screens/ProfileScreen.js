import { StyleSheet, View, Text, TouchableOpacity, TextInput, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';

// Sample farmer data
const initialFarmer = {
  username: 'FarmerJohn',
  dateOfBirth: '1980-05-15',
};

export default function ProfileScreen({ navigation }) {
  const [farmer, setFarmer] = useState(initialFarmer);
  const [isEditing, setIsEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    // Generate avatar using DiceBear API based on username
    const seed = farmer.username || 'default';
    setAvatarUrl(`https://api.dicebear.com/9.x/avatars/svg?seed=${seed}`);
  }, [farmer.username]);

  const handleEditToggle = () => {
    if (isEditing) {
      // Save changes (simulated)
      Alert.alert('Profile Updated', 'Your profile has been updated successfully!');
    }
    setIsEditing(!isEditing);
  };

  const handleChangePassword = () => {
    // Simulated password change (requires Firebase for actual implementation)
    Alert.alert('Change Password', 'Password change feature coming soon!');
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            // Simulated sign-out (requires Firebase for actual implementation)
            navigation.reset({
              index: 0,
              routes: [{ name: 'Welcome' }],
            });
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
        </TouchableOpacity>
        <Text style={styles.title}>Profile</Text>
        <TouchableOpacity onPress={handleEditToggle}>
          <MaterialCommunityIcons
            name={isEditing ? 'save-outline' : 'pencil-outline'}
            size={30}
            color="#0288D1"
          />
        </TouchableOpacity>
      </View>
      <View style={styles.content}>
        <Image
          source={{ uri: avatarUrl }}
          style={styles.avatar}
          resizeMode="contain"
        />
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={[styles.input, !isEditing && styles.inputDisabled]}
            value={farmer.username}
            onChangeText={(text) => setFarmer({ ...farmer, username: text })}
            editable={isEditing}
          />
        </View>
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>Date of Birth</Text>
          <TextInput
            style={[styles.input, !isEditing && styles.inputDisabled]}
            value={farmer.dateOfBirth}
            onChangeText={(text) => setFarmer({ ...farmer, dateOfBirth: text })}
            editable={isEditing}
            placeholder="YYYY-MM-DD"
          />
        </View>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleChangePassword}
          disabled={isEditing}
        >
          <Text style={styles.actionButtonText}>Change Password</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.signOutButton]}
          onPress={handleSignOut}
          disabled={isEditing}
        >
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
shadowColor: '#000',           // Shadow color
  shadowOffset: { width: 0, height: 2 }, // Shadow offset (x, y)
  shadowOpacity: 0.2,           // Shadow transparency
  shadowRadius: 5,              // Shadow blur radius
  elevation: 3,                 // Elevation for Android
  },
  signOutButton: {
    backgroundColor: '#D32F2F',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});