import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// For Android Emulator, 10.0.2.2 points to 127.0.0.1 on the host machine.
// For iOS Simulator, localhost is used.
// If using a real device, replace with your local IP address (e.g., 192.168.x.x)
const BASE_URL = Platform.OS === 'android' ? 'https://nukkd.rehabiphy.com/api' : 'https://nukkd.rehabiphy.com/api';

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // Ignore AsyncStorage error
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default apiClient;
