import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import CowDiseaseDetector from '../services/CowDiseaseDetector';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

export default function ScannerScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [detectedDisease, setDetectedDisease] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const cameraRef = useRef(null);
  const scanAnimation = useRef(new Animated.Value(0)).current;
  const lastDetectionTime = useRef(0);
  const DETECTION_INTERVAL = 1000; // 1 second between detections
  const backgroundAnimation = useRef(new Animated.Value(0)).current;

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
    outputRange: ['transparent', '#4CAF50'], // Green for MilkMate theme
  });

  const handleCapture = async () => {
    if (!cameraReady || isProcessing) {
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
              text: 'OK',
              style: 'cancel',
            },
          ]
        );
      } else {
        Alert.alert(
          'No Disease Detected',
          'No disease was detected in the captured image. Please try again.',
          [{ text: 'OK' }]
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
      setIsScanning(false);
      setCapturedImage(null);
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
                {isProcessing
                  ? 'Processing...'
                  : 'Position the cow within the camera view (hold phone steady)'}
              </Text>
            </View>

            <View style={styles.captureButtonContainer}>
              <TouchableOpacity
                style={[styles.captureButton, isProcessing && styles.captureButtonDisabled]}
                onPress={handleCapture}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={isProcessing}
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
    marginTop: 20,
    textAlign: 'center',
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