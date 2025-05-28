import 'dotenv/config';

export default {
  expo: {
    name: 'milk-mate-app',
    slug: 'milk-mate-app',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/splash.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff'
    },
    assetBundlePatterns: [
      '**/*'
    ],
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff'
      }
    },
    web: {
      favicon: './assets/favicon.png'
    },
    extra: {
      ROBOFLOW_API_KEY: process.env.ROBOFLOW_API_KEY,
      ROBOFLOW_MODEL_ID: process.env.ROBOFLOW_MODEL_ID,
      ROBOFLOW_MODEL_VERSION: process.env.ROBOFLOW_MODEL_VERSION,
      ROBOFLOW_API_URL: process.env.ROBOFLOW_API_URL,
    }
  }
}; 