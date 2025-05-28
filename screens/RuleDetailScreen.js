import { StyleSheet, View, Text, ScrollView, TouchableOpacity, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function RuleDetailScreen({ route, navigation }) {
  const { rule } = route.params;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFD700" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{rule.title}</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.ruleContainer}>
          <Text style={styles.ruleEmoji}>{rule.image}</Text>
          <Text style={styles.ruleDescription}>{rule.description}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Key Points</Text>
          <View style={styles.pointItem}>
            <MaterialCommunityIcons name="checkmark-circle" size={24} color="#FFD700" />
            <Text style={styles.pointText}>Always be alert and observant</Text>
          </View>
          <View style={styles.pointItem}>
            <MaterialCommunityIcons name="checkmark-circle" size={24} color="#FFD700" />
            <Text style={styles.pointText}>Follow the sign's instructions precisely</Text>
          </View>
          <View style={styles.pointItem}>
            <MaterialCommunityIcons name="checkmark-circle" size={24} color="#FFD700" />
            <Text style={styles.pointText}>Be aware of other road users</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Safety Tips</Text>
          <View style={styles.tipItem}>
            <MaterialCommunityIcons name="shield-checkmark" size={24} color="#FFD700" />
            <Text style={styles.tipText}>Maintain a safe following distance</Text>
          </View>
          <View style={styles.tipItem}>
            <MaterialCommunityIcons name="shield-checkmark" size={24} color="#FFD700" />
            <Text style={styles.tipText}>Check your mirrors before any action</Text>
          </View>
          <View style={styles.tipItem}>
            <MaterialCommunityIcons name="shield-checkmark" size={24} color="#FFD700" />
            <Text style={styles.tipText}>Signal your intentions clearly</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#FFD700',
  },
  backButton: {
    marginRight: 15,
  },
  headerTitle: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  ruleContainer: {
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 215, 0, 0.2)',
  },
  ruleEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  ruleDescription: {
    color: '#FFD700',
    fontSize: 18,
    textAlign: 'center',
    lineHeight: 24,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  pointItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  pointText: {
    color: '#FFD700',
    fontSize: 16,
    marginLeft: 15,
    flex: 1,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  tipText: {
    color: '#FFD700',
    fontSize: 16,
    marginLeft: 15,
    flex: 1,
  },
}); 