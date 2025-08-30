import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform, Linking, Modal } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';

export default function ResourcesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedResource, setSelectedResource] = useState(null);

  const resources = [
    {
      id: 1,
      title: 'Guide to Cow Nutrition',
      type: 'Article/PDF/Video',
      icon: 'book-open',
      links: [
        { type: 'PDF', url: 'https://agriculture.gov.tt/wp-content/uploads/2020/01/Feeding-the-Dairy-Cow.pdf' },
        { type: 'Video', url: 'https://www.youtube.com/watch?v=l56Tpca3Gyg' },
        { type: 'Video', url: 'https://www.youtube.com/watch?v=-IhLVq44Lhw' },
      ],
    },
    {
      id: 2,
      title: 'Vaccination Schedules',
      type: 'Article',
      icon: 'file-document',
      links: [
        { type: 'Article', url: 'https://www.dairyknowledge.in/dkp/article/vaccination-schedule' },
      ],
    },
    {
      id: 3,
      title: 'Dairy Farming Best Practices',
      type: 'Video',
      icon: 'video',
      links: [
        { type: 'Video', url: 'https://www.youtube.com/watch?v=jZaezqcokU4' },
        { type: 'Video', url: 'https://www.youtube.com/watch?v=e5Bz3lvjGCc' },
        { type: 'Video', url: 'https://www.youtube.com/watch?v=Pa1x_JWH6xk' },
      ],
    },
  ];

  const openLink = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        alert(`Cannot open URL: ${url}`);
      }
    } catch (error) {
      alert('An error occurred while opening the link.');
    }
  };

  const openResourceModal = (resource) => {
    setSelectedResource(resource);
    setModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={[styles.backButton, { left: insets.left + 15 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Resources</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Farmer's Library</Text>
        {resources.map((resource) => (
          <TouchableOpacity 
            key={resource.id} 
            style={styles.resourceCard}
            onPress={() => openResourceModal(resource)}
          >
            <MaterialCommunityIcons name={resource.icon} size={30} color="#6B8E23" />
            <View style={styles.resourceDetails}>
              <Text style={styles.resourceTitle}>{resource.title}</Text>
              <Text style={styles.resourceType}>{resource.type}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Modal for displaying resource links */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedResource?.title}</Text>
            <ScrollView>
              {selectedResource?.links.map((link, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.linkButton}
                  onPress={() => openLink(link.url)}
                >
                  <Text style={styles.linkText}>{`${link.type}: ${link.url.split('/').pop()}`}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF0E6',
  },
  header: {
    backgroundColor: '#6B8E23',
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#556B2F',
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
  },
  resourceCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#D2B48C',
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
  resourceDetails: {
    marginLeft: 15,
    flex: 1,
  },
  resourceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A3728',
  },
  resourceType: {
    fontSize: 14,
    color: '#6B8E23',
    marginTop: 5,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 20,
    width: '80%',
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#4A3728',
    marginBottom: 15,
  },
  linkButton: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D2B48C',
  },
  linkText: {
    fontSize: 14,
    color: '#6B8E23',
  },
  closeButton: {
    marginTop: 20,
    backgroundColor: '#6B8E23',
    borderRadius: 5,
    padding: 10,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
