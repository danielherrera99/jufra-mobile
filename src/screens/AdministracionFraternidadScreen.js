import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useFraternidad } from '../context/FraternidadContext';
import FraternidadSelectorModal from '../components/FraternidadSelectorModal';

const AdministracionFraternidadScreen = ({ navigation }) => {
    const { usuario, esSuperAdmin } = useAuth();
    const { activeFraternidad, selectedFraternidadId } = useFraternidad();
    const [selectorModalOpen, setSelectorModalOpen] = useState(false);
    
    const fratActualNombre = selectedFraternidadId === 'all-peru'
        ? 'Todo el Perú (Nacional)'
        : (activeFraternidad?.nombre || usuario?.fraternidadNombre || 'JUFRA Pomalca');
    
    // Solo administradores pueden ver el inventario
    const esAdmin = ['admin', 'superadmin', 'admin_nacional'].includes(usuario?.rol);
    const puedeVerPadron = esAdmin || usuario?.rol === 'consejo' ||
        ['coordinador', 'vice-coordinador', 'secretario', 'tesorero', 'formador', 'animador'].includes(usuario?.cargo);

    const menuItems = [
        {
            id: 'hermanos',
            titulo: 'Hermanos',
            icono: '👥',
            descripcion: 'Base de datos',
            color: COLORS.primary,
            screen: 'Hermanos',
        },
        ...(puedeVerPadron ? [{
            id: 'historialHermanos',
            titulo: 'Padrón (Historial)',
            icono: '🗂️',
            descripcion: 'Censo maestro',
            color: '#9A3412',
            screen: 'HistorialHermanos',
        }] : []),
        {
            id: 'actas',
            titulo: 'Actas',
            icono: '📋', 
            descripcion: 'Reuniones',
            color: '#795548', // Marrón
            screen: 'Actas',
        },
        {
            id: 'finanzas',
            titulo: 'Finanzas',
            icono: '💰',
            descripcion: 'Tesorería',
            color: '#4CAF50',
            screen: 'Finanzas',
        },
        ...(esAdmin ? [{
            id: 'inventario',
            titulo: 'Inventario',
            icono: '📦',
            descripcion: 'Equipos y Préstamos',
            color: '#D97706',
            screen: 'Inventario',
        }] : [])
    ];

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Text style={styles.backButtonText}>←</Text>
                </TouchableOpacity>
                <View style={{ flex: 1, marginLeft: SPACING.sm }}>
                    <Text style={styles.headerTitle}>Admin. Fraternidad</Text>
                    {esSuperAdmin ? (
                        <TouchableOpacity 
                            onPress={() => setSelectorModalOpen(true)}
                            style={styles.fratSelectorPill}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.fratSelectorText}>
                                📍 {fratActualNombre} ▾
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={styles.headerSubtitle}>
                            📍 {fratActualNombre}
                        </Text>
                    )}
                </View>
            </View>

            <ScrollView style={styles.content}>
                <View style={styles.menuGrid}>
                    {menuItems.map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            style={[styles.menuItem, { backgroundColor: item.color + '1A', borderColor: item.color }]}
                            onPress={() => navigation.navigate(item.screen)}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: item.color }]}>
                                <Text style={styles.iconText}>{item.icono}</Text>
                            </View>
                            <Text style={styles.itemTitle}>{item.titulo}</Text>
                            <Text style={styles.itemDescription}>{item.descripcion}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </ScrollView>

            <FraternidadSelectorModal 
                visible={selectorModalOpen} 
                onClose={() => setSelectorModalOpen(false)} 
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.cream,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: SPACING.md,
        paddingTop: SPACING.xl,
        backgroundColor: COLORS.primary,
    },
    backButton: {
        padding: SPACING.sm,
    },
    backButtonText: {
        color: COLORS.white,
        fontSize: FONT_SIZES.xl,
    },
    headerTitle: {
        color: COLORS.white,
        fontSize: FONT_SIZES.lg,
        fontWeight: 'bold',
    },
    headerSubtitle: {
        color: 'rgba(255, 255, 255, 0.85)',
        fontSize: FONT_SIZES.xs,
        marginTop: 2,
    },
    fratSelectorPill: {
        backgroundColor: '#EA580C',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
        alignSelf: 'flex-start',
        marginTop: 4,
        borderWidth: 1,
        borderColor: '#FDBA74',
    },
    fratSelectorText: {
        color: '#FFFFFF',
        fontSize: FONT_SIZES.xs,
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
        padding: SPACING.lg,
    },
    menuGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginTop: SPACING.md,
    },
    menuItem: {
        width: '48%',
        backgroundColor: COLORS.white,
        padding: SPACING.md,
        borderRadius: BORDER_RADIUS.lg,
        marginBottom: SPACING.md,
        alignItems: 'center',
        borderWidth: 1,
    },
    iconContainer: {
        width: 50,
        height: 50,
        borderRadius: 25,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: SPACING.sm,
    },
    iconText: {
        fontSize: 24,
    },
    itemTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: 'bold',
        color: COLORS.darkGray,
        marginBottom: 4,
        textAlign: 'center',
    },
    itemDescription: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.gray,
        textAlign: 'center',
    }
});

export default AdministracionFraternidadScreen;
