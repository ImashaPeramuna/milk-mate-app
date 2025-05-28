import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';

const FilterComponent = ({ type, label, options, onFilterChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState(type === 'range' ? { min: 0, max: 100 } : '');
  const [minValue, setMinValue] = useState(0);
  const [maxValue, setMaxValue] = useState(100);

  // Handle dropdown selection for 'text' type
  const handleDropdownSelect = (option) => {
    const newValue = option === 'All' ? '' : option;
    setValue(newValue);
    setIsOpen(false);
    onFilterChange(newValue); // Call onFilterChange directly
  };

  // Handle number input for 'number' type
  const handleNumberChange = (text) => {
    setValue(text);
    onFilterChange(text); // Call onFilterChange directly
  };

  // Handle min value change for 'range' type
  const handleMinValueChange = (val) => {
    setMinValue(val);
    onFilterChange({ min: val, max: maxValue }); // Call onFilterChange directly
  };

  // Handle max value change for 'range' type
  const handleMaxValueChange = (val) => {
    setMaxValue(val);
    onFilterChange({ min: minValue, max: val }); // Call onFilterChange directly
  };

  const renderFilter = () => {
    switch (type) {
      case 'text':
        return (
          <View style={styles.dropdownContainer}>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setIsOpen(!isOpen)}
            >
              <Text style={styles.dropdownText}>
                {value || placeholder || `Select ${label}`}
              </Text>
              <MaterialCommunityIcons
                name={isOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
                color="#FFFFFF"
              />
            </TouchableOpacity>
            {isOpen && (
              <View style={styles.dropdownList}>
                <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 150 }}>
                  {['All', ...options].map((option, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.dropdownItem}
                      onPress={() => handleDropdownSelect(option)}
                    >
                      <Text style={styles.dropdownItemText}>{option}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        );
      case 'number':
        return (
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={handleNumberChange}
            keyboardType="numeric"
            placeholder={placeholder || `Enter ${label}`}
            placeholderTextColor="#999"
          />
        );
      case 'range':
        return (
          <View style={styles.rangeContainer}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={minValue}
              onValueChange={handleMinValueChange}
              minimumTrackTintColor="#0288D1"
              maximumTrackTintColor="#ccc"
            />
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={maxValue}
              onValueChange={handleMaxValueChange}
              minimumTrackTintColor="#0288D1"
              maximumTrackTintColor="#ccc"
            />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={styles.filterBox}>
      <Text style={styles.label}>{label}</Text>
      {renderFilter()}
    </View>
  );
};

// Styles remain unchanged
const styles = StyleSheet.create({
  filterBox: {
    backgroundColor: '#0288D1',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 5,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    width: '30%',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  dropdownContainer: {
    position: 'relative',
    zIndex: 2000,
  },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#0288D1',
    borderRadius: 8,
    padding: 8,
  },
  dropdownText: {
    fontSize: 14,
    color: '#333',
  },
  dropdownList: {
    position: 'absolute',
    top: 40,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0288D1',
    zIndex: 2100,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  dropdownItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  dropdownItemText: {
    fontSize: 14,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#0288D1',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
    color: '#333',
  },
  rangeContainer: {
    alignItems: 'center',
  },
  slider: {
    width: '100%',
    height: 40,
  },
});

export default FilterComponent;