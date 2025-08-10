const axios = require("axios");

// TODO: Estos valores deberían moverse a variables de entorno para mayor seguridad y flexibilidad.
const API_BASE_URL = "https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev";

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Accept': '*/*'
    }
});

console.log('🔧 API Client configurado con baseURL:', API_BASE_URL);

/**
 * Obtiene los recordatorios para un adulto mayor específico desde la API de Lucia.
 * @param {string} accessToken - El token de acceso del usuario para autorización.
 * @param {string} seniorId - El ID del adulto mayor.
 * @returns {Promise<Array>} Una promesa que resuelve a un array de recordatorios.
 */
async function getReminders(accessToken, seniorId) {
    console.log(`Buscando recordatorios para el senior ID: ${seniorId}`);
    try {
        const response = await apiClient.get(`/lambda/reminders?patient_id=${seniorId}`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });
        console.log('Recordatorios obtenidos con éxito.');
        return response.data;
    } catch (error) {
        console.error("Error al obtener recordatorios desde la API:", error.message);
        // relanzamos el error para que la función que llama pueda manejarlo apropiadamente.
        throw error;
    }
}

/**
 * Obtiene los medicamentos para un adulto mayor específico desde la API de Lucia.
 * @param {string} accessToken - El token de acceso del usuario para autorización.
 * @param {string} seniorId - El ID del adulto mayor.
 * @returns {Promise<Array>} Una promesa que resuelve a un array de medicamentos.
 */
async function getMedicamentos(accessToken, seniorId) {
    console.log(`Buscando medicamentos para el senior ID: ${seniorId}`);
    try {
        const response = await apiClient.get(`/lambda/inventario?patient_id=${seniorId}`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });
        console.log('Medicamentos obtenidos con éxito.');
        return response.data;
    } catch (error) {
        console.error("Error al obtener medicamentos desde la API:", error.message);
        throw error;
    }
}

/**
 * Realiza una consulta de triage médico mediante IA conversacional.
 * @param {string} accessToken - El token de acceso del usuario para autorización.
 * @param {string} sessionId - ID de sesión del triage (vacío para nueva sesión).
 * @param {string} userMessage - Mensaje del usuario con síntomas o respuestas.
 * @returns {Promise<Object>} Una promesa que resuelve a un objeto con session_id y output_text.
 */
async function getTriage(accessToken, sessionId = "", userMessage) {
    console.log('🎯 === INICIO getTriage ===');
    console.log(`📝 Iniciando consulta de triage - Session ID: ${sessionId || 'nueva sesión'}`);
    console.log(`💬 Mensaje del usuario: ${userMessage}`);
    console.log(`🔑 Access Token: ${accessToken ? 'Presente' : 'Ausente'}`);
    console.log(`🔑 Access Token length: ${accessToken ? accessToken.length : 0}`);
    
    // ✅ Configuración de timeout para IA médica
    const TRIAGE_TIMEOUT = 25000; // 25 segundos para APIs de IA médica
    console.log(`⏱️ Timeout configurado: ${TRIAGE_TIMEOUT/1000} segundos`);
    
    try {
        // Validar parámetros de entrada
        if (!accessToken || accessToken.trim() === '') {
            throw new Error('Token de acceso requerido para triage médico');
        }
        
        if (!userMessage || userMessage.trim() === '') {
            throw new Error('Mensaje del usuario requerido para triage médico');
        }
        
        const requestBody = {
            session_id: sessionId || "",
            input_text: userMessage
        };
        
        console.log('📤 Request Body:', JSON.stringify(requestBody, null, 2));
        console.log('🔗 URL:', `${API_BASE_URL}/triage`);
                console.log('📋 Headers:', {
            'Authorization': `Bearer ${accessToken.substring(0, 20)}...`,
            //'Content-Type': 'application/json'
        });
        
        console.log('🚀 Iniciando llamada POST a /triage...');
        console.log('🔍 Verificando configuración del apiClient...');
        console.log('🔍 apiClient baseURL:', apiClient.defaults.baseURL);
        console.log('🔍 apiClient timeout:', apiClient.defaults.timeout);
        
        // Prueba de conectividad básica
        console.log('🔍 Probando conectividad básica...');
        try {
            const testResponse = await apiClient.get('/lambda/reminders?patient_id=67', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                },
                timeout: 5000
            });
            console.log('✅ Conectividad básica OK - Status:', testResponse.status);
        } catch (testError) {
            console.log('⚠️ Conectividad básica falló:', testError.message);
        }
        
        // Prueba específica del endpoint /triage con GET
        console.log('🔍 Probando endpoint /triage con GET...');
        try {
            const triageTestResponse = await apiClient.get('/triage', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                },
                timeout: 8000
            });
            console.log('✅ Endpoint /triage responde a GET - Status:', triageTestResponse.status);
        } catch (triageTestError) {
            console.log('⚠️ Endpoint /triage no responde a GET:', triageTestError.message);
            if (triageTestError.response) {
                console.log('⚠️ Status:', triageTestError.response.status);
            }
        }
        
        // POST con retry logic para APIs lentas - OPTIMIZADO PARA IA MÉDICA
        let response;
        let retryCount = 0;
        const maxRetries = 1; // ✅ Reducido de 2 a 1 para evitar delay extra
        
        while (retryCount <= maxRetries) {
            try {
                console.log(`📡 Intentando POST (intento ${retryCount + 1}/${maxRetries + 1}) con timeout de ${TRIAGE_TIMEOUT/1000} segundos...`);
                console.log(`📡 URL completa: ${API_BASE_URL}/triage`);
                console.log(`📡 Request Body: ${JSON.stringify(requestBody)}`);
                console.log(`📡 Headers: Authorization: Bearer ${accessToken.substring(0, 20)}...`);
                
                const startTime = Date.now();
                response = await apiClient.post('/triage', requestBody, {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    },
                    timeout: TRIAGE_TIMEOUT // ✅ 25 segundos timeout para IA médica
                });
                const endTime = Date.now();
                
                console.log(`✅ POST completado exitosamente en ${endTime - startTime}ms`);
                console.log(`✅ Response Status: ${response.status}`);
                console.log(`✅ Response Headers: ${JSON.stringify(response.headers)}`);
                break; // Salir del loop si es exitoso
            } catch (postError) {
                retryCount++;
                console.error(`❌ Error en POST (intento ${retryCount}/${maxRetries + 1}):`, postError.message);
                console.error(`❌ Error tipo:`, typeof postError);
                console.error(`❌ Error código:`, postError.code);
                console.error(`❌ Error name:`, postError.name);
                
                // Si es el último intento, lanzar el error
                if (retryCount > maxRetries) {
                    // Manejo específico de timeout mejorado
                    if (postError.code === 'ECONNABORTED') {
                        console.error(`❌ TIMEOUT: La API de triage tardó más de ${TRIAGE_TIMEOUT/1000} segundos en responder`);
                        
                        // Fallback mejorado: Respuesta contextual para mantener la conversación
                        console.log('🔄 Aplicando fallback inteligente...');
                        
                        const fallbackResponse = {
                            session_id: sessionId || `fallback_${Date.now()}`,
                            output_text: `He recibido tu consulta médica. El sistema está procesando información compleja sobre tus síntomas.`,
                            completed: false,
                            fallback: true, // ✅ Marcar como fallback para tracking
                            next_question: "¿Desde cuándo presentas estos síntomas?"
                        };
                        
                        console.log('✅ Fallback inteligente aplicado:', JSON.stringify(fallbackResponse, null, 2));
                        return fallbackResponse;
                    }
                    
                    if (postError.response) {
                        console.error('❌ Error response status:', postError.response.status);
                        console.error('❌ Error response data:', JSON.stringify(postError.response.data, null, 2));
                        console.error('❌ Error response headers:', JSON.stringify(postError.response.headers, null, 2));
                    }
                    if (postError.request) {
                        console.error('❌ Error request:', postError.request);
                    }
                    throw postError;
                } else {
                    console.log(`🔄 Reintentando en 3 segundos... (${retryCount}/${maxRetries + 1})`);
                    await new Promise(resolve => setTimeout(resolve, 3000)); // ✅ Esperar 3 segundos antes del retry
                }
            }
        }
        
        console.log('✅ Respuesta de triage médico recibida con éxito');
        console.log('📊 Response Status:', response.status);
        console.log('📊 Response Status Text:', response.statusText);
        console.log('📊 Response Headers:', JSON.stringify(response.headers, null, 2));
        console.log('📄 Response Data (RAW):', JSON.stringify(response.data, null, 2));
        console.log('📄 Response Data Type:', typeof response.data);
        console.log('📄 Response Data Keys:', response.data ? Object.keys(response.data) : 'null/undefined');
        
        // Validar estructura de respuesta esperada
        if (!response.data) {
            console.error('❌ Respuesta vacía de la API de triage');
            throw new Error('La API de triage devolvió una respuesta vacía');
        }
        
        if (!response.data.session_id) {
            console.error('❌ Respuesta sin session_id. Keys disponibles:', Object.keys(response.data));
            console.error('❌ Respuesta completa:', JSON.stringify(response.data, null, 2));
            throw new Error('La API de triage no devolvió un session_id');
        }
        
        if (!response.data.output_text) {
            console.error('❌ Respuesta sin output_text. Keys disponibles:', Object.keys(response.data));
            console.error('❌ Respuesta completa:', JSON.stringify(response.data, null, 2));
            throw new Error('La API de triage no devolvió output_text');
        }
        
        const result = {
            session_id: response.data.session_id,
            output_text: response.data.output_text,
           // recommendations: response.data.recommendations || null,
            //completed: response.data.completed || false
        };
        
        console.log('✅ Resultado procesado exitosamente:', JSON.stringify(result, null, 2));
        console.log('🎯 === FIN getTriage (SUCCESS) ===');
        return result;

    } catch (error) {
        console.error("❌ Error al realizar consulta de triage:", error.message);
        console.error("❌ Error stack:", error.stack);
        
        // Manejo específico de errores HTTP
        if (error.response) {
            const { status, data } = error.response;
            console.error(`❌ Error HTTP ${status}:`, data);
            console.error(`❌ Error Response Headers:`, JSON.stringify(error.response.headers, null, 2));
            console.error(`❌ Error Response Status Text:`, error.response.statusText);
            
            // Crear error más descriptivo basado en status
            switch (status) {
                case 400:
                    throw new Error(`Datos de entrada inválidos: ${data?.message || 'Formato incorrecto'}`);
                case 401:
                    throw new Error('Token de autorización inválido o expirado');
                case 403:
                    throw new Error('No tienes permisos para acceder al servicio de triage');
                case 429:
                    throw new Error('Demasiadas consultas de triage. Intenta más tarde');
                case 503:
                    throw new Error('Servicio de triage médico temporalmente no disponible');
                default:
                    throw new Error(`Error del servidor de triage (${status}): ${data?.message || 'Error desconocido'}`);
            }
        }
        
        // Manejo de errores de red mejorado
        if (error.code === 'ECONNABORTED') {
            throw new Error(`Timeout: La consulta de triage tardó más de ${TRIAGE_TIMEOUT/1000} segundos. El servicio médico está experimentando alta demanda.`);
        }
        
        if (error.code === 'ENOTFOUND') {
            throw new Error('No se pudo conectar con el servicio de triage');
        }
        
        // Re-lanzar otros tipos de error
        console.log('🎯 === FIN getTriage (ERROR) ===');
        throw error;
    }
}

async function getUserProfile(accessToken) {
    console.log('getUserProfile triggered:::');

    try {
        const testResponse = await apiClient.get('/lambda/user', {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            },
            //timeout: 5000
        });
        console.log('✅ Conectividad básica OK - Status:', testResponse.status);
        console.log('✅ Conectividad básica OK - Status:', testResponse.data);
        return testResponse.data;
    } catch (testError) {
        console.log('⚠️ Conectividad básica falló:', testError.message);
        return null;
    }
}

module.exports = {
    getReminders,
    getMedicamentos,
    getTriage,
    getUserProfile
}; 