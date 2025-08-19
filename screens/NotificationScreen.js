import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot, addDoc, doc, deleteDoc, getDocs } from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';

export default function NotificationScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const today = new Date().toISOString().split('T')[0];
  const [notifications, setNotifications] = useState([]);
  const [lastDeletedNotification, setLastDeletedNotification] = useState(null);

  const auth = getAuth();
  const db = getFirestore();
  const [user, setUser] = useState(auth.currentUser);

  // Monitor auth state to set user
  useEffect(() => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated. Please log in.');
      navigation.navigate('Login');
      return;
    }
  }, [user, navigation]);

  // Fetch notifications
  useEffect(() => {
    if (!user) return;

    const notificationsQuery = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    const unsubscribeNotifications = onSnapshot(notificationsQuery, (snapshot) => {
      const notificationData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      setNotifications(notificationData);
      console.log('Fetched notifications:', notificationData);
    }, (error) => {
      console.error('Error fetching notifications:', error.message, error.code);
      Alert.alert('Error', 'Failed to fetch notifications: ' + error.message);
    });

    return () => unsubscribeNotifications();
  }, [user]);

  // Fetch today's calendar events and trigger reminder notifications
  useEffect(() => {
    if (!user) return;

    const eventsQuery = query(
      collection(db, 'calendarEvents'),
      where('userId', '==', user.uid),
      where('date', '==', Timestamp.fromDate(new Date(today)))
    );
    const unsubscribeEvents = onSnapshot(eventsQuery, async (snapshot) => {
      const events = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      for (const event of events) {
        const reminderNotification = {
          title: `Reminder: ${event.title}`,
          message: event.description || `Event scheduled for today at ${event.time}.`,
          date: Timestamp.fromDate(new Date(today)),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
          userId: user.uid,
        };

        try {
          const notificationQuery = query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            where('title', '==', `Reminder: ${event.title}`)
          );
          const snap = await getDocs(notificationQuery);
          if (snap.empty) {
            console.log(`Creating reminder notification for event: ${event.title}`);
            await addDoc(collection(db, 'notifications'), reminderNotification);
          }
        } catch (error) {
          console.error('Error triggering reminder notification:', error.message, error.code);
        }
      }
    }, (error) => {
      console.error('Error fetching calendar events:', error.message, error.code);
    });

    return () => unsubscribeEvents();
  }, [user, today]);

  // Handle dismissing a notification
  const handleDismissNotification = useCallback(async (notification) => {
    try {
      // Optimistic UI update
      setNotifications(prev => {
        const updated = prev.filter(r => r.id !== notification.id);
        console.log('Optimistic UI update - notifications after removal:', updated);
        return updated;
      });
      setLastDeletedNotification(notification);

      const notificationRef = doc(db, 'notifications', notification.id);
      console.log(`Attempting to delete notification: ${notification.id}`);
      await deleteDoc(notificationRef);
      console.log(`Successfully deleted notification: ${notification.id}`);

      Alert.alert(
        'Success',
        'Notification dismissed successfully!',
        [
          {
            text: 'Undo',
            onPress: async () => {
              try {
                console.log(`Restoring notification: ${notification.id}`);
                await addDoc(collection(db, 'notifications'), {
                  ...lastDeletedNotification,
                  date: Timestamp.fromDate(lastDeletedNotification.date.toDate()),
                  userId: user.uid,
                });
                setLastDeletedNotification(null);
                console.log(`Successfully restored notification: ${notification.id}`);
                Alert.alert('Success', 'Notification restored successfully!');
              } catch (error) {
                console.error('Error restoring notification:', error.message, error.code);
                setNotifications(prev => [...prev, lastDeletedNotification]);
                Alert.alert('Error', 'Failed to restore notification: ' + error.message);
              }
            },
          },
          { text: 'OK' },
        ]
      );
    } catch (error) {
      console.error('Error dismissing notification:', error.message, error.code);
      setNotifications(prev => {
        const restored = [...prev, notification];
        console.log('Restored notification due to deletion error:', restored);
        return restored;
      });
      Alert.alert('Error', 'Failed to dismiss notification: ' + error.message);
    }
  }, [user]);

  // Render notification card
  const renderNotificationCard = useCallback(({ item }) => {
    const dateStr = item.date.toDate().toISOString().split('T')[0];
    return (
      <View style={styles.notificationCard}>
        <MaterialCommunityIcons name="bell" size={24} color="#FFD700" />
        <View style={styles.notificationDetails}>
          <Text style={styles.notificationTitle}>{item.title}</Text>
          {item.message && <Text style={styles.notificationMessage}>{item.message}</Text>}
          <Text style={styles.notificationTime}>{dateStr} at {item.time}</Text>
        </View>
        <TouchableOpacity onPress={() => handleDismissNotification(item)} style={styles.actionButton}>
          <MaterialCommunityIcons name="close" size={20} color="#D32F2F" />
        </TouchableOpacity>
      </View>
    );
  }, [handleDismissNotification]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        {notifications.length === 0 ? (
          <Text style={styles.noDataText}>No notifications found.</Text>
        ) : (
          notifications.map((notification) => (
            <View key={notification.id}>
              {renderNotificationCard({ item: notification })}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DC',
  },
  header: {
    backgroundColor: '#228B22',
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#1A661A',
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
  sectionTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#4A3728',
    marginBottom: 15,
    marginTop: 10,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: '#FFE4B5',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  notificationDetails: {
    marginLeft: 15,
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A3728',
  },
  notificationMessage: {
    fontSize: 14,
    color: '#6B4E31',
    marginTop: 5,
  },
  notificationTime: {
    fontSize: 14,
    color: '#6B4E31',
    marginTop: 5,
  },
  noDataText: {
    fontSize: 14,
    color: '#6B4E31',
    textAlign: 'center',
    marginBottom: 15,
  },
  actionButton: {
    padding: 5,
  },
});