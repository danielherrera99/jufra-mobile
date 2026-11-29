import React from 'react';
import { View, Text, StyleSheet, Switch } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants/theme';

export default function NacionalSwitch({ value, onValueChange }) {
    const { esSuperAdmin } = useAuth();
    if (!esSuperAdmin) return null;

    return (
        <View style={styles.container}>
            <View style={{ flex: 1, marginRight: SPACING.md }}>
                <Text style={styles.title}>🇵🇪 Publicar a nivel Nacional</Text>
                <Text style={styles.subtitle}>Visible para todas las fraternidades del Perú</Text>
            </View>
            <Switch
                value={value}
                onValueChange={onValueChange}
                trackColor={{ false: '#cbd5e1', true: '#FDBA74' }}
                thumbColor={value ? '#EA580C' : '#f8fafc'}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#FFF7ED',
        borderWidth: 1,
        borderColor: '#FDBA74',
        padding: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        marginVertical: SPACING.sm,
    },
    title: {
        fontSize: FONT_SIZES.md,
        fontWeight: 'bold',
        color: '#C2410C',
    },
    subtitle: {
        fontSize: FONT_SIZES.xs,
        color: '#78716c',
        marginTop: 2,
    },
});
