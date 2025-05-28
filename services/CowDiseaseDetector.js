import axios from 'axios';
import Constants from 'expo-constants';

// Mock sample data for disease detection (used if Roboflow API is not available)
const SAMPLE_DISEASES = [
  {
    class: 'Mastitis',
    confidence: 0.85,
    suggestion: 'Isolate the cow, clean udders, and consult a veterinarian for antibiotics.',
  },
  {
    class: 'Foot Rot',
    confidence: 0.78,
    suggestion: 'Clean and disinfect the affected area, apply topical treatment, and keep the cow in a dry environment.',
  },
  {
    class: 'Healthy',
    confidence: 0.92,
    suggestion: 'Continue regular care and monitoring.',
  },
];

class CowDiseaseDetector {
  constructor() {
    this.isModelLoaded = true;
    this.apiKey = Constants.expoConfig?.extra?.ROBOFLOW_API_KEY || 'mock-api-key';
    this.modelId = Constants.expoConfig?.extra?.ROBOFLOW_MODEL_ID || 'cow-disease-model';
    this.modelVersion = Constants.expoConfig?.extra?.ROBOFLOW_MODEL_VERSION || '1';
    this.apiUrl = Constants.expoConfig?.extra?.ROBOFLOW_API_URL
      ? `${Constants.expoConfig.extra.ROBOFLOW_API_URL}/${this.modelId}/${this.modelVersion}`
      : 'https://api.roboflow.com/cow-disease-model/1';
  }

  async detectDiseases(imageUri) {
    try {
      if (!imageUri) {
        throw new Error('No image URI provided');
      }

      // For demo purposes, return sample data if no API key is set
      if (this.apiKey === 'mock-api-key') {
        const randomIndex = Math.floor(Math.random() * SAMPLE_DISEASES.length);
        return [SAMPLE_DISEASES[randomIndex]];
      }

      const response = await fetch(imageUri);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      const base64 = await this.blobToBase64(blob);
      const base64Data = base64.split(',')[1];

      const result = await axios({
        method: 'POST',
        url: this.apiUrl,
        params: {
          api_key: this.apiKey,
        },
        data: base64Data,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const processedResults = this.processPredictions(result.data);
      return processedResults;
    } catch (error) {
      console.error('Error in detectDiseases:', error);
      throw error;
    }
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  processPredictions(predictions) {
    if (!predictions || !predictions.predictions) {
      return [];
    }

    return predictions.predictions.map((prediction) => ({
      class: prediction.class,
      confidence: prediction.confidence,
      bbox: {
        x: prediction.x,
        y: prediction.y,
        width: prediction.width,
        height: prediction.height,
      },
      suggestion: this.getSuggestion(prediction.class),
    }));
  }

  getSuggestion(diseaseClass) {
    const suggestions = {
      Mastitis: 'Isolate the cow, clean udders, and consult a veterinarian for antibiotics.',
      'Foot Rot': 'Clean and disinfect the affected area, apply topical treatment, and keep the cow in a dry environment.',
      Healthy: 'Continue regular care and monitoring.',
    };
    return suggestions[diseaseClass] || 'Consult a veterinarian for further diagnosis.';
  }
}

export default new CowDiseaseDetector();