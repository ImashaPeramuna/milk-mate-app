// ModalForm.js
import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ModalForm({ visible, onClose, onSave, record, fields, title }) {
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (record) setFormData(record);
    else setFormData({});
  }, [record]);

  const handleChange = (name, value, type) => {
    if (type === 'number') {
      const numericValue = value.replace(/[^0-9]/g, '');
      setFormData({ ...formData, [name]: numericValue });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = () => {
    for (let field of fields) {
      if (!formData[field.name]) {
        Alert.alert('Error', `${field.placeholder || field.name} is required.`);
        return;
      }
    }
    onSave(formData);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{title}</Text>
          <ScrollView>
            {fields.map((field) => (
              <View key={field.name} style={styles.inputGroup}>
                {field.type === 'select' ? (
                  <Picker
                    selectedValue={formData[field.name] || ''}
                    onValueChange={(value) => handleChange(field.name, value, 'select')}
                    style={styles.picker}
                  >
                    <Picker.Item label={field.placeholder || `Select ${field.name}`} value="" />
                    {field.options.map((opt, idx) => (
                      <Picker.Item key={idx} label={opt} value={opt} />
                    ))}
                  </Picker>
                ) : (
                  <TextInput
                    value={formData[field.name]?.toString() || ''}
                    onChangeText={(text) => handleChange(field.name, text, field.type)}
                    placeholder={field.placeholder}
                    keyboardType={field.keyboardType || 'default'}
                    style={styles.input}
                  />
                )}
              </View>
            ))}
          </ScrollView>
          <View style={styles.buttonRow}>
            <TouchableOpacity onPress={handleSubmit} style={styles.saveButton}>
              <MaterialCommunityIcons name="content-save" size={20} color="#fff" />
              <Text style={styles.buttonText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.cancelButton}>
              <MaterialCommunityIcons name="close" size={20} color="#fff" />
              <Text style={styles.buttonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    elevation: 10,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#0288D1',
  },
  inputGroup: {
    marginBottom: 15,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  picker: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0288D1',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D32F2F',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    marginLeft: 6,
  },
});
