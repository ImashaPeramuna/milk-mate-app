import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Animated, Easing, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';

export default function AIInsightsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const insights = [
    { id: 1, title: 'Milk Production Trend', description: 'Milk yield expected to increase by 5% next month based on current feeding patterns.', icon: 'chart-line' },
    { id: 2, title: 'Health Alert', description: 'Cow COW002 shows signs of potential mastitis. Schedule a vet check.', icon: 'alert-circle' },
    { id: 3, title: 'Feed Optimization', description: 'Switch to a higher protein feed for COW001 to boost milk quality.', icon: 'food' },
  ];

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
        <Text style={styles.headerTitle}>AI Insights</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View style={{ opacity: fadeAnim }}>
          {insights.map((insight) => (
            <View key={insight.id} style={styles.insightCard}>
              <MaterialCommunityIcons name={insight.icon} size={32} color="#FFD700" />
              <Text style={styles.insightTitle}>{insight.title}</Text>
              <Text style={styles.insightDescription}>{insight.description}</Text>
              <TouchableOpacity style={styles.actionButton}>
                <Text style={styles.actionButtonText}>Take Action</Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={() => alert('Refreshing AI insights...')}
          >
            <MaterialCommunityIcons name="refresh" size={24} color="#FFF" />
            <Text style={styles.refreshButtonText}>Refresh Insights</Text>
          </TouchableOpacity>
        </Animated.View>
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
  },
  insightDescription: {
    fontSize: 14,
    color: '#D3D3D3',
    marginTop: 5,
    lineHeight: 20,
  },
  actionButton: {
    backgroundColor: '#FFD700',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#1E1E1E',
    fontSize: 14,
    fontWeight: '600',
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
  },
});