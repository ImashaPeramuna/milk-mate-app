import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot, addDoc, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import ModalForm from '../components/ModalForm';
import { useTranslation } from 'react-i18next';

// Form fields for events with translated placeholders
const eventFields = [
  { name: 'title', placeholder: 'calendar:eventTitlePlaceholder', type: 'text', required: true },
  { name: 'description', placeholder: 'calendar:eventDescriptionPlaceholder', type: 'text' },
  { name: 'date', placeholder: 'calendar:eventDatePlaceholder', type: 'datePicker', required: true },
  { name: 'time', placeholder: 'calendar:eventTimePlaceholder', type: 'timePicker', required: true },
];

export default function CalendarScreen({ navigation }) {
  const { t } = useTranslation(['calendar', 'common', 'authUtils']);
  const insets = useSafeAreaInsets();
  const today = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [events, setEvents] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editEvent, setEditEvent] = useState(null);
  const [lastDeletedEvent, setLastDeletedEvent] = useState(null);

  const auth = getAuth();
  const db = getFirestore();
  const [user, setUser] = useState(auth.currentUser);

  // Monitor auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
        navigation.navigate('Login');
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigation, t]);

  // Fetch events
  useEffect(() => {
    if (!user) return;

    const eventsQuery = query(collection(db, 'calendarEvents'), where('userId', '==', user.uid));
    const unsubscribeEvents = onSnapshot(eventsQuery, (snapshot) => {
      const eventData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      setEvents(eventData);
      console.log('Fetched events:', eventData);
    }, (error) => {
      console.error('Error fetching events:', error);
      Alert.alert(t('common:error'), t('calendar:errorFetchEvents', { message: error.message }));
    });

    return () => unsubscribeEvents();
  }, [user, t]);

  // Group events by date
  const groupedEvents = useMemo(() => {
    return events.reduce((acc, ev) => {
      if (ev.date && ev.date.toDate) {
        const dateStr = ev.date.toDate().toISOString().split('T')[0];
        if (!acc[dateStr]) acc[dateStr] = [];
        acc[dateStr].push(ev);
      }
      return acc;
    }, {});
  }, [events]);

  // Marked dates for calendar
  const markedDates = useMemo(() => {
    const marks = Object.keys(groupedEvents).reduce((acc, date) => {
      acc[date] = { marked: true, dotColor: '#FFD700' };
      return acc;
    }, {});
    if (selectedDate) {
      marks[selectedDate] = { ...marks[selectedDate], selected: true, selectedColor: '#228B22' };
    }
    return marks;
  }, [groupedEvents, selectedDate]);

  // Reminders (today's events)
  const reminders = useMemo(() => groupedEvents[today] || [], [groupedEvents, today]);

  // Upcoming tasks (future events, sorted by date)
  const upcomingTasks = useMemo(() => {
    return events
      .filter(ev => ev.date && ev.date.toDate() > new Date(today))
      .sort((a, b) => a.date.toDate() - b.date.toDate());
  }, [events, today]);

  // Handle adding or updating events
  const handleSaveEvent = useCallback(async (data) => {
    if (!user) {
      Alert.alert(t('common:error'), t('authUtils:errorNotAuthenticated'));
      return;
    }

    // Validate required fields
    const requiredFields = ['title', 'date', 'time'];
    for (const field of requiredFields) {
      if (!data[field] || (typeof data[field] === 'string' && data[field].trim() === '')) {
        Alert.alert(t('common:error'), t('calendar:errorRequiredField', { field: t(`calendar:${field}Field`) }));
        return;
      }
    }

    // Parse date
    const eventDate = new Date(data.date);
    if (isNaN(eventDate.getTime())) {
      Alert.alert(t('common:error'), t('calendar:errorInvalidDate'));
      return;
    }

    const record = {
      title: data.title,
      description: data.description || '',
      date: Timestamp.fromDate(eventDate),
      time: data.time,
      userId: user.uid,
    };

    try {
      const optimisticRecord = { ...record, id: editEvent ? editEvent.id : Date.now().toString() };

      setEvents(prev => {
        if (editEvent) {
          return prev.map(r => (r.id === editEvent.id ? optimisticRecord : r));
        }
        return [optimisticRecord, ...prev];
      });

      if (editEvent) {
        const eventRef = doc(db, 'calendarEvents', editEvent.id);
        await updateDoc(eventRef, record);
      } else {
        await addDoc(collection(db, 'calendarEvents'), record);
      }

      setModalVisible(false);
      setEditEvent(null);
      Alert.alert(t('common:success'), t(editEvent ? 'calendar:successUpdateEvent' : 'calendar:successAddEvent'));
    } catch (error) {
      console.error('Error saving event:', error);
      setEvents(prev => {
        if (editEvent) {
          return prev.map(r => (r.id === editEvent.id ? editEvent : r));
        }
        return prev.filter(r => r.id !== optimisticRecord.id);
      });
      Alert.alert(t('common:error'), t('calendar:errorSaveEvent', { message: error.message }));
    }
  }, [user, editEvent, t]);

  // Handle editing an event
  const handleEditEvent = useCallback((event) => {
    const formattedEvent = {
      ...event,
      date: event.date.toDate().toISOString().split('T')[0],
      time: event.time,
    };
    setEditEvent(formattedEvent);
    setModalVisible(true);
  }, []);

  // Handle deleting an event with undo option
  const handleDeleteEvent = useCallback((event) => {
    Alert.alert(
      t('calendar:deleteEventTitle'),
      t('calendar:confirmDeleteEvent', { title: event.title }),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              setEvents(prev => prev.filter(r => r.id !== event.id));
              setLastDeletedEvent(event);

              const eventRef = doc(db, 'calendarEvents', event.id);
              await deleteDoc(eventRef);

              Alert.alert(
                t('common:success'),
                t('calendar:successDeleteEvent'),
                [
                  {
                    text: t('calendar:undo'),
                    onPress: async () => {
                      try {
                        await addDoc(collection(db, 'calendarEvents'), {
                          ...lastDeletedEvent,
                          date: Timestamp.fromDate(lastDeletedEvent.date.toDate()),
                          userId: user.uid,
                        });
                        setLastDeletedEvent(null);
                        Alert.alert(t('common:success'), t('calendar:successRestoreEvent'));
                      } catch (error) {
                        console.error('Error restoring event:', error);
                        setEvents(prev => [...prev, lastDeletedEvent]);
                        Alert.alert(t('common:error'), t('calendar:errorRestoreEvent', { message: error.message }));
                      }
                    },
                  },
                  { text: t('common:ok') },
                ]
              );
            } catch (error) {
              console.error('Error deleting event:', error);
              setEvents(prev => [...prev, event]);
              Alert.alert(t('common:error'), t('calendar:errorDeleteEvent', { message: error.message }));
            }
          },
        },
      ]
    );
  }, [user, t]);

  // Render event card with actions
  const renderEventCard = useCallback(({ item, style, iconName }) => {
    const dateStr = item.date.toDate().toISOString().split('T')[0];
    return (
      <View style={style}>
        <MaterialCommunityIcons name={iconName} size={24} color="#228B22" />
        <View style={styles.eventDetails}>
          <Text style={styles.eventTitle}>{item.title}</Text>
          {item.description && <Text style={styles.eventDescription}>{item.description}</Text>}
          <Text style={styles.eventTime}>{dateStr} at {item.time}</Text>
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={() => handleEditEvent(item)} style={styles.actionButton}>
            <MaterialCommunityIcons name="pencil-outline" size={20} color="#0288D1" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDeleteEvent(item)} style={styles.actionButton}>
            <MaterialCommunityIcons name="trash-can-outline" size={20} color="#D32F2F" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [handleEditEvent, handleDeleteEvent]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('calendar:title')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>{t('calendar:reminders')}</Text>
        {reminders.length === 0 ? (
          <Text style={styles.noDataText}>{t('calendar:noReminders')}</Text>
        ) : (
          reminders.map((reminder) => (
            <View key={reminder.id}>
              {renderEventCard({ item: reminder, style: styles.reminderCard, iconName: 'bell' })}
            </View>
          ))
        )}
        <Text style={styles.sectionTitle}>{t('calendar:upcomingTasks')}</Text>
        {upcomingTasks.length === 0 ? (
          <Text style={styles.noDataText}>{t('calendar:noUpcomingTasks')}</Text>
        ) : (
          upcomingTasks.map((task) => (
            <View key={task.id}>
              {renderEventCard({ item: task, style: styles.taskCard, iconName: 'calendar' })}
            </View>
          ))
        )}
        <Text style={styles.sectionTitle}>{t('calendar:calendar')}</Text>
        <Calendar
          current={today}
          onDayPress={(day) => setSelectedDate(day.dateString)}
          markedDates={markedDates}
          theme={{
            backgroundColor: '#FFF8DC',
            calendarBackground: '#FFF8DC',
            textSectionTitleColor: '#4A3728',
            selectedDayBackgroundColor: '#228B22',
            selectedDayTextColor: '#FFF',
            todayTextColor: '#FFD700',
            dayTextColor: '#4A3728',
            textDisabledColor: '#D3D3D3',
            arrowColor: '#228B22',
          }}
          style={styles.calendar}
        />
        <Text style={styles.sectionTitle}>{t('calendar:tasksForDate', { date: selectedDate })}</Text>
        {groupedEvents[selectedDate]?.length ? (
          groupedEvents[selectedDate].map((event) => (
            <View key={event.id}>
              {renderEventCard({ item: event, style: styles.eventCard, iconName: 'calendar-check' })}
            </View>
          ))
        ) : (
          <Text style={styles.noDataText}>{t('calendar:noTasksForDate')}</Text>
        )}
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => {
            setEditEvent(null);
            setModalVisible(true);
          }}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>{t('calendar:addNewEvent')}</Text>
        </TouchableOpacity>
      </ScrollView>
      <ModalForm
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditEvent(null);
        }}
        onSave={handleSaveEvent}
        record={editEvent}
        fields={eventFields}
        title={t(editEvent ? 'calendar:editEvent' : 'calendar:addNewEvent')}
      />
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
  reminderCard: {
    flexDirection: 'row',
    backgroundthyroidism: '#FFE4B5',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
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
  reminderDetails: {
    marginLeft: 15,
    flex: 1,
  },
  reminderTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A3728',
  },
  reminderText: {
    fontSize: 14,
    color: '#6B4E31',
    marginTop: 5,
  },
  taskCard: {
    flexDirection: 'row',
    backgroundColor: '#F0FFF0',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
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
  taskDetails: {
    marginLeft: 15,
    flex: 1,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A3728',
  },
  taskText: {
    fontSize: 14,
    color: '#6B4E31',
    marginTop: 5,
  },
  calendar: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D2B48C',
    marginBottom: 20,
  },
  eventCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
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
  eventDetails: {
    marginLeft: 15,
    flex: 1,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A3728',
  },
  eventDescription: {
    fontSize: 14,
    color: '#6B4E31',
    marginTop: 5,
  },
  eventTime: {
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
  addButton: {
    flexDirection: 'row',
    backgroundColor: '#228B22',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  addButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  cardActions: {
    flexDirection: 'column',
    justifyContent: 'center',
    marginLeft: 10,
    gap: 10,
  },
  actionButton: {
    padding: 5,
  },
});