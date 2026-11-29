import React, { useState, useMemo } from 'react';
import {
    Modal,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    FlatList,
    SafeAreaView
} from 'react-native';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { useFraternidad } from '../context/FraternidadContext';

const FraternidadSelectorModal = ({ visible, onClose }) => {
    const { fraternidades, selectedFraternidadId, changeFraternidad } = useFraternidad();
    const [busqueda, setBusqueda] = useState('');

    const filtradas = useMemo(() => {
        if (!busqueda.trim()) return fraternidades;
        const q = busqueda.toLowerCase().trim();
        return fraternidades.filter(f => 
            (f.nombre && f.nombre.toLowerCase().includes(q)) ||
            (f.departamento && f.departamento.toLowerCase().includes(q)) ||
            (f.zona && f.zona.toLowerCase().includes(q))
        );
    }, [fraternidades, busqueda]);

    const handleSelect = async (id) => {
        await changeFraternidad(id);
        onClose();
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <SafeAreaView style={styles.sheetContainer}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View>
                            <Text style={styles.headerTitle}>🇵🇪 Cambiar Fraternidad</Text>
                            <Text style={styles.headerSubtitle}>Modo Administrador Nacional</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <Text style={styles.closeText}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Buscador */}
                    <View style={styles.searchContainer}>
                        <Text style={styles.searchIcon}>🔍</Text>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Buscar sede o departamento..."
                            placeholderTextColor="#94a3b8"
                            value={busqueda}
                            onChangeText={setBusqueda}
                            clearButtonMode="while-editing"
                        />
                    </View>

                    {/* Lista */}
                    <FlatList
                        data={filtradas}
                        keyExtractor={(item) => item.id}
                        ListHeaderComponent={
                            <TouchableOpacity
                                style={[
                                    styles.item,
                                    selectedFraternidadId === 'all-peru' && styles.itemSelected
                                ]}
                                onPress={() => handleSelect('all-peru')}
                            >
                                <View style={styles.itemIcon}>
                                    <Text style={{ fontSize: 20 }}>🇵🇪</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[
                                        styles.itemNombre,
                                        selectedFraternidadId === 'all-peru' && styles.itemNombreSelected
                                    ]}>
                                        Todo el Perú
                                    </Text>
                                    <Text style={styles.itemSub}>Consolidado Nacional · Todas las sedes</Text>
                                </View>
                                {selectedFraternidadId === 'all-peru' && (
                                    <Text style={styles.checkIcon}>✓</Text>
                                )}
                            </TouchableOpacity>
                        }
                        renderItem={({ item }) => {
                            const isSelected = selectedFraternidadId === item.id;
                            return (
                                <TouchableOpacity
                                    style={[
                                        styles.item,
                                        isSelected && styles.itemSelected
                                    ]}
                                    onPress={() => handleSelect(item.id)}
                                >
                                    <View style={[styles.itemIcon, isSelected && styles.itemIconSelected]}>
                                        <Text style={{ fontSize: 18 }}>📍</Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[
                                            styles.itemNombre,
                                            isSelected && styles.itemNombreSelected
                                        ]}>
                                            {item.nombre}
                                        </Text>
                                        <Text style={styles.itemSub}>
                                            {item.departamento || item.zona || 'Sede Local'}
                                            {item.parroquia ? ` · ${item.parroquia}` : ''}
                                        </Text>
                                    </View>
                                    {isSelected && (
                                        <Text style={styles.checkIcon}>✓</Text>
                                    )}
                                </TouchableOpacity>
                            );
                        }}
                        contentContainerStyle={{ paddingBottom: 24 }}
                    />
                </SafeAreaView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheetContainer: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '80%',
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.md,
        ...SHADOWS.large,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.xs,
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    headerTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    headerSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: '#64748b',
        fontWeight: '600',
        marginTop: 2,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    closeText: {
        fontSize: 16,
        color: '#64748b',
        fontWeight: 'bold',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        paddingHorizontal: 12,
        marginVertical: SPACING.sm,
    },
    searchIcon: {
        fontSize: 16,
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        height: 42,
        fontSize: FONT_SIZES.md,
        color: COLORS.black,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderRadius: BORDER_RADIUS.md,
        marginBottom: 6,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#f1f5f9',
    },
    itemSelected: {
        backgroundColor: '#FFF7ED',
        borderColor: '#FDBA74',
    },
    itemIcon: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    itemIconSelected: {
        backgroundColor: '#FED7AA',
    },
    itemNombre: {
        fontSize: FONT_SIZES.md,
        fontWeight: '600',
        color: '#1e293b',
    },
    itemNombreSelected: {
        color: '#C2410C',
        fontWeight: 'bold',
    },
    itemSub: {
        fontSize: FONT_SIZES.xs,
        color: '#64748b',
        marginTop: 2,
    },
    checkIcon: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#EA580C',
        marginLeft: 8,
    },
});

export default FraternidadSelectorModal;
