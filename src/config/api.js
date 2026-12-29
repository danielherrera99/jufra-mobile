import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Función para obtener la URL base
const getBaseUrl = () => {
    // Usar variable de entorno si existe, de lo contrario usar producción por defecto
    return process.env.EXPO_PUBLIC_API_URL || 'https://jufra-backend.vercel.app/api';
};

export const API_URL = getBaseUrl();

// Crear instancia de axios
const api = axios.create({
    baseURL: API_URL,
    timeout: 60000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Interceptor para agregar token y fraternidadId a las peticiones
api.interceptors.request.use(
    async (config) => {
        const token = await AsyncStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        
        // Inyectar fraternidadId activa si está guardada y no viene en los params
        const fraternidadId = await AsyncStorage.getItem('fraternidad_id');
        if (fraternidadId && fraternidadId !== 'all-peru' && fraternidadId !== 'all' && !config.params?.fraternidadId) {
            config.params = {
                ...config.params,
                fraternidadId: fraternidadId
            };
        }
        
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
    unauthorizedHandler = typeof handler === 'function' ? handler : null;
};

// Interceptor para manejar errores de respuesta
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const reqUrl = String(error?.config?.url || '');
        const isAuthPublicCall =
            reqUrl.includes('/auth/login') ||
            reqUrl.includes('/auth/registro') ||
            reqUrl.includes('/auth/recuperar-password') ||
            reqUrl.includes('/auth/verificar-codigo') ||
            reqUrl.includes('/auth/reset-password');

        if (error.response?.status === 401 && !isAuthPublicCall) {
            // Token inválido, expirado o cuenta revocada
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('usuario');
            await AsyncStorage.removeItem('recordarSesion');
            await AsyncStorage.removeItem('fraternidad_id');
            await AsyncStorage.removeItem('lastActivityAt');
            if (unauthorizedHandler) {
                unauthorizedHandler();
            }
        }
        return Promise.reject(error);
    }
);

export default api;
