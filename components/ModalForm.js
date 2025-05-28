import { StyleSheet, View, Text, TouchableOpacity, TextInput, Modal, Alert } from 'react-native';
import { useState, useEffect } from 'react';

export default function ModalForm({
  visible,
  onClose,
  onSave,
  record = null,
  fields,
  title,
  existingRecords = [],
}) {
  const [formData, setFormData] = useState(
    record || fields.reduce((acc, field) => ({ ...acc, [field.name]: '' }), {})
  );

  // Sync formData with record prop when it changes
  useEffect(() => {
    if (record) {
      setFormData(record);
    } else {
      setFormData(fields.reduce((acc, field) => ({ ...acc, [field.name]: '' }), {}));
    }
  }, [record, fields]);

  // Handle input changes
  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Save record
  const handleSave = () => {
    // Validate all fields
    const isValid = fields.every((field) => formData[field.name]);
    if (!isValid) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    // Generate new ID for adding
    const newRecord = {
      ...formData,
      id: record ? record.id : (existingRecords.length + 1).toString(),
    };

    onSave(newRecord);
    setFormData(fields.reduce((acc, field) => ({ ...acc, [field.name]: '' }), {}));
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{title}</Text>
          {fields.map((field) => (
            <TextInput
              key={field.name}
              style={styles.modalInput}
              placeholder={field.placeholder}
              value={formData[field.name] || ''}
              onChangeText={(text) => handleInputChange(field.name, text)}
              keyboardType={field.keyboardType || 'default'}
            />
          ))}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalButton, { backgroundColor: '#0288D1' }]}
              onPress={handleSave}
            >
              <Text style={styles.modalButtonText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, { backgroundColor: '#D32F2F' }]}
              onPress={onClose}
            >
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 15,
    width: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0288D1',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 15,
    fontSize: 16,
    color: '#333',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  modalButton: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});