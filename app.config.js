import 'dotenv/config';

export default {
  expo: {
    name: 'Milk Mate App',
    slug: 'milk-mate-app',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    newArchEnabled: true,
    splash: {
      image: './assets/splash-icon.png', // Updated to match earlier app.json
      resizeMode: 'contain',
      backgroundColor: '#ffffff'
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSCameraUsageDescription: 'This app needs access to the camera to scan road signs'
      }
    },
    android: {
      package: 'com.imashaperamunaa.milkmateapp',
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff'
      },
      permissions: [
        'android.permission.CAMERA',
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_EXTERNAL_STORAGE'
      ]
    },
    web: {
      favicon: './assets/favicon.png'
    },
    plugins: [
      [
        'expo-camera',
        {
          cameraPermission: 'Allow $(PRODUCT_NAME) to access your camera to scan road signs'
        }
      ],
      [
        'expo-font',
        {
          fonts: [
            'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'
          ]
        }
      ],
      [
        'expo-build-properties',
        {
          android: {
            compileSdkVersion: 34,
            targetSdkVersion: 34,
            buildToolsVersion: '34.0.0',
            newArchEnabled: true
          }
        }
      ],
      'expo-file-system'
    ],
    extra: {
      eas: {
        projectId: 'd6bcd1ac-ba50-480d-9ef2-900d5941d288'
      },
      ROBOFLOW_API_KEY: process.env.ROBOFLOW_API_KEY,
      ROBOFLOW_MODEL_ID: process.env.ROBOFLOW_MODEL_ID,
      ROBOFLOW_MODEL_VERSION: process.env.ROBOFLOW_MODEL_VERSION,
      ROBOFLOW_API_URL: process.env.ROBOFLOW_API_URL,
      firebaseApiKey: process.env.FIREBASE_API_KEY,
      firebaseAuthDomain: process.env.FIREBASE_AUTH_DOMAIN,
      firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
      firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET,
      firebaseMessagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
      firebaseAppId: process.env.FIREBASE_APP_ID
    },
    updates: {
      fallbackToCacheTimeout: 0
    }
  }
};