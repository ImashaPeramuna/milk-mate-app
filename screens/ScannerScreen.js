import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot, addDoc } from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import ModalForm from '../components/ModalForm';
import CowDiseaseDetector from '../services/CowDiseaseDetector';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

// Form fields for cow selection
const cowFields = [
  { name: 'cowId', placeholder: 'Select Cow', type: 'select', options: [], required: true },
];

export default function ScannerScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [detectedDisease, setDetectedDisease] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [cows, setCows] = useState([]);
  const [selectedCow, setSelectedCow] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const cameraRef = useRef(null);
  const scanAnimation = useRef(new Animated.Value(0)).current;
  const lastDetectionTime = useRef(0);
  const DETECTION_INTERVAL = 1000; // 1 second between detections
  const backgroundAnimation = useRef(new Animated.Value(0)).current;

  const auth = getAuth();
  const db = getFirestore();
  const [user, setUser] = useState(auth.currentUser);

  // Monitor auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        Alert.alert('Error', 'User not authenticated. Please log in.');
        navigation.navigate('Login');
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigation]);

  // Fetch cows for dropdown
  useEffect(() => {
    if (!user) return;

    const cowsQuery = query(collection(db, 'cows'), where('userId', '==', user.uid));
    const unsubscribeCows = onSnapshot(cowsQuery, (snapshot) => {
      const cowData = snapshot.docs.map(doc => ({
        id: doc.id,
        cowId: doc.data().cowId.toString(), // Ensure cowId is a string
        cowName: doc.data().name || `Cow ${doc.data().cowId}`,
      }));
      setCows(cowData);
      console.log('Fetched cows:', cowData);
      if (cowData.length === 0) {
        Alert.alert('Warning', 'No cows found. Please add a cow to proceed with scanning.');
      }
    }, (error) => {
      console.error('Error fetching cows:', error);
      Alert.alert('Error', 'Failed to fetch cow data: ' + error.message);
    });

    return () => unsubscribeCows();
  }, [user]);

  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnimation, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanAnimation, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      scanAnimation.setValue(0);
    }
  }, [isScanning]);

  const scanLineStyle = {
    transform: [
      {
        translateY: scanAnimation.interpolate({
          inputRange: [0, 1],
          outputRange: [0, SCREEN_HEIGHT],
        }),
      },
    ],
  };

  const handlePressIn = () => {
    Animated.timing(backgroundAnimation, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(backgroundAnimation, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const backgroundColor = backgroundAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', '#4CAF50'],
  });

  const handleSelectCow = (data) => {
    const selectedCowId = data.cowId.split(' ')[0];
    const cow = cows.find(c => c.cowId === selectedCowId);
    if (cow) {
      setSelectedCow(cow);
      setModalVisible(false);
      Alert.alert('Success', `Selected cow: ${cow.cowName} (${cow.cowId})`);
    } else {
      Alert.alert('Error', 'Please select a valid cow.');
    }
  };

  const handleCapture = async () => {
    if (!cameraReady || isProcessing || !selectedCow) {
      if (!selectedCow) {
        Alert.alert('Error', 'Please select a cow before scanning.');
      }
      return;
    }

    try {
      setIsProcessing(true);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        base64: true,
        exif: false,
        skipProcessing: true,
      });

      console.log('Captured Image:', {
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
      });

      setCapturedImage(photo.uri);
      setIsScanning(true);

      const results = await CowDiseaseDetector.detectDiseases(photo.uri);

      if (results && results.length > 0) {
        const bestMatch = results[0];
        setDetectedDisease(bestMatch);

        Alert.alert(
          'Disease Detection Result',
          `Detected: ${bestMatch.class}\nConfidence: ${(bestMatch.confidence * 100).toFixed(1)}%\nSuggestion: ${bestMatch.suggestion || 'Consult a veterinarian.'}`,
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => {
                setIsScanning(false);
                setCapturedImage(null);
                setDetectedDisease(null);
              },
            },
            {
              text: 'Confirm',
              onPress: async () => {
                try {
                  const record = {
                    cowId: selectedCow.cowId,
                    cowName: selectedCow.cowName,
                    date: Timestamp.fromDate(new Date()),
                    userId: user.uid,
                    status: bestMatch.class,
                    notes: `Confidence: ${(bestMatch.confidence * 100).toFixed(1)}%. Suggestion: ${bestMatch.suggestion || 'Consult a veterinarian.'}`,
                  };

                  await addDoc(collection(db, 'healthRecords'), record);
                  Alert.alert('Success', 'Health record saved successfully!');
                } catch (error) {
                  console.error('Error saving health record:', error);
                  Alert.alert('Error', 'Failed to save health record: ' + error.message);
                } finally {
                  setIsScanning(false);
                  setCapturedImage(null);
                  setDetectedDisease(null);
                }
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'No Disease Detected',
          'No disease was detected. Would you like to save this as a healthy record?',
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => {
                setIsScanning(false);
                setCapturedImage(null);
              },
            },
            {
              text: 'Confirm',
              onPress: async () => {
                try {
                  const record = {
                    cowId: selectedCow.cowId,
                    cowName: selectedCow.cowName,
                    date: Timestamp.fromDate(new Date()),
                    userId: user.uid,
                    status: 'Healthy',
                    notes: 'No disease detected via scan.',
                  };

                  await addDoc(collection(db, 'healthRecords'), record);
                  Alert.alert('Success', 'Health record saved successfully!');
                } catch (error) {
                  console.error('Error saving health record:', error);
                  Alert.alert('Error', 'Failed to save health record: ' + error.message);
                } finally {
                  setIsScanning(false);
                  setCapturedImage(null);
                }
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Capture Error:', error.message);
      Alert.alert(
        'Error',
        'Failed to capture or process the image. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Loading camera permissions...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>We need your permission to show the camera</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {!isScanning ? (
        <CameraView
          style={styles.camera}
          ref={cameraRef}
          facing="back"
          onCameraReady={() => setCameraReady(true)}
          enableTorch={false}
          enableZoomGesture={false}
          enablePanGesture={false}
          enablePinchGesture={false}
          enableHighQualityPhotos={true}
          enableAutoFocus={true}
          enableAutoStabilization={true}
          ratio="16:9"
        >
          <View style={styles.overlay}>
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => navigation.goBack()}
              >
                <MaterialCommunityIcons name="arrow-left" size={30} color="#4CAF50" />
              </TouchableOpacity>
              <Text style={styles.title}>Cow Disease Scanner</Text>
            </View>

            <View style={styles.scanFrameContainer}>
              <Text style={styles.scanText}>
                {selectedCow
                  ? `Selected Cow: ${selectedCow.cowName} (${selectedCow.cowId})`
                  : 'Please select a cow to scan'}
              </Text>
              <TouchableOpacity
                style={[styles.selectCowButton, { opacity: cows.length === 0 ? 0.5 : 1 }]}
                onPress={() => {
                  if (cows.length === 0) {
                    Alert.alert('Error', 'No cows available. Please add a cow first.');
                    return;
                  }
                  setModalVisible(true);
                }}
                disabled={cows.length === 0}
              >
                <MaterialCommunityIcons name="cow" size={24} color="#FFF" />
                <Text style={styles.selectCowButtonText}>Select Cow</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.captureButtonContainer}>
              <TouchableOpacity
                style={[styles.captureButton, (!cameraReady || isProcessing || !selectedCow) && styles.captureButtonDisabled]}
                onPress={handleCapture}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={!cameraReady || isProcessing || !selectedCow}
              >
                <Animated.View style={[styles.captureButtonInner, { backgroundColor }]} />
              </TouchableOpacity>
            </View>
          </View>
        </CameraView>
      ) : (
        <View style={styles.scanningContainer}>
          <View style={styles.scanFrame}>
            <Image
              source={{ uri: capturedImage }}
              style={styles.capturedImage}
              resizeMode="contain"
            />
            <Animated.View style={[styles.scanLine, scanLineStyle]} />
          </View>
          <Text style={styles.scanningText}>Scanning for diseases...</Text>
        </View>
      )}
      <ModalForm
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={handleSelectCow}
        fields={cowFields.map(field => ({
          ...field,
          options: cows.map(cow => `${cow.cowId} (${cow.cowName})`),
        }))}
        title="Select Cow for Scanning"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: 40,
  },
  iconButton: {
    padding: 10,
  },
  title: {
    color: '#4CAF50',
    fontSize: 24,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  scanFrameContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  scanText: {
    color: '#4CAF50',
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
  },
  selectCowButton: {
    flexDirection: 'row',
    backgroundColor: '#6B3A0A',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#4A2F0C',
    marginBottom: 20,
  },
  selectCowButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  captureButtonContainer: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 4,
    borderColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButtonDisabled: {
    opacity: 0.5,
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  scanningContainer: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  capturedImage: {
    width: '100%',
    height: '100%',
  },
  scanLine: {
    position: 'absolute',
    width: '100%',
    height: 2,
    backgroundColor: '#4CAF50',
  },
  scanningText: {
    color: '#4CAF50',
    fontSize: 16,
    marginTop: 20,
    textAlign: 'center',
  },
  text: {
    color: '#000',
    fontSize: 16,
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 10,
    marginTop: 20,
  },
  permissionButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});