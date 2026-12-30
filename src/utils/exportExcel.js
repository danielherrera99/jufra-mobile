import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { API_URL } from '../config/api';

/**
 * Descarga un archivo .xlsx autenticado desde el backend y abre el diálogo nativo para compartir.
 */
export async function downloadAndShareExcel({
    endpointPath,
    fileName = 'Reporte_JUFRA.xlsx',
    dialogTitle = 'Compartir reporte Excel',
    params = {},
}) {
    const token = await AsyncStorage.getItem('token');
    if (!token) {
        Alert.alert('Sesión requerida', 'Vuelve a iniciar sesión para exportar el archivo.');
        return false;
    }

    const searchParams = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
            searchParams.append(key, String(val));
        }
    });

    if (!searchParams.has('fraternidadId')) {
        const fraternidadId = await AsyncStorage.getItem('fraternidad_id');
        if (fraternidadId && fraternidadId !== 'all-peru' && fraternidadId !== 'all') {
            searchParams.append('fraternidadId', fraternidadId);
        }
    }

    const qs = searchParams.toString();
    const fullUrl = `${API_URL}${endpointPath}${qs ? `?${qs}` : ''}`;

    if (Platform.OS === 'web') {
        const resp = await fetch(fullUrl, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) {
            throw new Error(`No se pudo descargar el reporte (${resp.status}).`);
        }
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(url);
        return true;
    }

    const directory = LegacyFileSystem.documentDirectory || LegacyFileSystem.cacheDirectory;
    if (!directory) {
        throw new Error('No se encontró almacenamiento temporal disponible.');
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const localUri = `${directory}${Date.now()}_${safeName}`;

    const result = await LegacyFileSystem.downloadAsync(fullUrl, localUri, {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (result.status !== 200) {
        throw new Error(`El servidor respondió con estado ${result.status}.`);
    }

    if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            dialogTitle,
            UTI: 'com.microsoft.excel.xlsx',
        });
        return true;
    }

    Alert.alert('Archivo descargado', `Guardado en: ${result.uri}`);
    return true;
}
