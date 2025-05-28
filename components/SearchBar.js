import { StyleSheet, View, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function SearchBar({
  searchQuery,
  setSearchQuery,
  placeholder = 'Search...',
  containerStyle,
  inputStyle,
  iconColor = '#0288D1',
}) {
  return (
    <View style={[styles.container, containerStyle]}>
      <MaterialCommunityIcons name="magnify" size={24} color={iconColor} style={styles.searchIcon} />
      <TextInput
        style={[styles.input, inputStyle]}
        placeholder={placeholder}
        value={searchQuery}
        onChangeText={setSearchQuery}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    margin: 20,
    paddingHorizontal: 15,
    borderRadius: 15,
    elevation: 5,
shadowColor: '#000',           // Shadow color
  shadowOffset: { width: 0, height: 2 }, // Shadow offset (x, y)
  shadowOpacity: 0.2,           // Shadow transparency
  shadowRadius: 5,              // Shadow blur radius
  elevation: 3,                 // Elevation for Android
  },
  searchIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    paddingVertical: 10,
  },
});