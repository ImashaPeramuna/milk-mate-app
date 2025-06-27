import axios from 'axios';
import Constants from 'expo-constants';

// Mock sample data for disease detection (used if Roboflow API is not available)
const SAMPLE_DISEASES = [
  {
    class: 'lumpy',
    confidence: 0.92,
    suggestion: 'Isolate the cow and consult a veterinarian for lumpy skin disease treatment, possibly vaccination.',
  },
  {
    class: 'healthy',
    confidence: 0.85,
    suggestion: 'Continue regular care and monitoring.',
  },
  {
    class: 'Dermatitis',
    confidence: 0.78,
    suggestion: 'Clean the affected area, apply topical treatment, and consult a veterinarian.',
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
      : 'https://detect.roboflow.com/cow-disease-model/1';
  }

  async detectDiseases(imageUri) {
    try {
      if (!imageUri) {
        throw new Error('No image URI provided');
      }

      // Log API configuration
      console.log('API Configuration:', {
        apiKey: this.apiKey,
        apiUrl: this.apiUrl,
        imageUri,
      });

      // Return mock data if no API key is set
      if (this.apiKey === 'mock-api-key') {
        console.warn('Using mock data due to missing API key');
        const randomIndex = Math.floor(Math.random() * SAMPLE_DISEASES.length);
        return [SAMPLE_DISEASES[randomIndex]];
      }

      const response = await fetch(imageUri);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      if (!blob.size) {
        throw new Error('Image blob is empty');
      }

      const base64 = await this.blobToBase64(blob);
      const base64Data = base64.split(',')[1];
      if (!base64Data) {
        throw new Error('Failed to convert image to base64');
      }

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

      console.log('Roboflow API Response:', JSON.stringify(result.data, null, 2));

      const processedResults = this.processPredictions(result.data);
      if (processedResults.length === 0) {
        console.warn('No predictions processed from API response');
      }

      return processedResults;
    } catch (error) {
      console.error('Error in detectDiseases:', error.message, error.stack);
      throw error;
    }
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read blob as base64'));
      reader.readAsDataURL(blob);
    });
  }

  processPredictions(data) {
    // Handle single object response
    if (!data || !data.predictions || !data.predicted_classes) {
      console.warn('Unexpected response format:', JSON.stringify(data, null, 2));
      return [];
    }

    const { predicted_classes, predictions } = data;

    // Find the class with the highest confidence among predicted_classes
    let topPrediction = null;
    let maxConfidence = 0;

    for (const className of predicted_classes) {
      const confidence = predictions[className]?.confidence || 0;
      if (confidence > maxConfidence) {
        maxConfidence = confidence;
        topPrediction = {
          class: className,
          confidence,
          suggestion: this.getSuggestion(className),
        };
      }
    }

    if (!topPrediction) {
      console.warn('No valid predictions found in predicted_classes');
      return [];
    }

    return [topPrediction];
  }

  getSuggestion(diseaseClass) {
    const suggestions = {
      lumpy: 'Isolate the cow and consult a veterinarian for lumpy skin disease treatment, possibly vaccination.',
      skin: 'Examine for skin-related issues and consult a veterinarian for appropriate treatment.',
      healthy: 'Continue regular care and monitoring.',
      Dermatitis: 'Clean the affected area, apply topical treatment, and consult a veterinarian.',
      Ecthym: 'Consult a veterinarian for antiviral or supportive treatment.',
      Contagious: 'Isolate the cow and seek immediate veterinary advice for contagious disease management.',
      Respiratory: 'Ensure proper ventilation and consult a veterinarian for respiratory disease treatment.',
      Disease: 'Consult a veterinarian for further diagnosis and treatment.',
      '(BRD)': 'Consult a veterinarian for bovine respiratory disease treatment.',
      Bovine: 'General bovine issue detected; consult a veterinarian for specific diagnosis.',
    };
    return suggestions[diseaseClass] || 'Consult a veterinarian for further diagnosis.';
  }
}

export default new CowDiseaseDetector();