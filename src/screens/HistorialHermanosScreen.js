import React, { useState, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    TextInput,
    RefreshControl,
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    Linking
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import { useAuth } from '../context/AuthContext';
import { useFraternidad } from '../context/FraternidadContext';
import api from '../config/api';
import { downloadAndShareExcel } from '../utils/exportExcel';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const ETAPA_LABELS = {
    aspirante: 'Aspirante',
    iniciado: 'Iniciado',
    en_formacion: 'En Formación',
    promesado: 'Promesado'
};

const ESTADO_LABELS = {
    activo: 'Activo',
    intermitente: 'Intermitente',
    retirado: 'Retirado',
    traslado: 'Traslado',
    ofs: 'Pasó a OFS'
};

const EMPTY_FORM = {
    dni: '',
    nombres: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    sexo: '',
    fechaNacimiento: '',
    email: '',
    telefono: '',
    direccion: '',
    distrito: '',
    parroquia: '',
    ocupacion: '',
    tallaPolo: '',
    alergias: '',
    tipoSangre: '',
    condicionesMedicas: '',
    nombreContactoEmergencia: '',
    contactoEmergencia: '',
    parentescoContactoEmergencia: '',
    anioNifra: '',
    anioAdofra: '',
    fechaIngreso: '',
    fechaIniciacion: '',
    fechaAceptacion: '',
    fechaComprometido: '',
    fechaRenovacion: '',
    etapaActual: 'aspirante',
    sacramentos: '',
    ministeriosTalentos: '',
    estadoActual: 'activo',
    fraternidadAnterior: '',
    fechaEgresoMotivo: '',
    observaciones: ''
};

const TABS_FORM = [
    { id: 'personal', label: '1. Personal' },
    { id: 'salud', label: '2. Salud' },
    { id: 'franciscana', label: '3. Franciscana' },
    { id: 'control', label: '4. Control' }
];

const fmtDateInput = (val) => (val ? String(val).slice(0, 10) : '');

const normalizeText = (str) =>
    typeof str === 'string'
        ? str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        : '';

const ESTADO_SORT_ORDER = {
    activo: 0,
    intermitente: 1,
    ofs: 2,
    traslado: 3,
    retirado: 4
};

const compareHistorialHermanos = (a, b) => {
    const orderA = Object.prototype.hasOwnProperty.call(ESTADO_SORT_ORDER, a?.estadoActual)
        ? ESTADO_SORT_ORDER[a.estadoActual]
        : 99;
    const orderB = Object.prototype.hasOwnProperty.call(ESTADO_SORT_ORDER, b?.estadoActual)
        ? ESTADO_SORT_ORDER[b.estadoActual]
        : 99;
    if (orderA !== orderB) return orderA - orderB;

    const nameA = [a?.nombres, a?.apellidoPaterno, a?.apellidoMaterno].filter(Boolean).join(' ').trim();
    const nameB = [b?.nombres, b?.apellidoPaterno, b?.apellidoMaterno].filter(Boolean).join(' ').trim();
    return nameA.localeCompare(nameB, 'es', { sensitivity: 'base', numeric: true });
};

const HistorialHermanosScreen = ({ navigation }) => {
    const { esSuperAdmin } = useAuth();
    const { selectedFraternidadId, activeFraternidad } = useFraternidad();

    const [fichas, setFichas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [exporting, setExporting] = useState(false);

    // Filtros
    const [searchTerm, setSearchTerm] = useState('');
    const [estadoFilter, setEstadoFilter] = useState('todos');
    const [etapaFilter, setEtapaFilter] = useState('todas');
    const [cuentaFilter, setCuentaFilter] = useState('todos');

    // Modal de Detalle
    const [selectedFicha, setSelectedFicha] = useState(null);

    // Modal de Crear / Editar
    const [formModalVisible, setFormModalVisible] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [activeTab, setActiveTab] = useState('personal');
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    const cargarHistorial = useCallback(async () => {
        try {
            const params = {};
            if (esSuperAdmin && selectedFraternidadId === 'all-peru') {
                params.fraternidadId = 'all-peru';
            }
            const res = await api.get('/historial-hermanos', { params });
            if (res.data?.success) {
                setFichas(res.data.historial || []);
            }
        } catch (error) {
            console.error('Error al cargar historial_hermanos:', error);
            Alert.alert('Error', error.response?.data?.message || 'No se pudo cargar el padrón maestro.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [esSuperAdmin, selectedFraternidadId]);

    useFocusEffect(
        useCallback(() => {
            cargarHistorial();
        }, [cargarHistorial])
    );

    const onRefresh = () => {
        setRefreshing(true);
        cargarHistorial();
    };

    const handleExportExcel = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const params = {};
            if (estadoFilter && estadoFilter !== 'todos') params.estadoActual = estadoFilter;
            if (etapaFilter && etapaFilter !== 'todas') params.etapaActual = etapaFilter;
            if (cuentaFilter === 'si' || cuentaFilter === 'no') params.tieneCuenta = cuentaFilter;
            if (searchTerm.trim()) params.search = searchTerm.trim();

            await downloadAndShareExcel({
                endpointPath: '/historial-hermanos/exportar',
                fileName: 'Padron_JUFRA.xlsx',
                dialogTitle: 'Compartir Padrón en Excel',
                params,
            });
        } catch (err) {
            Alert.alert('Error al exportar', err.message || 'No se pudo generar el Excel del padrón.');
        } finally {
            setExporting(false);
        }
    };

    const fichasFiltradas = useMemo(() => {
        const term = normalizeText(searchTerm.trim());
        return fichas.filter((item) => {
            if (estadoFilter !== 'todos' && item.estadoActual !== estadoFilter) return false;
            if (etapaFilter !== 'todas' && item.etapaActual !== etapaFilter) return false;
            if (cuentaFilter === 'si' && !item.tieneCuenta) return false;
            if (cuentaFilter === 'no' && item.tieneCuenta) return false;
            if (cuentaFilter === 'pendiente' && (!item.tieneCuenta || item.usuarioActivo)) return false;

            if (term) {
                const hay = normalizeText(
                    `${item.dni || ''} ${item.nombres || ''} ${item.apellidoPaterno || ''} ${item.apellidoMaterno || ''} ${item.email || ''} ${item.telefono || ''} ${item.username || ''} ${item.parroquia || ''}`
                );
                if (!hay.includes(term)) return false;
            }
            return true;
        }).sort(compareHistorialHermanos);
    }, [fichas, searchTerm, estadoFilter, etapaFilter, cuentaFilter]);

    const stats = useMemo(() => {
        const total = fichas.length;
        const conCuenta = fichas.filter(f => f.tieneCuenta).length;
        const sinCuenta = total - conCuenta;
        return { total, conCuenta, sinCuenta };
    }, [fichas]);

    const openCreateModal = () => {
        setEditingId(null);
        setFormData(EMPTY_FORM);
        setActiveTab('personal');
        setFormModalVisible(true);
    };

    const openEditModal = (item) => {
        setSelectedFicha(null);
        setEditingId(item.id);
        setFormData({
            dni: item.dni || '',
            nombres: item.nombres || '',
            apellidoPaterno: item.apellidoPaterno || '',
            apellidoMaterno: item.apellidoMaterno || '',
            sexo: item.sexo || '',
            fechaNacimiento: fmtDateInput(item.fechaNacimiento),
            email: item.email || '',
            telefono: item.telefono || '',
            direccion: item.direccion || '',
            distrito: item.distrito || '',
            parroquia: item.parroquia || '',
            ocupacion: item.ocupacion || '',
            tallaPolo: item.tallaPolo || '',
            alergias: item.alergias || '',
            tipoSangre: item.tipoSangre || '',
            condicionesMedicas: item.condicionesMedicas || '',
            nombreContactoEmergencia: item.nombreContactoEmergencia || '',
            contactoEmergencia: item.contactoEmergencia || '',
            parentescoContactoEmergencia: item.parentescoContactoEmergencia || '',
            anioNifra: item.anioNifra || '',
            anioAdofra: item.anioAdofra || '',
            fechaIngreso: fmtDateInput(item.fechaIngreso),
            fechaIniciacion: fmtDateInput(item.fechaIniciacion),
            fechaAceptacion: fmtDateInput(item.fechaAceptacion),
            fechaComprometido: fmtDateInput(item.fechaComprometido),
            fechaRenovacion: fmtDateInput(item.fechaRenovacion),
            etapaActual: item.etapaActual || 'aspirante',
            sacramentos: item.sacramentos || '',
            ministeriosTalentos: item.ministeriosTalentos || '',
            estadoActual: item.estadoActual || 'activo',
            fraternidadAnterior: item.fraternidadAnterior || '',
            fechaEgresoMotivo: item.fechaEgresoMotivo || '',
            observaciones: item.observaciones || ''
        });
        setActiveTab('personal');
        setFormModalVisible(true);
    };

    const handleSave = async () => {
        if (!formData.dni.trim() || !formData.nombres.trim() || !formData.apellidoPaterno.trim()) {
            Alert.alert('Campos requeridos', 'DNI, Nombres y Apellido Paterno son obligatorios.');
            setActiveTab('personal');
            return;
        }

        setSaving(true);
        try {
            const payload = { ...formData };
            if (selectedFraternidadId && selectedFraternidadId !== 'all-peru') {
                payload.fraternidadId = selectedFraternidadId;
            }

            if (editingId) {
                await api.put(`/historial-hermanos/${editingId}`, payload);
                Alert.alert('Éxito', 'Ficha actualizada correctamente.');
            } else {
                await api.post('/historial-hermanos', payload);
                Alert.alert('Éxito', 'Hermano registrado en el padrón maestro.');
            }
            setFormModalVisible(false);
            cargarHistorial();
        } catch (error) {
            console.error('Error guardando ficha:', error);
            Alert.alert('Error', error.response?.data?.message || 'No se pudo guardar la ficha.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (item) => {
        Alert.alert(
            'Eliminar Ficha',
            `¿Seguro que deseas eliminar la ficha de ${item.nombres} ${item.apellidoPaterno} (DNI ${item.dni})?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Eliminar',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.delete(`/historial-hermanos/${item.id}`);
                            setSelectedFicha(null);
                            cargarHistorial();
                        } catch (error) {
                            Alert.alert('Error', error.response?.data?.message || 'No se pudo eliminar la ficha.');
                        }
                    }
                }
            ]
        );
    };

    const renderField = (label, key, placeholder = '', extraProps = {}) => (
        <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <TextInput
                style={[styles.fieldInput, extraProps.multiline && styles.fieldMultiline]}
                value={formData[key] || ''}
                onChangeText={(val) => setFormData(prev => ({ ...prev, [key]: val }))}
                placeholder={placeholder}
                placeholderTextColor={COLORS.gray}
                {...extraProps}
            />
        </View>
    );

    const renderCuentaBadge = (item) => {
        if (!item.tieneCuenta) {
            return (
                <View style={[styles.badge, { backgroundColor: '#F3F4F6' }]}>
                    <Text style={[styles.badgeText, { color: '#4B5563' }]}>Sin cuenta</Text>
                </View>
            );
        }
        if (item.usuarioActivo) {
            return (
                <View style={[styles.badge, { backgroundColor: '#DCFCE7' }]}>
                    <Text style={[styles.badgeText, { color: '#166534' }]}>
                        Cuenta activa{item.username ? ` (@${item.username})` : ''}
                    </Text>
                </View>
            );
        }
        return (
            <View style={[styles.badge, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.badgeText, { color: '#92400E' }]}>Pendiente aprob.</Text>
            </View>
        );
    };

    const renderCard = ({ item }) => (
        <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => setSelectedFicha(item)}
        >
            <View style={styles.cardHeaderRow}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>
                        {item.nombres} {item.apellidoPaterno} {item.apellidoMaterno || ''}
                    </Text>
                    <Text style={styles.cardMeta}>
                        🪪 DNI: {item.dni}
                        {item.edad !== null && item.edad !== undefined ? `  •  ${item.edad} años` : ''}
                    </Text>
                    {esSuperAdmin && item.fraternidadNombre ? (
                        <Text style={styles.cardFrat}>📍 {item.fraternidadNombre}</Text>
                    ) : null}
                </View>
                <Text style={styles.cardChevron}>›</Text>
            </View>

            <View style={styles.badgesRow}>
                <View style={[styles.badge, { backgroundColor: '#FFEDD5' }]}>
                    <Text style={[styles.badgeText, { color: '#9A3412' }]}>
                        {ETAPA_LABELS[item.etapaActual] || item.etapaActual}
                    </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: item.estadoActual === 'activo' ? '#E0F2FE' : '#F3E8FF' }]}>
                    <Text style={[styles.badgeText, { color: item.estadoActual === 'activo' ? '#075985' : '#6B21A8' }]}>
                        {ESTADO_LABELS[item.estadoActual] || item.estadoActual}
                    </Text>
                </View>
                {renderCuentaBadge(item)}
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            {/* Header */}
            <LinearGradient colors={[COLORS.primary, COLORS.accent]} style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Text style={styles.backButtonText}>←</Text>
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={styles.headerTitle}>Padrón (Historial)</Text>
                    <Text style={styles.headerSubtitle}>
                        {selectedFraternidadId === 'all-peru'
                            ? 'Todo el Perú'
                            : (activeFraternidad?.nombre || 'Fraternidad')}
                    </Text>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity
                        onPress={handleExportExcel}
                        disabled={exporting}
                        style={[styles.exportBtn, exporting && { opacity: 0.65 }]}
                    >
                        {exporting ? (
                            <ActivityIndicator size="small" color={COLORS.white} />
                        ) : (
                            <Text style={styles.addBtnText}>📊 Excel</Text>
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={openCreateModal} style={styles.addBtn}>
                        <Text style={styles.addBtnText}>+ Nuevo</Text>
                    </TouchableOpacity>
                </View>
            </LinearGradient>

            {/* Resumen */}
            <View style={styles.statsRow}>
                <View style={styles.statBox}>
                    <Text style={styles.statValue}>{stats.total}</Text>
                    <Text style={styles.statLabel}>Total Padrón</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={[styles.statValue, { color: '#15803D' }]}>{stats.conCuenta}</Text>
                    <Text style={styles.statLabel}>Con Cuenta</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={[styles.statValue, { color: '#B45309' }]}>{stats.sinCuenta}</Text>
                    <Text style={styles.statLabel}>Sin Cuenta</Text>
                </View>
            </View>

            {/* Buscador */}
            <View style={styles.searchContainer}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar por DNI, nombre, correo o usuario..."
                    placeholderTextColor={COLORS.gray}
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                />
                {searchTerm.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchTerm('')}>
                        <Text style={styles.clearIcon}>✕</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Filtros rápidos */}
            <View style={styles.filtersWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
                    {[
                        { id: 'todos', label: 'Todos' },
                        { id: 'si', label: 'Con cuenta' },
                        { id: 'no', label: 'Sin cuenta' },
                        { id: 'pendiente', label: 'Pendientes' }
                    ].map(opt => (
                        <TouchableOpacity
                            key={opt.id}
                            style={[styles.chip, cuentaFilter === opt.id && styles.chipActive]}
                            onPress={() => setCuentaFilter(opt.id)}
                        >
                            <Text style={[styles.chipText, cuentaFilter === opt.id && styles.chipTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
                    {[
                        { id: 'todas', label: 'Etapa: Todas' },
                        { id: 'aspirante', label: 'Aspirante' },
                        { id: 'iniciado', label: 'Iniciado' },
                        { id: 'en_formacion', label: 'En Formación' },
                        { id: 'promesado', label: 'Promesado' }
                    ].map(opt => (
                        <TouchableOpacity
                            key={opt.id}
                            style={[styles.chip, etapaFilter === opt.id && styles.chipActiveSecondary]}
                            onPress={() => setEtapaFilter(opt.id)}
                        >
                            <Text style={[styles.chipText, etapaFilter === opt.id && styles.chipTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
                    {[
                        { id: 'todos', label: 'Estado: Todos' },
                        { id: 'activo', label: 'Activo' },
                        { id: 'intermitente', label: 'Intermitente' },
                        { id: 'ofs', label: 'OFS' },
                        { id: 'traslado', label: 'Traslado' },
                        { id: 'retirado', label: 'Retirado' }
                    ].map(opt => (
                        <TouchableOpacity
                            key={opt.id}
                            style={[styles.chip, estadoFilter === opt.id && styles.chipActive]}
                            onPress={() => setEstadoFilter(opt.id)}
                        >
                            <Text style={[styles.chipText, estadoFilter === opt.id && styles.chipTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {/* Lista */}
            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={fichasFiltradas}
                    keyExtractor={(item) => item.id}
                    renderItem={renderCard}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Text style={styles.emptyText}>No hay registros que coincidan con los filtros.</Text>
                        </View>
                    }
                />
            )}

            {/* Modal de Detalle */}
            <Modal
                visible={!!selectedFicha}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setSelectedFicha(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Ficha del Hermano</Text>
                            <TouchableOpacity onPress={() => setSelectedFicha(null)}>
                                <Text style={styles.closeBtn}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        {selectedFicha && (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <Text style={styles.detailName}>
                                    {selectedFicha.nombres} {selectedFicha.apellidoPaterno} {selectedFicha.apellidoMaterno || ''}
                                </Text>
                                <Text style={styles.detailSub}>
                                    DNI: {selectedFicha.dni} • {ETAPA_LABELS[selectedFicha.etapaActual] || selectedFicha.etapaActual} • {ESTADO_LABELS[selectedFicha.estadoActual] || selectedFicha.estadoActual}
                                </Text>

                                <View style={styles.detailSection}>
                                    <Text style={styles.detailSectionTitle}>Datos Personales y Contacto</Text>
                                    <Text style={styles.detailLine}>Fecha Nac.: {fmtDateInput(selectedFicha.fechaNacimiento) || '—'} {selectedFicha.edad != null ? `(${selectedFicha.edad} años)` : ''}</Text>
                                    <Text style={styles.detailLine}>Sexo: {selectedFicha.sexo || '—'}</Text>
                                    <Text style={styles.detailLine}>Correo: {selectedFicha.email || '—'}</Text>
                                    <Text style={styles.detailLine}>Teléfono: {selectedFicha.telefono || '—'}</Text>
                                    <Text style={styles.detailLine}>Dirección / Distrito: {[selectedFicha.direccion, selectedFicha.distrito].filter(Boolean).join(', ') || '—'}</Text>
                                    <Text style={styles.detailLine}>Parroquia: {selectedFicha.parroquia || '—'}</Text>
                                    <Text style={styles.detailLine}>Ocupación: {selectedFicha.ocupacion || '—'} • Talla Polo: {selectedFicha.tallaPolo || '—'}</Text>
                                </View>

                                <View style={styles.detailSection}>
                                    <Text style={styles.detailSectionTitle}>Salud y Emergencia</Text>
                                    <Text style={styles.detailLine}>Tipo de Sangre: {selectedFicha.tipoSangre || '—'}</Text>
                                    <Text style={styles.detailLine}>Alergias: {selectedFicha.alergias || '—'}</Text>
                                    <Text style={styles.detailLine}>Condiciones Médicas: {selectedFicha.condicionesMedicas || '—'}</Text>
                                    <Text style={styles.detailLine}>
                                        Emergencia: {selectedFicha.nombreContactoEmergencia || '—'} ({selectedFicha.parentescoContactoEmergencia || '—'}) • {selectedFicha.contactoEmergencia || '—'}
                                    </Text>
                                </View>

                                <View style={styles.detailSection}>
                                    <Text style={styles.detailSectionTitle}>Vida Franciscana</Text>
                                    <Text style={styles.detailLine}>Año NIFRA: {selectedFicha.anioNifra || '—'} • Año ADOFRA: {selectedFicha.anioAdofra || '—'}</Text>
                                    <Text style={styles.detailLine}>Ingreso: {fmtDateInput(selectedFicha.fechaIngreso) || '—'} • Iniciación: {fmtDateInput(selectedFicha.fechaIniciacion) || '—'}</Text>
                                    <Text style={styles.detailLine}>Aceptación: {fmtDateInput(selectedFicha.fechaAceptacion) || '—'} • Comprometido: {fmtDateInput(selectedFicha.fechaComprometido) || '—'}</Text>
                                    <Text style={styles.detailLine}>Renovación: {fmtDateInput(selectedFicha.fechaRenovacion) || '—'}</Text>
                                    <Text style={styles.detailLine}>Sacramentos: {selectedFicha.sacramentos || '—'}</Text>
                                    <Text style={styles.detailLine}>Ministerios / Talentos: {selectedFicha.ministeriosTalentos || '—'}</Text>
                                </View>

                                <View style={styles.detailSection}>
                                    <Text style={styles.detailSectionTitle}>Control Administrativo</Text>
                                    <Text style={styles.detailLine}>Origen: {selectedFicha.origenRegistro || 'consejo'}</Text>
                                    <Text style={styles.detailLine}>Fraternidad anterior: {selectedFicha.fraternidadAnterior || '—'}</Text>
                                    <Text style={styles.detailLine}>Motivo egreso: {selectedFicha.fechaEgresoMotivo || '—'}</Text>
                                    <Text style={styles.detailLine}>Observaciones: {selectedFicha.observaciones || '—'}</Text>
                                </View>

                                {selectedFicha.telefono ? (
                                    <View style={styles.quickContactRow}>
                                        <TouchableOpacity
                                            style={styles.quickBtn}
                                            onPress={() => Linking.openURL(`tel:${selectedFicha.telefono}`)}
                                        >
                                            <Text style={styles.quickBtnText}>📞 Llamar</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.quickBtn, { backgroundColor: '#16A34A' }]}
                                            onPress={() => {
                                                const digits = String(selectedFicha.telefono).replace(/\D/g, '');
                                                const phone = digits.startsWith('51') ? digits : `51${digits}`;
                                                Linking.openURL(`https://wa.me/${phone}`);
                                            }}
                                        >
                                            <Text style={styles.quickBtnText}>💬 WhatsApp</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : null}

                                <View style={styles.detailActionsRow}>
                                    <TouchableOpacity
                                        style={styles.editBtn}
                                        onPress={() => openEditModal(selectedFicha)}
                                    >
                                        <Text style={styles.actionBtnText}>✏️ Editar Ficha</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.deleteBtn}
                                        onPress={() => handleDelete(selectedFicha)}
                                    >
                                        <Text style={styles.actionBtnText}>🗑️ Eliminar</Text>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>

            {/* Modal Crear / Editar Ficha */}
            <Modal
                visible={formModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setFormModalVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.modalOverlay}
                >
                    <View style={[styles.modalContainer, { maxHeight: '92%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {editingId ? 'Editar Ficha Maestra' : 'Nueva Ficha en Padrón'}
                            </Text>
                            <TouchableOpacity onPress={() => setFormModalVisible(false)}>
                                <Text style={styles.closeBtn}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Tabs */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsStrip}>
                            {TABS_FORM.map(t => (
                                <TouchableOpacity
                                    key={t.id}
                                    style={[styles.modalTab, activeTab === t.id && styles.modalTabActive]}
                                    onPress={() => setActiveTab(t.id)}
                                >
                                    <Text style={[styles.modalTabText, activeTab === t.id && styles.modalTabTextActive]}>
                                        {t.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <ScrollView style={{ marginVertical: SPACING.sm }} keyboardShouldPersistTaps="handled">
                            {activeTab === 'personal' && (
                                <View>
                                    {renderField('DNI *', 'dni', 'Ej: 71234567', { keyboardType: 'number-pad' })}
                                    {renderField('Nombres *', 'nombres', 'Nombres completos')}
                                    {renderField('Apellido Paterno *', 'apellidoPaterno', 'Apellido paterno')}
                                    {renderField('Apellido Materno', 'apellidoMaterno', 'Apellido materno')}
                                    {renderField('Sexo', 'sexo', 'masculino / femenino')}
                                    {renderField('Fecha de Nacimiento (AAAA-MM-DD)', 'fechaNacimiento', 'YYYY-MM-DD')}
                                    {renderField('Correo Electrónico', 'email', 'correo@ejemplo.com', { keyboardType: 'email-address', autoCapitalize: 'none' })}
                                    {renderField('Teléfono', 'telefono', '999999999', { keyboardType: 'phone-pad' })}
                                    {renderField('Dirección', 'direccion', 'Dirección actual')}
                                    {renderField('Distrito', 'distrito', 'Distrito')}
                                    {renderField('Parroquia', 'parroquia', 'Parroquia de referencia')}
                                    {renderField('Ocupación / Estudios', 'ocupacion', 'Universidad / Trabajo')}
                                    {renderField('Talla de Polo', 'tallaPolo', 'XS, S, M, L, XL')}
                                </View>
                            )}

                            {activeTab === 'salud' && (
                                <View>
                                    {renderField('Tipo de Sangre', 'tipoSangre', 'Ej: O+, A+')}
                                    {renderField('Alergias', 'alergias', 'Medicamentos, alimentos, etc.', { multiline: true })}
                                    {renderField('Condiciones Médicas', 'condicionesMedicas', 'Asma, etc.', { multiline: true })}
                                    {renderField('Nombre Contacto de Emergencia', 'nombreContactoEmergencia', 'Familiar o responsable')}
                                    {renderField('Teléfono de Emergencia', 'contactoEmergencia', '999999999', { keyboardType: 'phone-pad' })}
                                    {renderField('Parentesco', 'parentescoContactoEmergencia', 'Madre, Padre, Hermano...')}
                                </View>
                            )}

                            {activeTab === 'franciscana' && (
                                <View>
                                    <View style={styles.fieldGroup}>
                                        <Text style={styles.fieldLabel}>Etapa Actual</Text>
                                        <View style={styles.pickerBox}>
                                            <Picker
                                                selectedValue={formData.etapaActual}
                                                onValueChange={(val) => setFormData(prev => ({ ...prev, etapaActual: val }))}
                                            >
                                                <Picker.Item label="Aspirante" value="aspirante" />
                                                <Picker.Item label="Iniciado" value="iniciado" />
                                                <Picker.Item label="En Formación (Aceptado)" value="en_formacion" />
                                                <Picker.Item label="Promesado (Comprometido)" value="promesado" />
                                            </Picker>
                                        </View>
                                    </View>
                                    {renderField('Año NIFRA', 'anioNifra', 'Ej: 2019')}
                                    {renderField('Año ADOFRA', 'anioAdofra', 'Ej: 2021')}
                                    {renderField('Fecha Ingreso (AAAA-MM-DD)', 'fechaIngreso', 'YYYY-MM-DD')}
                                    {renderField('Fecha Iniciación (AAAA-MM-DD)', 'fechaIniciacion', 'YYYY-MM-DD')}
                                    {renderField('Fecha Aceptación (AAAA-MM-DD)', 'fechaAceptacion', 'YYYY-MM-DD')}
                                    {renderField('Fecha Comprometido (AAAA-MM-DD)', 'fechaComprometido', 'YYYY-MM-DD')}
                                    {renderField('Fecha Renovación (AAAA-MM-DD)', 'fechaRenovacion', 'YYYY-MM-DD')}
                                    {renderField('Sacramentos', 'sacramentos', 'Bautizo, Confirmación...')}
                                    {renderField('Ministerios / Talentos', 'ministeriosTalentos', 'Música, Liturgia, Animación...')}
                                </View>
                            )}

                            {activeTab === 'control' && (
                                <View>
                                    <View style={styles.fieldGroup}>
                                        <Text style={styles.fieldLabel}>Estado en JUFRA</Text>
                                        <View style={styles.pickerBox}>
                                            <Picker
                                                selectedValue={formData.estadoActual}
                                                onValueChange={(val) => setFormData(prev => ({ ...prev, estadoActual: val }))}
                                            >
                                                <Picker.Item label="Activo" value="activo" />
                                                <Picker.Item label="Intermitente" value="intermitente" />
                                                <Picker.Item label="Retirado" value="retirado" />
                                                <Picker.Item label="Traslado" value="traslado" />
                                                <Picker.Item label="Pasó a OFS" value="ofs" />
                                            </Picker>
                                        </View>
                                    </View>
                                    {renderField('Fraternidad Anterior', 'fraternidadAnterior', 'Si vino de traslado')}
                                    {renderField('Fecha / Motivo de Egreso', 'fechaEgresoMotivo', 'Detalle si aplica', { multiline: true })}
                                    {renderField('Observaciones', 'observaciones', 'Notas del Consejo', { multiline: true })}
                                </View>
                            )}
                        </ScrollView>

                        <View style={styles.modalFooter}>
                            <TouchableOpacity
                                style={styles.cancelModalBtn}
                                onPress={() => setFormModalVisible(false)}
                            >
                                <Text style={styles.cancelModalBtnText}>Cancelar</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.saveModalBtn, saving && { opacity: 0.7 }]}
                                onPress={handleSave}
                                disabled={saving}
                            >
                                {saving ? (
                                    <ActivityIndicator color={COLORS.white} size="small" />
                                ) : (
                                    <Text style={styles.saveModalBtnText}>Guardar Ficha</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.cream,
    },
    header: {
        paddingTop: 48,
        paddingBottom: SPACING.md,
        paddingHorizontal: SPACING.lg,
        borderBottomLeftRadius: BORDER_RADIUS.xl,
        borderBottomRightRadius: BORDER_RADIUS.xl,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        marginRight: SPACING.md,
        padding: 4,
    },
    backButtonText: {
        fontSize: 26,
        color: COLORS.white,
        fontWeight: 'bold',
    },
    headerTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: 'bold',
        color: COLORS.white,
    },
    headerSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.ivory,
        marginTop: 2,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    exportBtn: {
        backgroundColor: 'rgba(21, 128, 61, 0.85)',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.4)',
    },
    addBtn: {
        backgroundColor: 'rgba(255,255,255,0.22)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.4)',
    },
    addBtnText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.xs,
    },
    statsRow: {
        flexDirection: 'row',
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        marginTop: SPACING.md,
    },
    statBox: {
        flex: 1,
        backgroundColor: COLORS.white,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.sm,
        alignItems: 'center',
        ...SHADOWS.small,
    },
    statValue: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    statLabel: {
        fontSize: 11,
        color: COLORS.gray,
        marginTop: 2,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.white,
        marginHorizontal: SPACING.lg,
        marginTop: SPACING.md,
        paddingHorizontal: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        ...SHADOWS.small,
    },
    searchIcon: {
        fontSize: FONT_SIZES.md,
        marginRight: SPACING.sm,
    },
    searchInput: {
        flex: 1,
        height: 44,
        fontSize: FONT_SIZES.sm,
        color: COLORS.black,
    },
    clearIcon: {
        fontSize: FONT_SIZES.md,
        color: COLORS.gray,
        padding: SPACING.xs,
    },
    filtersWrapper: {
        marginTop: SPACING.sm,
        marginBottom: SPACING.xs,
    },
    filtersRow: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: 4,
        gap: 8,
    },
    chip: {
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: BORDER_RADIUS.round,
    },
    chipActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    chipActiveSecondary: {
        backgroundColor: COLORS.secondary,
        borderColor: COLORS.secondary,
    },
    chipText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.gray,
        fontWeight: '600',
    },
    chipTextActive: {
        color: COLORS.white,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xl,
        paddingTop: SPACING.xs,
    },
    card: {
        backgroundColor: COLORS.white,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        borderLeftWidth: 4,
        borderLeftColor: COLORS.primary,
        ...SHADOWS.small,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardName: {
        fontSize: FONT_SIZES.md,
        fontWeight: 'bold',
        color: COLORS.darkGray,
    },
    cardMeta: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.gray,
        marginTop: 2,
    },
    cardFrat: {
        fontSize: 11,
        color: COLORS.secondary,
        fontWeight: '600',
        marginTop: 2,
    },
    cardChevron: {
        fontSize: 24,
        color: COLORS.gray,
        marginLeft: SPACING.sm,
    },
    badgesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: SPACING.sm,
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: BORDER_RADIUS.sm,
    },
    badgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    emptyContainer: {
        padding: SPACING.xl,
        alignItems: 'center',
    },
    emptyText: {
        color: COLORS.gray,
        fontSize: FONT_SIZES.sm,
        textAlign: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.55)',
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: COLORS.white,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: SPACING.lg,
        maxHeight: '88%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.sm,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    closeBtn: {
        fontSize: 20,
        fontWeight: 'bold',
        color: COLORS.gray,
        padding: 4,
    },
    detailName: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.darkGray,
    },
    detailSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.secondary,
        fontWeight: '600',
        marginTop: 2,
        marginBottom: SPACING.md,
    },
    detailSection: {
        backgroundColor: COLORS.cream,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
    },
    detailSectionTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: 'bold',
        color: COLORS.primary,
        marginBottom: 6,
    },
    detailLine: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.darkGray,
        marginBottom: 4,
        lineHeight: 18,
    },
    quickContactRow: {
        flexDirection: 'row',
        gap: SPACING.sm,
        marginTop: SPACING.xs,
        marginBottom: SPACING.sm,
    },
    quickBtn: {
        flex: 1,
        backgroundColor: COLORS.primary,
        paddingVertical: 10,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
    },
    quickBtnText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.xs,
    },
    detailActionsRow: {
        flexDirection: 'row',
        gap: SPACING.sm,
        marginTop: SPACING.xs,
        marginBottom: SPACING.md,
    },
    editBtn: {
        flex: 1,
        backgroundColor: COLORS.secondary,
        paddingVertical: 12,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
    },
    deleteBtn: {
        flex: 1,
        backgroundColor: COLORS.error,
        paddingVertical: 12,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
    },
    actionBtnText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.sm,
    },
    tabsStrip: {
        flexGrow: 0,
        marginBottom: SPACING.sm,
    },
    modalTab: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        marginRight: 8,
        borderRadius: BORDER_RADIUS.round,
        backgroundColor: COLORS.cream,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
    },
    modalTabActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    modalTabText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.gray,
        fontWeight: '600',
    },
    modalTabTextActive: {
        color: COLORS.white,
    },
    fieldGroup: {
        marginBottom: SPACING.sm,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: '600',
        color: COLORS.darkGray,
        marginBottom: 4,
    },
    fieldInput: {
        backgroundColor: COLORS.cream,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: 10,
        fontSize: FONT_SIZES.sm,
        color: COLORS.black,
    },
    fieldMultiline: {
        minHeight: 72,
        textAlignVertical: 'top',
    },
    pickerBox: {
        backgroundColor: COLORS.cream,
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        borderRadius: BORDER_RADIUS.md,
        overflow: 'hidden',
    },
    modalFooter: {
        flexDirection: 'row',
        gap: SPACING.sm,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.lightGray,
    },
    cancelModalBtn: {
        flex: 1,
        borderWidth: 1,
        borderColor: COLORS.gray,
        borderRadius: BORDER_RADIUS.md,
        paddingVertical: 12,
        alignItems: 'center',
    },
    cancelModalBtnText: {
        color: COLORS.darkGray,
        fontWeight: '600',
        fontSize: FONT_SIZES.sm,
    },
    saveModalBtn: {
        flex: 2,
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.md,
        paddingVertical: 12,
        alignItems: 'center',
    },
    saveModalBtnText: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: FONT_SIZES.sm,
    }
});

export default HistorialHermanosScreen;
