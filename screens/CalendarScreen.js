import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { useState } from 'react';

export default function CalendarScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [selectedDate, setSelectedDate] = useState('2025-05-28');
  const [events, setEvents] = useState({
    '2025-05-28': [
      { id: 1, title: 'Vet Visit', description: 'Annual checkup for all cows', time: '10:00 AM' },
      { id: 2, title: 'Feed Delivery', description: 'New batch of hay arriving', time: '2:00 PM' },
    ],
    '2025-05-30': [
      { id: 3, title: 'Milking Schedule', description: 'Morning milking for herd', time: '6:00 AM' },
    ],
  });
  const reminders = [
    { id: 1, title: 'Vet Visit Today', time: '10:00 AM', date: '2025-05-28' },
    { id: 2, title: 'Feed Delivery', time: '2:00 PM', date: '2025-05-28' },
  ];
  const upcomingTasks = [
    { id: 3, title: 'Milking Schedule', time: '6:00 AM', date: '2025-05-30' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Farm Calendar</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Reminders</Text>
        {reminders.length === 0 ? (
          <Text style={styles.noDataText}>No reminders for today</Text>
        ) : (
          reminders.map((reminder) => (
            <View key={reminder.id} style={styles.reminderCard}>
              <MaterialCommunityIcons name="bell" size={24} color="#FFD700" />
              <View style={styles.reminderDetails}>
                <Text style={styles.reminderTitle}>{reminder.title}</Text>
                <Text style={styles.reminderText}>{reminder.date} at {reminder.time}</Text>
              </View>
            </View>
          ))
        )}
        <Text style={styles.sectionTitle}>Upcoming Tasks</Text>
        {upcomingTasks.length === 0 ? (
          <Text style={styles.noDataText}>No upcoming tasks</Text>
        ) : (
          upcomingTasks.map((task) => (
            <View key={task.id} style={styles.taskCard}>
              <MaterialCommunityIcons name="calendar" size={24} color="#228B22" />
              <View style={styles.taskDetails}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                <Text style={styles.taskText}>{task.date} at {task.time}</Text>
              </View>
            </View>
          ))
        )}
        <Text style={styles.sectionTitle}>Calendar</Text>
        <Calendar
          current={'2025-05-28'}
          onDayPress={(day) => setSelectedDate(day.dateString)}
          markedDates={{
            [selectedDate]: { selected: true, selectedColor: '#228B22' },
            '2025-05-28': { marked: true, dotColor: '#FFD700' },
            '2025-05-30': { marked: true, dotColor: '#FFD700' },
          }}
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
        <Text style={styles.sectionTitle}>Tasks for {selectedDate}</Text>
        {events[selectedDate]?.length ? (
          events[selectedDate].map((event) => (
            <View key={event.id} style={styles.eventCard}>
              <MaterialCommunityIcons name="calendar-check" size={24} color="#228B22" />
              <View style={styles.eventDetails}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <Text style={styles.eventDescription}>{event.description}</Text>
                <Text style={styles.eventTime}>{event.time}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.noDataText}>No tasks for this date</Text>
        )}
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => navigation.navigate('AddEvent')}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>Add New Event</Text>
        </TouchableOpacity>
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
  reminderCard: {
    flexDirection: 'row',
    backgroundColor: '#FFE4B5',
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
});