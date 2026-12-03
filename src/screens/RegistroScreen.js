import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Alert,
    TouchableOpacity,
    Linking,
    Modal,
    FlatList,
    TextInput,
    ActivityIndicator
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../context/AuthContext';
import api from '../config/api';
import Button from '../components/Button';
import Input from '../components/Input';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants/theme';

const POMALCA_ID = '00000000-6a0f-b53a-d327-e42a6db2faf7';

const formatDateYMD = (dateObj) => {
    if (!dateObj) return undefined;
    if (typeof dateObj === 'string') return dateObj.slice(0, 10);
    if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return undefined;
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const parseDateYMD = (str) => {
    if (!str) return new Date(2005, 0, 1);
    const match = String(str).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
        return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? new Date(2005, 0, 1) : parsed;
};

const RegistroScreen = ({ navigation }) => {
    const { registro } = useAuth();
    const [formData, setFormData] = useState({
        dni: '',
        nombre: '',
        apellidoPaterno: '',
        apellidoMaterno: '',
        email: '',
        telefono: '',
        fechaNacimiento: new Date(2005, 0, 1),
        username: '',
        password: '',
        confirmarPassword: ''
    });
    const [dniStatus, setDniStatus] = useState('idle'); // 'idle' | 'searching' | 'found' | 'not_found' | 'already_has_account'
    const [dniShowContactEdit, setDniShowContactEdit] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    // Fraternidades
    const [fraternidades, setFraternidades] = useState([]);
    const [selectedFrat, setSelectedFrat] = useState({
        id: POMALCA_ID,
        nombre: 'JUFRA Pomalca',
        departamento: 'Lambayeque'
    });
    const [showFratModal, setShowFratModal] = useState(false);
    const [filtroFrat, setFiltroFrat] = useState('');

    useEffect(() => {
        const cargarFraternidades = async () => {
            try {
                const res = await api.get('/fraternidades');
                if (res.data?.data && Array.isArray(res.data.data)) {
                    setFraternidades(res.data.data);
                    const pomalca = res.data.data.find(
                        f => f.id === POMALCA_ID || f.nombre?.toLowerCase().includes('pomalca')
                    );
                    if (pomalca) setSelectedFrat(pomalca);
                }
            } catch (e) {
                console.log('Error al cargar fraternidades:', e);
            }
        };
        cargarFraternidades();
    }, []);

    const handleChange = (campo, valor) => {
        if (campo === 'dni') {
            setDniStatus('idle');
            setDniShowContactEdit(false);
        }
        setFormData(prev => ({ ...prev, [campo]: valor }));
        if (errors[campo]) {
            setErrors(prev => ({ ...prev, [campo]: null }));
        }
    };

    const onChangeDate = (event, selectedDate) => {
        const currentDate = selectedDate || formData.fechaNacimiento;
        setShowDatePicker(Platform.OS === 'ios');
        setFormData(prev => ({ ...prev, fechaNacimiento: currentDate }));
    };

    const handleLookupDni = async () => {
        const clean = String(formData.dni || '').replace(/\s+/g, '').trim();
        if (!clean || clean.length < 6) {
            setErrors(prev => ({ ...prev, dni: 'Ingresa un DNI válido (mínimo 6 caracteres).' }));
            return;
        }

        setErrors({});
        setDniStatus('searching');
        try {
            const res = await api.get(`/historial-hermanos/buscar-dni/${encodeURIComponent(clean)}`);
            if (res.data?.encontrado) {
                if (res.data.tieneCuenta) {
                    setDniStatus('already_has_account');
                    return;
                }
                const d = res.data.datos || {};
                setFormData(prev => ({
                    ...prev,
                    dni: clean,
                    nombre: d.nombres || '',
                    apellidoPaterno: d.apellidoPaterno || '',
                    apellidoMaterno: d.apellidoMaterno || '',
                    email: d.email || '',
                    telefono: d.telefono || '',
                    fechaNacimiento: d.fechaNacimiento ? parseDateYMD(d.fechaNacimiento) : prev.fechaNacimiento
                }));
                if (d.fraternidadId && fraternidades.length > 0) {
                    const matchedFrat = fraternidades.find(f => f.id === d.fraternidadId);
                    if (matchedFrat) setSelectedFrat(matchedFrat);
                }
                setDniShowContactEdit(false);
                setDniStatus('found');
            } else {
                setDniStatus('not_found');
            }
        } catch (err) {
            console.error('Error consultando DNI:', err);
            setDniStatus('not_found');
        }
    };

    const validarFormulario = () => {
        const nuevosErrores = {};
        const cleanDniVal = String(formData.dni || '').replace(/\s+/g, '').trim();

        if (!cleanDniVal || cleanDniVal.length < 6) {
            nuevosErrores.dni = 'El DNI es requerido (mínimo 6 caracteres)';
        }

        if (dniStatus === 'already_has_account') {
            nuevosErrores.dni = 'Este DNI ya tiene una cuenta registrada';
        }

        if (dniStatus !== 'found') {
            if (!formData.nombre.trim()) {
                nuevosErrores.nombre = 'Los nombres son requeridos';
            }
            if (!formData.apellidoPaterno.trim()) {
                nuevosErrores.apellidoPaterno = 'El apellido paterno es requerido';
            }
            if (!formData.email.trim()) {
                nuevosErrores.email = 'El correo es requerido para recuperar tu contraseña';
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
                nuevosErrores.email = 'Ingresa un correo electrónico válido';
            }
            if (!formData.telefono || !formData.telefono.trim()) {
                nuevosErrores.telefono = 'El teléfono es requerido';
            }
        } else if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
            nuevosErrores.email = 'Ingresa un correo electrónico válido';
        }

        if (!formData.username.trim()) {
            nuevosErrores.username = 'El usuario es requerido';
        } else if (formData.username.trim().length < 4) {
            nuevosErrores.username = 'El usuario debe tener al menos 4 caracteres';
        }

        if (!formData.password) {
            nuevosErrores.password = 'La contraseña es requerida';
        } else if (formData.password.length < 6) {
            nuevosErrores.password = 'La contraseña debe tener al menos 6 caracteres';
        }

        if (formData.password !== formData.confirmarPassword) {
            nuevosErrores.confirmarPassword = 'Las contraseñas no coinciden';
        }

        setErrors(nuevosErrores);
        return Object.keys(nuevosErrores).length === 0;
    };

    const handleRegistro = async () => {
        if (dniStatus === 'idle') {
            await handleLookupDni();
            return;
        }
        if (!validarFormulario()) return;

        setLoading(true);
        const cleanDniVal = String(formData.dni || '').replace(/\s+/g, '').trim();
        const payload = {
            dni: cleanDniVal,
            nombre: formData.nombre.trim(),
            apellidoPaterno: formData.apellidoPaterno.trim(),
            apellidoMaterno: formData.apellidoMaterno.trim(),
            email: formData.email.trim() || undefined,
            telefono: formData.telefono.trim() || undefined,
            fechaNacimiento: formatDateYMD(formData.fechaNacimiento),
            fraternidadId: selectedFrat?.id || POMALCA_ID,
            username: formData.username.trim(),
            password: formData.password
        };

        const resultado = await registro(payload);
        setLoading(false);

        if (!resultado.success) {
            Alert.alert('Error', resultado.message || 'Error al registrarse');
        } else {
            Alert.alert(
                'Solicitud Enviada',
                resultado.message || 'Tu cuenta está pendiente de aprobación por el Consejo.',
                [{ text: 'Entendido', onPress: () => navigation.navigate('Login') }]
            );
        }
    };

    const handleWhatsAppHelp = () => {
        const message = 'Hola hermano, tengo un problema en la App, por favor me ayudas';
        const url = `whatsapp://send?phone=51981574685&text=${encodeURIComponent(message)}`;

        Linking.canOpenURL(url).then(supported => {
            if (supported) {
                Linking.openURL(url);
            } else {
                Linking.openURL(`https://wa.me/51981574685?text=${encodeURIComponent(message)}`);
            }
        });
    };

    const showDetailsForm = dniStatus === 'not_found';
    const showCredentials = dniStatus === 'found' || dniStatus === 'not_found';

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.container}
        >
            <StatusBar style="light" />
            <LinearGradient
                colors={[COLORS.tertiary, COLORS.primary, COLORS.accent]}
                style={styles.gradient}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={styles.title}>Crear Cuenta</Text>
                        <Text style={styles.subtitle}>Únete a la fraternidad JUFRA</Text>
                    </View>

                    {/* Formulario */}
                    <View style={styles.formContainer}>
                        {/* Paso 1: Búsqueda por DNI */}
                        <Text style={styles.sectionTitle}>1. Identificación por DNI</Text>
                        <View style={styles.divider} />

                        <Text style={styles.dniHint}>
                            Ingresa tu DNI o documento de identidad para verificar si ya estás en el padrón de tu fraternidad.
                        </Text>

                        <View style={styles.dniRow}>
                            <View style={{ flex: 1 }}>
                                <Input
                                    label="DNI / Documento"
                                    value={formData.dni}
                                    onChangeText={(valor) => handleChange('dni', valor)}
                                    placeholder="Ej: 71234567"
                                    keyboardType="number-pad"
                                    error={errors.dni}
                                    icon={<Text style={styles.inputIcon}>🪪</Text>}
                                    style={{ marginBottom: 0 }}
                                />
                            </View>
                            <TouchableOpacity
                                style={[
                                    styles.lookupButton,
                                    dniStatus === 'searching' && styles.lookupButtonDisabled
                                ]}
                                onPress={handleLookupDni}
                                disabled={dniStatus === 'searching'}
                                activeOpacity={0.8}
                            >
                                {dniStatus === 'searching' ? (
                                    <ActivityIndicator color={COLORS.white} size="small" />
                                ) : (
                                    <Text style={styles.lookupButtonText}>Buscar</Text>
                                )}
                            </TouchableOpacity>
                        </View>

                        {/* Estado: Ya tiene cuenta */}
                        {dniStatus === 'already_has_account' && (
                            <View style={styles.errorBanner}>
                                <Text style={styles.errorBannerTitle}>⚠️ DNI ya registrado</Text>
                                <Text style={styles.errorBannerText}>
                                    Este DNI ya tiene una cuenta asociada en el sistema. Si olvidaste tu clave, puedes recuperarla.
                                </Text>
                                <View style={styles.bannerActionsRow}>
                                    <TouchableOpacity
                                        style={styles.bannerActionPrimary}
                                        onPress={() => navigation.navigate('Login')}
                                    >
                                        <Text style={styles.bannerActionPrimaryText}>Iniciar Sesión</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.bannerActionSecondary}
                                        onPress={() => navigation.navigate('RecuperarPassword')}
                                    >
                                        <Text style={styles.bannerActionSecondaryText}>Recuperar Clave</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* Estado: Encontrado en padrón sin cuenta */}
                        {dniStatus === 'found' && (
                            <View style={styles.foundBanner}>
                                <Text style={styles.foundBannerTitle}>✅ ¡Hola, {formData.nombre}!</Text>
                                <Text style={styles.foundBannerSubtitle}>
                                    Encontramos tus datos en el padrón oficial:
                                </Text>
                                <View style={styles.foundDetailBox}>
                                    <Text style={styles.foundDetailText}>
                                        <Text style={styles.foundDetailLabel}>Nombre completo: </Text>
                                        {formData.nombre} {formData.apellidoPaterno} {formData.apellidoMaterno}
                                    </Text>
                                    <Text style={styles.foundDetailText}>
                                        <Text style={styles.foundDetailLabel}>Fraternidad: </Text>
                                        {selectedFrat?.nombre || 'JUFRA Pomalca'}
                                    </Text>
                                    <Text style={styles.foundDetailText}>
                                        <Text style={styles.foundDetailLabel}>Correo: </Text>
                                        {formData.email || 'No registrado'}
                                    </Text>
                                    <Text style={styles.foundDetailText}>
                                        <Text style={styles.foundDetailLabel}>Teléfono: </Text>
                                        {formData.telefono || 'No registrado'}
                                    </Text>
                                </View>

                                <TouchableOpacity
                                    onPress={() => setDniShowContactEdit(prev => !prev)}
                                    style={styles.editContactToggle}
                                >
                                    <Text style={styles.editContactToggleText}>
                                        {dniShowContactEdit ? '▲ Ocultar edición de contacto' : '✏️ Corregir correo o teléfono'}
                                    </Text>
                                </TouchableOpacity>

                                {dniShowContactEdit && (
                                    <View style={{ marginTop: SPACING.sm }}>
                                        <Input
                                            label="Correo Electrónico"
                                            value={formData.email}
                                            onChangeText={(valor) => handleChange('email', valor)}
                                            placeholder="ejemplo@gmail.com"
                                            keyboardType="email-address"
                                            error={errors.email}
                                            icon={<Text style={styles.inputIcon}>📧</Text>}
                                        />
                                        <Input
                                            label="Teléfono"
                                            value={formData.telefono}
                                            onChangeText={(valor) => handleChange('telefono', valor)}
                                            placeholder="+51 999 999 999"
                                            keyboardType="phone-pad"
                                            error={errors.telefono}
                                            icon={<Text style={styles.inputIcon}>📱</Text>}
                                        />
                                    </View>
                                )}
                            </View>
                        )}

                        {/* Estado: No encontrado -> Formulario ligero */}
                        {showDetailsForm && (
                            <View style={{ marginTop: SPACING.md }}>
                                <View style={styles.infoBanner}>
                                    <Text style={styles.infoBannerText}>
                                        ℹ️ No te encontramos en el padrón previo. Completa tus datos esenciales para enviar tu solicitud:
                                    </Text>
                                </View>

                                <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>2. Datos Personales</Text>
                                <View style={styles.divider} />

                                <Input
                                    label="Nombres"
                                    value={formData.nombre}
                                    onChangeText={(valor) => handleChange('nombre', valor)}
                                    placeholder="Tus nombres"
                                    error={errors.nombre}
                                    icon={<Text style={styles.inputIcon}>👤</Text>}
                                />

                                <View style={styles.row}>
                                    <View style={styles.col}>
                                        <Input
                                            label="Apellido Paterno"
                                            value={formData.apellidoPaterno}
                                            onChangeText={(valor) => handleChange('apellidoPaterno', valor)}
                                            placeholder="Paterno"
                                            error={errors.apellidoPaterno}
                                        />
                                    </View>
                                    <View style={styles.col}>
                                        <Input
                                            label="Apellido Materno"
                                            value={formData.apellidoMaterno}
                                            onChangeText={(valor) => handleChange('apellidoMaterno', valor)}
                                            placeholder="Materno"
                                        />
                                    </View>
                                </View>

                                <Input
                                    label="Correo Electrónico"
                                    value={formData.email}
                                    onChangeText={(valor) => handleChange('email', valor)}
                                    placeholder="ejemplo@gmail.com"
                                    keyboardType="email-address"
                                    error={errors.email}
                                    icon={<Text style={styles.inputIcon}>📧</Text>}
                                />

                                <View style={styles.dateContainer}>
                                    <Text style={styles.dateLabel}>Fecha de Nacimiento</Text>
                                    <TouchableOpacity
                                        onPress={() => setShowDatePicker(true)}
                                        style={styles.dateButton}
                                    >
                                        <Text style={styles.inputIcon}>📅</Text>
                                        <Text style={styles.dateText}>
                                            {formData.fechaNacimiento.toLocaleDateString()}
                                        </Text>
                                    </TouchableOpacity>
                                    {showDatePicker && (
                                        <DateTimePicker
                                            testID="dateTimePicker"
                                            value={formData.fechaNacimiento}
                                            mode="date"
                                            display="default"
                                            onChange={onChangeDate}
                                            maximumDate={new Date()}
                                        />
                                    )}
                                </View>

                                <Input
                                    label="Teléfono"
                                    value={formData.telefono}
                                    onChangeText={(valor) => handleChange('telefono', valor)}
                                    placeholder="+51 999 999 999"
                                    keyboardType="phone-pad"
                                    error={errors.telefono}
                                    icon={<Text style={styles.inputIcon}>📱</Text>}
                                />

                                <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>Tu Fraternidad</Text>
                                <View style={styles.divider} />

                                <View style={styles.dateContainer}>
                                    <Text style={styles.dateLabel}>Selecciona tu fraternidad en Perú</Text>
                                    <TouchableOpacity
                                        onPress={() => setShowFratModal(true)}
                                        style={[styles.dateButton, { justifyContent: 'space-between' }]}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                            <Text style={styles.inputIcon}>📍</Text>
                                            <View style={{ marginLeft: 6, flex: 1 }}>
                                                <Text style={[styles.dateText, { fontWeight: 'bold', color: COLORS.primary }]}>
                                                    {selectedFrat?.nombre || 'JUFRA Pomalca'}
                                                </Text>
                                                <Text style={{ fontSize: 11, color: COLORS.darkGray, marginLeft: SPACING.sm }}>
                                                    {selectedFrat?.departamento || selectedFrat?.zona || 'Perú'}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={{ color: COLORS.primary, fontWeight: 'bold', fontSize: 13 }}>Cambiar ▼</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* Credenciales (solo tras buscar DNI) */}
                        {showCredentials && (
                            <View style={{ marginTop: SPACING.md }}>
                                <Text style={styles.sectionTitle}>
                                    {dniStatus === 'found' ? '2. Crea tus Credenciales' : '3. Información de la Cuenta'}
                                </Text>
                                <View style={styles.divider} />

                                <Input
                                    label="Usuario"
                                    value={formData.username}
                                    onChangeText={(valor) => handleChange('username', valor)}
                                    placeholder="Elige un usuario"
                                    error={errors.username}
                                    icon={<Text style={styles.inputIcon}>👤</Text>}
                                />

                                <Input
                                    label="Contraseña"
                                    value={formData.password}
                                    onChangeText={(valor) => handleChange('password', valor)}
                                    placeholder="••••••••"
                                    secureTextEntry
                                    error={errors.password}
                                    icon={<Text style={styles.inputIcon}>🔒</Text>}
                                />

                                <Input
                                    label="Confirmar Contraseña"
                                    value={formData.confirmarPassword}
                                    onChangeText={(valor) => handleChange('confirmarPassword', valor)}
                                    placeholder="••••••••"
                                    secureTextEntry
                                    error={errors.confirmarPassword}
                                    icon={<Text style={styles.inputIcon}>🔒</Text>}
                                />

                                <Button
                                    title="Registrarse"
                                    onPress={handleRegistro}
                                    loading={loading}
                                    variant="secondary"
                                    style={styles.registerButton}
                                />
                            </View>
                        )}

                        <Button
                            title="Ya tengo cuenta"
                            onPress={() => navigation.goBack()}
                            variant="outline"
                            style={styles.loginButton}
                        />

                        <View style={styles.helpDivider}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>¿Problemas con el registro?</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        <TouchableOpacity
                            style={styles.whatsappButton}
                            onPress={handleWhatsAppHelp}
                        >
                            <Text style={styles.whatsappIcon}>💬</Text>
                            <Text style={styles.whatsappText}>Ayuda por WhatsApp</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </LinearGradient>

            {/* Modal para selección de fraternidad */}
            <Modal
                visible={showFratModal}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowFratModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Selecciona tu Fraternidad 🇵🇪</Text>
                            <TouchableOpacity onPress={() => setShowFratModal(false)} style={styles.closeModalBtn}>
                                <Text style={{ fontSize: 18, fontWeight: 'bold' }}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.searchModalBox}>
                            <Text style={{ marginRight: 6 }}>🔍</Text>
                            <TextInput
                                placeholder="Buscar por ciudad o nombre..."
                                value={filtroFrat}
                                onChangeText={setFiltroFrat}
                                style={{ flex: 1, paddingVertical: 6 }}
                            />
                            {filtroFrat ? (
                                <TouchableOpacity onPress={() => setFiltroFrat('')}>
                                    <Text style={{ color: COLORS.gray, paddingHorizontal: 4 }}>✕</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>

                        <FlatList
                            data={fraternidades.filter(f => {
                                if (!filtroFrat) return true;
                                const q = filtroFrat.toLowerCase();
                                return (
                                    f.nombre?.toLowerCase().includes(q) ||
                                    f.departamento?.toLowerCase().includes(q) ||
                                    f.zona?.toLowerCase().includes(q)
                                );
                            })}
                            keyExtractor={(item) => item.id || item._id}
                            renderItem={({ item }) => {
                                const isSelected = selectedFrat?.id === item.id;
                                return (
                                    <TouchableOpacity
                                        style={[styles.fratItem, isSelected && styles.fratItemSelected]}
                                        onPress={() => {
                                            setSelectedFrat(item);
                                            setShowFratModal(false);
                                            setFiltroFrat('');
                                        }}
                                    >
                                        <Text style={{ fontSize: 20 }}>{isSelected ? '✅' : '📍'}</Text>
                                        <View style={{ marginLeft: 10, flex: 1 }}>
                                            <Text style={[styles.fratItemTitle, isSelected && { color: COLORS.primary, fontWeight: 'bold' }]}>
                                                {item.nombre}
                                            </Text>
                                            <Text style={styles.fratItemSub}>
                                                {item.departamento || 'Perú'} • {item.zona ? item.zona.replace('_', ' ').toUpperCase() : ''}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                            ListEmptyComponent={
                                <View style={{ padding: 20, alignItems: 'center' }}>
                                    <Text style={{ color: COLORS.gray }}>No se encontraron fraternidades</Text>
                                </View>
                            }
                        />
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    gradient: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        padding: SPACING.lg,
        paddingTop: SPACING.xxl,
    },
    header: {
        alignItems: 'center',
        marginBottom: SPACING.xl,
    },
    title: {
        fontSize: FONT_SIZES.xxxl,
        fontWeight: 'bold',
        color: COLORS.white,
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: FONT_SIZES.md,
        color: COLORS.ivory,
    },
    formContainer: {
        backgroundColor: COLORS.white,
        borderRadius: BORDER_RADIUS.xl,
        padding: SPACING.lg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 16,
        elevation: 8,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.primary,
        marginBottom: SPACING.xs,
    },
    divider: {
        height: 1,
        backgroundColor: COLORS.lightGray,
        marginBottom: SPACING.md,
    },
    dniHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.gray,
        marginBottom: SPACING.sm,
        lineHeight: 18,
    },
    dniRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: SPACING.sm,
        marginBottom: SPACING.md,
    },
    lookupButton: {
        backgroundColor: COLORS.primary,
        height: 50,
        paddingHorizontal: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    lookupButtonDisabled: {
        opacity: 0.7,
    },
    lookupButtonText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.sm,
    },
    errorBanner: {
        backgroundColor: '#FEF2F2',
        borderWidth: 1,
        borderColor: '#FECACA',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
    },
    errorBannerTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: 'bold',
        color: '#991B1B',
        marginBottom: 4,
    },
    errorBannerText: {
        fontSize: FONT_SIZES.xs,
        color: '#7F1D1D',
        lineHeight: 18,
        marginBottom: SPACING.sm,
    },
    bannerActionsRow: {
        flexDirection: 'row',
        gap: SPACING.sm,
    },
    bannerActionPrimary: {
        backgroundColor: '#991B1B',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: BORDER_RADIUS.sm,
    },
    bannerActionPrimaryText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.xs,
    },
    bannerActionSecondary: {
        borderWidth: 1,
        borderColor: '#991B1B',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: BORDER_RADIUS.sm,
    },
    bannerActionSecondaryText: {
        color: '#991B1B',
        fontWeight: 'bold',
        fontSize: FONT_SIZES.xs,
    },
    foundBanner: {
        backgroundColor: '#F0FDF4',
        borderWidth: 1,
        borderColor: '#BBF7D0',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
    },
    foundBannerTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: 'bold',
        color: '#166534',
    },
    foundBannerSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: '#15803D',
        marginTop: 2,
        marginBottom: SPACING.sm,
    },
    foundDetailBox: {
        backgroundColor: COLORS.white,
        borderRadius: BORDER_RADIUS.sm,
        padding: SPACING.sm,
        borderWidth: 1,
        borderColor: '#DCFCE7',
    },
    foundDetailText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.darkGray,
        marginBottom: 3,
    },
    foundDetailLabel: {
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    editContactToggle: {
        marginTop: SPACING.sm,
        alignSelf: 'flex-start',
    },
    editContactToggleText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: 'bold',
    },
    infoBanner: {
        backgroundColor: '#FFFBEB',
        borderWidth: 1,
        borderColor: '#FDE68A',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.sm,
    },
    infoBannerText: {
        fontSize: FONT_SIZES.xs,
        color: '#92400E',
        lineHeight: 18,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: SPACING.md,
    },
    col: {
        flex: 1,
    },
    inputIcon: {
        fontSize: FONT_SIZES.lg,
    },
    registerButton: {
        marginTop: SPACING.md,
    },
    loginButton: {
        marginTop: SPACING.md,
        backgroundColor: 'transparent',
    },
    dateContainer: {
        marginBottom: SPACING.md,
    },
    dateLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: '600',
        color: COLORS.darkGray,
        marginBottom: SPACING.xs,
        marginLeft: SPACING.xs,
    },
    dateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.cream,
        padding: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
    },
    dateText: {
        fontSize: FONT_SIZES.md,
        color: COLORS.black,
        marginLeft: SPACING.sm,
    },
    helpDivider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: SPACING.xl,
        marginBottom: SPACING.md,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#E0E0E0',
    },
    dividerText: {
        paddingHorizontal: 10,
        color: COLORS.darkGray,
        fontSize: FONT_SIZES.sm,
    },
    whatsappButton: {
        flexDirection: 'row',
        backgroundColor: '#25D366',
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.md,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    whatsappIcon: {
        fontSize: 20,
        marginRight: 10,
    },
    whatsappText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.md,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: COLORS.white,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: SPACING.lg,
        maxHeight: '80%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.md,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    closeModalBtn: {
        padding: 6,
    },
    searchModalBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.cream,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        marginBottom: SPACING.md,
    },
    fratItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: SPACING.sm + 4,
        paddingHorizontal: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
        borderRadius: 8,
    },
    fratItemSelected: {
        backgroundColor: 'rgba(180, 83, 9, 0.08)',
    },
    fratItemTitle: {
        fontSize: FONT_SIZES.md,
        color: COLORS.black,
        fontWeight: '600',
    },
    fratItemSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.darkGray,
        marginTop: 2,
    }
});

export default RegistroScreen;
