import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    AppState,
    Linking,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import api from '../config/api';
import appConfig from '../../app.json';
import { BORDER_RADIUS, COLORS, FONT_SIZES, SHADOWS, SPACING } from '../constants/theme';

const DEFAULT_APK_URL =
    'https://github.com/danielherrera99/jufra-mobile/releases/latest/download/Jufra-Pomalca.apk';
const DISMISS_STORAGE_KEY = 'jufra_update_dismissed';
const DISMISS_DURATION_MS = 24 * 60 * 60 * 1000; // 24 horas
const CHECK_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutos entre chequeos en primer plano

/**
 * Convierte una cadena de versión (ej. "v1.2.0" o "1.2") en [major, minor, patch].
 */
function parseSemver(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^[vV]/, '').split(/[-+]/)[0];
    if (!/^\d+(\.\d+){0,2}$/.test(cleaned)) return null;
    const parts = cleaned.split('.').map((n) => Number.parseInt(n, 10));
    while (parts.length < 3) parts.push(0);
    return parts;
}

/**
 * Retorna true solo si remoteVersion es estrictamente mayor que localVersion.
 */
function isNewerVersion(remoteVersion, localVersion) {
    const remote = parseSemver(remoteVersion);
    const local = parseSemver(localVersion);
    if (!remote || !local) return false;

    for (let i = 0; i < 3; i += 1) {
        if (remote[i] > local[i]) return true;
        if (remote[i] < local[i]) return false;
    }
    return false;
}

function formatVersionLabel(raw) {
    const clean = String(raw || '').trim().replace(/^[vV]/, '');
    return clean ? `v${clean}` : '';
}

export default function UpdateChecker() {
    const [visible, setVisible] = useState(false);
    const [updateInfo, setUpdateInfo] = useState(null);
    const lastCheckRef = useRef(0);
    const isCheckingRef = useRef(false);

    useEffect(() => {
        let isMounted = true;

        const checkForUpdate = async (force = false) => {
            const now = Date.now();
            if (isCheckingRef.current) return;
            if (!force && now - lastCheckRef.current < CHECK_COOLDOWN_MS) return;

            isCheckingRef.current = true;
            lastCheckRef.current = now;

            try {
                const installedVersion =
                    Constants.expoConfig?.version ||
                    Constants.manifest2?.extra?.expoClient?.version ||
                    appConfig?.expo?.version ||
                    '1.0.0';

                const res = await api.get('/web-config', { timeout: 10000 });
                if (!isMounted) return;

                const webCfg = res?.data?.data || {};
                const remoteVersion = String(webCfg.appVersion || '').trim();

                if (!remoteVersion || !isNewerVersion(remoteVersion, installedVersion)) {
                    return;
                }

                // Verificar si el usuario pospuso esta misma versión recientemente
                try {
                    const rawDismissed = await AsyncStorage.getItem(DISMISS_STORAGE_KEY);
                    if (rawDismissed) {
                        const parsed = JSON.parse(rawDismissed);
                        const sameVersion =
                            formatVersionLabel(parsed?.version) === formatVersionLabel(remoteVersion);
                        const withinCooldown =
                            typeof parsed?.timestamp === 'number' &&
                            Date.now() - parsed.timestamp < DISMISS_DURATION_MS;
                        if (sameVersion && withinCooldown) {
                            return;
                        }
                    }
                } catch {
                    // Ignorar error leyendo preferencia local
                }

                if (!isMounted) return;

                const candidateUrl = String(webCfg.appApkUrl || '').trim();
                const safeUrl = /^https?:\/\//i.test(candidateUrl) ? candidateUrl : DEFAULT_APK_URL;

                setUpdateInfo({
                    installedVersion: formatVersionLabel(installedVersion),
                    remoteVersion: formatVersionLabel(remoteVersion),
                    url: safeUrl,
                });
                setVisible(true);
            } catch {
                // Chequeo silencioso: no interrumpir si no hay conexión o el servidor tarda
            } finally {
                isCheckingRef.current = false;
            }
        };

        const timerId = setTimeout(() => {
            checkForUpdate(true);
        }, 0);

        const subscription = AppState.addEventListener('change', (nextState) => {
            if (nextState === 'active') {
                checkForUpdate(false);
            }
        });

        return () => {
            isMounted = false;
            clearTimeout(timerId);
            subscription.remove();
        };
    }, []);

    const handleLater = async () => {
        setVisible(false);
        if (!updateInfo?.remoteVersion) return;
        try {
            await AsyncStorage.setItem(
                DISMISS_STORAGE_KEY,
                JSON.stringify({
                    version: updateInfo.remoteVersion,
                    timestamp: Date.now(),
                })
            );
        } catch {
            // Ignorar error guardando preferencia
        }
    };

    const handleDownload = async () => {
        const targetUrl = updateInfo?.url || DEFAULT_APK_URL;
        try {
            const supported = await Linking.canOpenURL(targetUrl);
            if (!supported) {
                Alert.alert(
                    'No se pudo abrir el enlace',
                    'Intenta descargar la actualización directamente desde la web de JUFRA Pomalca.'
                );
                return;
            }
            setVisible(false);
            await Linking.openURL(targetUrl);
        } catch {
            Alert.alert(
                'Error al abrir descarga',
                'Intenta nuevamente o descarga el APK desde el portal web.'
            );
        }
    };

    if (!visible || !updateInfo) return null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={handleLater}
        >
            <View style={styles.backdrop}>
                <View style={styles.card}>
                    <View style={styles.topAccent} />

                    <View style={styles.body}>
                        <View style={styles.iconCircle}>
                            <Ionicons name="cloud-download-outline" size={30} color="#C2410C" />
                        </View>

                        <Text style={styles.eyebrow}>ACTUALIZACIÓN DISPONIBLE</Text>
                        <Text style={styles.title}>Nueva versión de JUFRA APP</Text>

                        <View style={styles.versionRow}>
                            <View style={styles.versionPillOld}>
                                <Text style={styles.versionOldLabel}>Tu versión</Text>
                                <Text style={styles.versionOldText}>{updateInfo.installedVersion}</Text>
                            </View>
                            <Ionicons name="arrow-forward" size={18} color="#9A4600" />
                            <View style={styles.versionPillNew}>
                                <Text style={styles.versionNewLabel}>Nueva</Text>
                                <Text style={styles.versionNewText}>{updateInfo.remoteVersion}</Text>
                            </View>
                        </View>

                        <Text style={styles.description}>
                            Hay mejoras listas para tu fraternidad. Al descargar e instalar el nuevo APK,
                            Android actualizará la app conservando tu sesión y tus datos.
                        </Text>

                        <TouchableOpacity
                            style={styles.downloadBtn}
                            activeOpacity={0.85}
                            onPress={handleDownload}
                        >
                            <Ionicons name="download-outline" size={19} color={COLORS.white} />
                            <Text style={styles.downloadBtnText}>Descargar actualización</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.laterBtn}
                            activeOpacity={0.75}
                            onPress={handleLater}
                        >
                            <Text style={styles.laterBtnText}>Más tarde</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(27, 20, 15, 0.62)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.lg,
    },
    card: {
        width: '100%',
        maxWidth: 360,
        backgroundColor: '#FAF7F2',
        borderRadius: BORDER_RADIUS.xl,
        borderWidth: 1,
        borderColor: '#E7DDD2',
        overflow: 'hidden',
        ...SHADOWS.large,
    },
    topAccent: {
        height: 5,
        backgroundColor: '#C2410C',
        width: '100%',
    },
    body: {
        padding: SPACING.lg,
        alignItems: 'center',
    },
    iconCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: '#FFF3E8',
        borderWidth: 1,
        borderColor: '#F3D2B8',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    eyebrow: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        color: '#C2410C',
        marginBottom: 4,
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: '800',
        color: '#1C120C',
        textAlign: 'center',
        marginBottom: SPACING.md,
    },
    versionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        marginBottom: SPACING.md,
        width: '100%',
    },
    versionPillOld: {
        backgroundColor: '#EFE8DF',
        borderRadius: BORDER_RADIUS.md,
        paddingVertical: 6,
        paddingHorizontal: 14,
        alignItems: 'center',
    },
    versionOldLabel: {
        fontSize: 10,
        fontWeight: '600',
        color: '#7C6557',
    },
    versionOldText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: '700',
        color: '#4A392F',
    },
    versionPillNew: {
        backgroundColor: '#FFF0E5',
        borderWidth: 1,
        borderColor: '#F5C4A0',
        borderRadius: BORDER_RADIUS.md,
        paddingVertical: 6,
        paddingHorizontal: 14,
        alignItems: 'center',
    },
    versionNewLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: '#C2410C',
    },
    versionNewText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: '800',
        color: '#9A3412',
    },
    description: {
        fontSize: FONT_SIZES.sm,
        color: '#5A4A40',
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: SPACING.lg,
    },
    downloadBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#C2410C',
        width: '100%',
        paddingVertical: 14,
        borderRadius: BORDER_RADIUS.lg,
        marginBottom: SPACING.sm,
    },
    downloadBtnText: {
        color: COLORS.white,
        fontSize: FONT_SIZES.md,
        fontWeight: '700',
    },
    laterBtn: {
        width: '100%',
        paddingVertical: 10,
        alignItems: 'center',
    },
    laterBtnText: {
        color: '#7C6557',
        fontSize: FONT_SIZES.sm,
        fontWeight: '600',
    },
});
