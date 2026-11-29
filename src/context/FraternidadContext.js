import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../config/api';
import { useAuth } from './AuthContext';

export const POMALCA_ID = '00000000-6a0f-b53a-d327-e42a6db2faf7';

const FraternidadContext = createContext();

export const FraternidadProvider = ({ children }) => {
    const { usuario, esSuperAdmin } = useAuth();
    const [fraternidades, setFraternidades] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedFraternidadId, setSelectedFraternidadId] = useState(POMALCA_ID);

    useEffect(() => {
        const init = async () => {
            try {
                // Cargar lista de fraternidades
                const res = await api.get('/fraternidades');
                const list = res.data?.data || [];
                setFraternidades(list);

                // Cargar selección previa de AsyncStorage
                const saved = await AsyncStorage.getItem('fraternidad_id');
                if (saved && saved !== 'undefined' && saved !== 'null') {
                    setSelectedFraternidadId(saved);
                } else if (usuario?.fraternidadId) {
                    setSelectedFraternidadId(usuario.fraternidadId);
                    await AsyncStorage.setItem('fraternidad_id', usuario.fraternidadId);
                } else {
                    setSelectedFraternidadId(POMALCA_ID);
                    await AsyncStorage.setItem('fraternidad_id', POMALCA_ID);
                }
            } catch (err) {
                console.error('Error al inicializar FraternidadContext:', err);
            } finally {
                setLoading(false);
            }
        };

        init();
    }, [usuario]);

    const changeFraternidad = async (id) => {
        const targetId = id || POMALCA_ID;
        setSelectedFraternidadId(targetId);
        await AsyncStorage.setItem('fraternidad_id', targetId);
    };

    const activeFraternidad = selectedFraternidadId === 'all-peru'
        ? { id: 'all-peru', nombre: 'Todo el Perú (Nacional)', zona: 'Nacional', departamento: 'Perú' }
        : fraternidades.find(f => f.id === selectedFraternidadId) || null;

    const isPomalca = (selectedFraternidadId === POMALCA_ID) ||
        (!selectedFraternidadId && usuario?.fraternidadId === POMALCA_ID) ||
        (activeFraternidad?.nombre && activeFraternidad.nombre.toUpperCase().includes('POMALCA'));

    const value = {
        fraternidades,
        selectedFraternidadId,
        changeFraternidad,
        activeFraternidad,
        isPomalca,
        esSuperAdmin,
        loading,
        POMALCA_ID
    };

    return (
        <FraternidadContext.Provider value={value}>
            {children}
        </FraternidadContext.Provider>
    );
};

export const useFraternidad = () => {
    const context = useContext(FraternidadContext);
    if (!context) {
        throw new Error('useFraternidad debe usarse dentro de un FraternidadProvider');
    }
    return context;
};

export default FraternidadContext;
