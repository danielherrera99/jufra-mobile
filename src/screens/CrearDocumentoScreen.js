import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    TouchableOpacity,
    TextInput
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Picker } from '@react-native-picker/picker';
import * as DocumentPicker from 'expo-document-picker';
import api from '../config/api';
import Button from '../components/Button';
import Input from '../components/Input';
import NacionalSwitch from '../components/NacionalSwitch';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const CrearDocumentoScreen = ({ navigation }) => {
    const [titulo, setTitulo] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [tipo, setTipo] = useState('otro');
    const [contenido, setContenido] = useState('');
    const [archivo, setArchivo] = useState(null);
    const [esNacional, setEsNacional] = useState(false);
    const [loading, setLoading] = useState(false);

    const pickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*', // Permitir cualquier tipo de archivo
                copyToCacheDirectory: true
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                setArchivo(result.assets[0]);
            }
        } catch (error) {
            console.error('Error al seleccionar documento:', error);
            Alert.alert('Error', 'No se pudo seleccionar el archivo');
        }
    };

    const guardarDocumento = async () => {
        if (!titulo.trim()) {
            Alert.alert('Error', 'El título es requerido');
            return;
        }

        if (!contenido.trim() && !archivo) {
            Alert.alert('Error', 'Debes ingresar contenido de texto o subir un archivo');
            return;
        }

        setLoading(true);
        try {
            const formData = new FormData();
            formData.append('titulo', titulo);
            formData.append('descripcion', descripcion);
            formData.append('tipo', tipo);
            formData.append('contenido', contenido);
            formData.append('esNacional', esNacional ? 'true' : 'false');

            if (archivo) {
                formData.append('archivo', {
                    uri: archivo.uri,
                    name: archivo.name,
                    type: archivo.mimeType || 'application/octet-stream'
                });
            }

            const response = await api.post('/documentos', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            if (response.data.success) {
                Alert.alert(
                    'Éxito',
                    'Documento creado correctamente',
                    [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
            }
        } catch (error) {
            console.error('Error al guardar documento:', error);
            Alert.alert('Error', 'No se pudo guardar el documento');
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={[COLORS.secondary, COLORS.primary]}
                style={styles.header}
            >
                <View style={styles.headerContent}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                        <Text style={styles.backIcon}>←</Text>
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Nuevo Documento</Text>
                </View>
            </LinearGradient>

            <ScrollView style={styles.content}>
                <View style={styles.formCard}>
                    <NacionalSwitch value={esNacional} onValueChange={setEsNacional} />

                    <Input
                        label="Título *"
                        value={titulo}
                        onChangeText={setTitulo}
                        placeholder="Ej: Regla de la JUFRA"
                    />

                    <Input
                        label="Descripción Corta"
                        value={descripcion}
                        onChangeText={setDescripcion}
                        placeholder="Ej: Aprobada por Pablo VI en 1978"
                    />

                    <Text style={styles.label}>Tipo de Documento</Text>
                    <View style={styles.pickerContainer}>
                        <Picker
                            selectedValue={tipo}
                            onValueChange={(itemValue) => setTipo(itemValue)}
                            style={[styles.picker, { color: '#1A1A1A' }]}
                            dropdownIconColor="#424242"
                        >
                            <Picker.Item color="#1A1A1A" label="Regla" value="regla" />
                            <Picker.Item color="#1A1A1A" label="Constituciones Generales" value="ccgg" />
                            <Picker.Item color="#1A1A1A" label="Estatuto Nacional" value="estatuto" />
                            <Picker.Item color="#1A1A1A" label="Material Formativo" value="formacion" />
                            <Picker.Item color="#1A1A1A" label="Otro" value="otro" />
                        </Picker>
                    </View>

                    <Text style={styles.label}>Archivo Adjunto</Text>
                    <View style={styles.fileContainer}>
                        {archivo ? (
                            <View style={styles.selectedFile}>
                                <Text style={styles.fileName} numberOfLines={1}>
                                    📄 {archivo.name}
                                </Text>
                                <TouchableOpacity onPress={() => setArchivo(null)}>
                                    <Text style={styles.removeFile}>✕</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <TouchableOpacity style={styles.uploadButton} onPress={pickDocument}>
                                <Text style={styles.uploadIcon}>📎</Text>
                                <Text style={styles.uploadText}>Seleccionar archivo (PDF, DOC, etc.)</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <Text style={styles.label}>Contenido / Notas Adicionales</Text>
                    <TextInput
                        style={styles.textArea}
                        value={contenido}
                        onChangeText={setContenido}
                        placeholder="Escribe aquí el contenido o notas sobre el archivo..."
                        multiline
                        textAlignVertical="top"
                    />

                    <Button
                        title="Guardar Documento"
                        onPress={guardarDocumento}
                        loading={loading}
                        style={styles.submitButton}
                    />
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.cream,
    },
    header: {
        paddingTop: 50,
        paddingBottom: SPACING.lg,
        paddingHorizontal: SPACING.lg,
        borderBottomLeftRadius: BORDER_RADIUS.xl,
        borderBottomRightRadius: BORDER_RADIUS.xl,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        marginRight: SPACING.md,
    },
    backIcon: {
        fontSize: 24,
        color: COLORS.white,
    },
    headerTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: 'bold',
        color: COLORS.white,
    },
    content: {
        padding: SPACING.lg,
    },
    formCard: {
        backgroundColor: COLORS.white,
        padding: SPACING.lg,
        borderRadius: BORDER_RADIUS.lg,
        ...SHADOWS.medium,
        marginBottom: SPACING.xl,
    },
    label: {
        fontSize: FONT_SIZES.sm,
        fontWeight: 'bold',
        color: COLORS.darkGray,
        marginBottom: SPACING.xs,
        marginTop: SPACING.md,
    },
    pickerContainer: {
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        borderRadius: BORDER_RADIUS.md,
        backgroundColor: COLORS.offWhite,
        marginBottom: SPACING.sm,
    },
    picker: {
        height: 50,
    },
    textArea: {
        borderWidth: 1,
        borderColor: COLORS.lightGray,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        backgroundColor: COLORS.offWhite,
        fontSize: FONT_SIZES.md,
        minHeight: 300,
    },
    submitButton: {
        marginTop: SPACING.xl,
    },
    fileContainer: {
        marginBottom: SPACING.md,
    },
    uploadButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.offWhite,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderStyle: 'dashed',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        height: 60,
    },
    uploadIcon: {
        fontSize: 24,
        marginRight: SPACING.sm,
    },
    uploadText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.primary,
        fontWeight: 'bold',
    },
    selectedFile: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: COLORS.offWhite,
        borderWidth: 1,
        borderColor: COLORS.success,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
    },
    fileName: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.black,
        marginRight: SPACING.sm,
    },
    removeFile: {
        fontSize: FONT_SIZES.lg,
        color: COLORS.error,
        fontWeight: 'bold',
        padding: 4,
    },
});

export default CrearDocumentoScreen;
