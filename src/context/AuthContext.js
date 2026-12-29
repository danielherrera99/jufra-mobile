import React, { createContext, useState, useContext, useEffect, useRef, useCallback } from 'react';
import { View, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setUnauthorizedHandler } from '../config/api';
import { registerForPushNotificationsAsync } from '../utils/notifications';

const AuthContext = createContext({});

const INACTIVITY_TIME = 15 * 60 * 1000; // 15 minutos sin actividad
const LAST_ACTIVITY_KEY = 'lastActivityAt';
const ACTIVITY_PERSIST_THROTTLE_MS = 30 * 1000;

export const AuthProvider = ({ children }) => {
    const [usuario, setUsuario] = useState(null);
    const [token, setToken] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);

    // Timer y referencias para inactividad (persistido en AsyncStorage)
    const timerRef = useRef(null);
    const appState = useRef(AppState.currentState);
    const lastActiveTime = useRef(0);
    const lastPersistTime = useRef(0);
    const tokenRef = useRef(null);

    const logout = useCallback(async () => {
        try {
            if (timerRef.current) clearTimeout(timerRef.current);
            tokenRef.current = null;
            // Limpiar AsyncStorage
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('usuario');
            await AsyncStorage.removeItem('recordarSesion');
            await AsyncStorage.removeItem('fraternidad_id');
            await AsyncStorage.removeItem(LAST_ACTIVITY_KEY);

            // Limpiar estado
            setToken(null);
            setUsuario(null);
        } catch (err) {
            console.error('Error al cerrar sesión:', err);
        }
    }, []);

    const persistActivity = useCallback((timestamp, force = false) => {
        if (!tokenRef.current) return;
        if (!force && timestamp - lastPersistTime.current < ACTIVITY_PERSIST_THROTTLE_MS) {
            return;
        }
        lastPersistTime.current = timestamp;
        AsyncStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp)).catch(() => {});
    }, []);

    const resetTimer = useCallback((forcePersist = false) => {
        const now = Date.now();
        lastActiveTime.current = now;
        if (timerRef.current) clearTimeout(timerRef.current);
        if (tokenRef.current) {
            persistActivity(now, forcePersist);
            timerRef.current = setTimeout(() => {
                console.log("Cerrando sesión por 15 minutos de inactividad...");
                logout();
            }, INACTIVITY_TIME);
        }
    }, [logout, persistActivity]);

    useEffect(() => {
        tokenRef.current = token;
    }, [token]);

    useEffect(() => {
        tokenRef.current = token;
        if (token) {
            resetTimer(true);
        } else if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        const subscription = AppState.addEventListener('change', async (nextAppState) => {
            if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
                if (tokenRef.current) {
                    let storedTs = lastActiveTime.current;
                    try {
                        const raw = await AsyncStorage.getItem(LAST_ACTIVITY_KEY);
                        if (raw && Number.isFinite(Number(raw))) {
                            storedTs = storedTs > 0 ? Math.min(storedTs, Number(raw)) : Number(raw);
                        }
                    } catch {
                        // Usar último timestamp en memoria
                    }
                    const timeElapsed = storedTs > 0 ? Date.now() - storedTs : 0;
                    if (timeElapsed >= INACTIVITY_TIME) {
                        console.log("Cerrando sesión por 15 minutos de inactividad al regresar...");
                        logout();
                    } else {
                        resetTimer(true);
                    }
                }
            } else if (nextAppState.match(/inactive|background/)) {
                const now = Date.now();
                lastActiveTime.current = now;
                persistActivity(now, true);
            }
            appState.current = nextAppState;
        });

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            subscription.remove();
        };
    }, [token, resetTimer, persistActivity, logout]);

    const cargarUsuario = useCallback(async () => {
        try {
            const tokenGuardado = await AsyncStorage.getItem('token');
            const usuarioGuardado = await AsyncStorage.getItem('usuario');
            const lastActivityRaw = await AsyncStorage.getItem(LAST_ACTIVITY_KEY);

            if (tokenGuardado && usuarioGuardado) {
                const lastTs = Number(lastActivityRaw);
                if (lastActivityRaw && Number.isFinite(lastTs) && Date.now() - lastTs >= INACTIVITY_TIME) {
                    await AsyncStorage.multiRemove([
                        'token',
                        'usuario',
                        'recordarSesion',
                        'fraternidad_id',
                        LAST_ACTIVITY_KEY
                    ]);
                    return;
                }

                const now = Date.now();
                lastActiveTime.current = now;
                lastPersistTime.current = now;
                await AsyncStorage.setItem(LAST_ACTIVITY_KEY, String(now));

                const userObj = JSON.parse(usuarioGuardado);
                tokenRef.current = tokenGuardado;
                setToken(tokenGuardado);
                setUsuario(userObj);
                if (userObj.fraternidadId) {
                    await AsyncStorage.setItem('fraternidad_id', userObj.fraternidadId);
                }

                // Revalidar token y rol activo contra el servidor
                api.get('/auth/perfil').then(async (res) => {
                    if (res.data?.success && res.data?.usuario) {
                        const freshUser = res.data.usuario;
                        await AsyncStorage.setItem('usuario', JSON.stringify(freshUser));
                        setUsuario(freshUser);
                    }
                }).catch(() => {});

                // Validate and update push token on startup silently
                registerForPushNotificationsAsync().then(pushToken => {
                    if (pushToken) {
                        api.put('/auth/perfil', { expoPushToken: pushToken }, {
                            headers: { Authorization: `Bearer ${tokenGuardado}` }
                        }).catch(e => console.log('Error updating push token on startup:', e));
                    }
                });
            }
        } catch (err) {
            console.error('Error al cargar usuario:', err);
        } finally {
            setCargando(false);
        }
    }, []);

    // Cargar usuario al iniciar la app y registrar handler global de 401
    useEffect(() => {
        setUnauthorizedHandler(() => {
            if (timerRef.current) clearTimeout(timerRef.current);
            tokenRef.current = null;
            setToken(null);
            setUsuario(null);
        });
        const timerId = setTimeout(() => {
            cargarUsuario();
        }, 0);
        return () => {
            clearTimeout(timerId);
            setUnauthorizedHandler(null);
        };
    }, [cargarUsuario]);

    const login = async (username, password, rememberMe = false) => {
        try {
            setError(null);
            const response = await api.post('/auth/login', { username, password });

            if (response.data.success) {
                const { token: newToken, usuario: loggedUser } = response.data;
                const now = Date.now();
                lastActiveTime.current = now;
                lastPersistTime.current = now;

                // Guardar en AsyncStorage
                await AsyncStorage.setItem('token', newToken);
                await AsyncStorage.setItem('usuario', JSON.stringify(loggedUser));
                await AsyncStorage.setItem(LAST_ACTIVITY_KEY, String(now));
                if (loggedUser.fraternidadId) {
                    await AsyncStorage.setItem('fraternidad_id', loggedUser.fraternidadId);
                }
                if (rememberMe) {
                    await AsyncStorage.setItem('recordarSesion', 'true');
                } else {
                    await AsyncStorage.removeItem('recordarSesion');
                }

                // Actualizar estado
                tokenRef.current = newToken;
                setToken(newToken);
                setUsuario(loggedUser);

                // Setup push notifications
                const pushToken = await registerForPushNotificationsAsync();
                if (pushToken) {
                    try {
                        await api.put('/auth/perfil', { expoPushToken: pushToken }, {
                            headers: { Authorization: `Bearer ${newToken}` }
                        });
                    } catch (e) {
                        console.log('Error saving push token on login:', e);
                    }
                }

                return { success: true };
            }
        } catch (err) {
            const mensaje = err.response?.data?.message || 'Error al iniciar sesión';
            setError(mensaje);
            return { success: false, message: mensaje };
        }
    };

    const registro = async (datos) => {
        try {
            setError(null);
            const response = await api.post('/auth/registro', datos);

            if (response.data.success) {
                // Ya no hacemos login automático
                return { success: true, message: response.data.message };
            }
        } catch (err) {
            const mensaje = err.response?.data?.message || 'Error al registrarse';
            setError(mensaje);
            return { success: false, message: mensaje };
        }
    };

    const actualizarUsuario = async (datosActualizados) => {
        try {
            const usuarioActualizado = { ...usuario, ...datosActualizados };
            await AsyncStorage.setItem('usuario', JSON.stringify(usuarioActualizado));
            if (usuarioActualizado.fraternidadId) {
                await AsyncStorage.setItem('fraternidad_id', usuarioActualizado.fraternidadId);
            }
            setUsuario(usuarioActualizado);
        } catch (error) {
            console.error('Error al actualizar usuario:', error);
        }
    };

    const [modoConsejo, setModoConsejo] = useState(true);

    const esSuperAdmin = usuario && (
        usuario.isSuperAdmin ||
        usuario.rol === 'superadmin' ||
        usuario.rol === 'admin_nacional'
    );

    const esConsejoReal = usuario && (
        usuario.rol === 'superadmin' ||
        usuario.rol === 'admin_nacional' ||
        usuario.rol === 'admin' ||
        usuario.rol === 'consejo' ||
        ['coordinador', 'vice-coordinador', 'secretario', 'tesorero', 'formador', 'animador'].includes(usuario.cargo)
    );

    const esConsejoActivo = (esConsejoReal && modoConsejo) || esSuperAdmin;

    const toggleModoConsejo = () => {
        setModoConsejo(prev => !prev);
    };

    const value = {
        usuario,
        token,
        cargando,
        error,
        login,
        registro,
        logout,
        actualizarUsuario,
        estaAutenticado: !!token,
        esSuperAdmin,
        esConsejoReal,
        esConsejoActivo,
        modoConsejo,
        toggleModoConsejo
    };

    return (
        <AuthContext.Provider value={value}>
            <View
                style={{ flex: 1 }}
                onStartShouldSetResponderCapture={() => {
                    resetTimer(false);
                    return false;
                }}
                onMoveShouldSetResponderCapture={() => {
                    resetTimer(false);
                    return false;
                }}
            >
                {children}
            </View>
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth debe usarse dentro de AuthProvider');
    }
    return context;
};

export default AuthContext;
