const axios = require("axios");

// TODO: Estos valores deberían moverse a variables de entorno para mayor seguridad y flexibilidad.
const API_BASE_URL = "https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev";

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Accept': '*/*'
    },
    timeout: 6000 // Timeout global del apiClient: 5 segundos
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
    const TRIAGE_TIMEOUT = 6000; // Timeout específico de triage: 5 segundos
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
        
        // POST directo sin retry - ⚠️ Máximo 5s para evitar timeout de sesión de Alexa
        console.log(`📡 Iniciando POST con timeout de ${TRIAGE_TIMEOUT/1000} segundos...`);
        console.log(`📡 URL completa: ${API_BASE_URL}/triage`);
        console.log(`📡 Request Body: ${JSON.stringify(requestBody)}`);
        
        // AbortController adicional - Doble protección contra timeouts
        const abortController = new AbortController();
        const timeoutId = setTimeout(() => {
            console.log('⏰ Timeout de AbortController activado - Lanzando abort()');
            abortController.abort();
        }, TRIAGE_TIMEOUT);
        
        const startTime = Date.now();
        console.log(`📡 Iniciando POST con timeout de ${TRIAGE_TIMEOUT/1000}s y AbortController de ${TRIAGE_TIMEOUT/1000}s`);
        
        try {
            const response = await apiClient.post('/triage', requestBody, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                },
                timeout: TRIAGE_TIMEOUT,
                signal: abortController.signal
            });
            const endTime = Date.now();
            
            // Limpiar timeout si la respuesta fue exitosa
            clearTimeout(timeoutId);
            console.log(`✅ POST completado exitosamente en ${endTime - startTime}ms`);
            console.log(`✅ Response Status: ${response.status}`);
            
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
                console.error('❌ Respuesta sin output_text. Keys disponibles:', Object.stringify(response.data, null, 2));
                throw new Error('La API de triage no devolvió output_text');
            }
            
            const result = {
                session_id: response.data.session_id,
                output_text: response.data.output_text,
            };
            
            console.log('✅ Resultado procesado exitosamente:', JSON.stringify(result, null, 2));
            console.log('🎯 === FIN getTriage (SUCCESS) ===');
            return result;

        } catch (error) {
            const endTime = Date.now();
            const totalTime = endTime - startTime;
            
            console.error("❌ Error al realizar consulta de triage:", error.message);
            console.error("❌ Error stack:", error.stack);
            console.error(`⏱️ Tiempo total transcurrido: ${totalTime}ms`);
            console.error(`⏱️ Timeout configurado: ${TRIAGE_TIMEOUT}ms`);
            console.error(`⏱️ Diferencia: ${TRIAGE_TIMEOUT - totalTime}ms`);
            
            // Verificar si fue nuestro AbortController
            if (error.name === 'AbortError') {
                console.error('🔴 CANCELACIÓN POR ABORTCONTROLLER: Nuestro timeout interno se activó');
                console.error(`🔴 La API tardó ${totalTime}ms (límite: ${TRIAGE_TIMEOUT}ms)`);
            }
            
            // Verificar si fue timeout de axios
            if (error.code === 'ECONNABORTED') {
                console.error('🔴 CANCELACIÓN POR AXIOS: Timeout global de axios se activó');
                console.error(`🔴 La API tardó ${totalTime}ms (límite: ${TRIAGE_TIMEOUT}ms)`);
            }
            
            // Verificar si fue cancelación externa
            if (error.message === 'canceled' && error.name !== 'AbortError' && error.code !== 'ECONNABORTED') {
                console.error('🔴 CANCELACIÓN EXTERNA: La solicitud fue cancelada por el sistema o usuario');
                console.error('🔴 Posibles causas: Timeout de Alexa, interrupción del usuario, o cancelación del sistema');
            }
            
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
            if (error.code === 'ECONNABORTED' || error.name === 'AbortError') {
                console.error(`❌ TIMEOUT: La API de triage tardó más de ${TRIAGE_TIMEOUT/1000} segundos en responder`);
                console.error(`❌ Tipo de error: ${error.code || error.name || error.message}`);
                
                // Lanzar error específico para manejo en handlers
                const timeoutError = new Error('TRIAGE_TIMEOUT');
                timeoutError.name = 'TriageTimeoutError';
                timeoutError.code = 'TIMEOUT';
                timeoutError.originalMessage = userMessage;
                timeoutError.sessionId = sessionId;
                throw timeoutError;
            }
            
            // ERR_CANCELED significa que la solicitud fue cancelada, no timeout
            if (error.message === 'canceled') {
                console.error(`❌ CANCELACIÓN: La solicitud de triage fue cancelada`);
                console.error(`❌ Tipo de error: ${error.message}`);
                
                // Lanzar error específico para cancelación
                const cancelError = new Error('TRIAGE_CANCELED');
                cancelError.name = 'TriageCanceledError';
                cancelError.code = 'CANCELED';
                cancelError.originalMessage = userMessage;
                cancelError.sessionId = sessionId;
                throw cancelError;
            }
            
            if (error.code === 'ENOTFOUND') {
                throw new Error('No se pudo conectar con el servicio de triage');
            }
            
            // Re-lanzar otros tipos de error
            console.log('🎯 === FIN getTriage (ERROR) ===');
            throw error;
        }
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
        if (error.code === 'ECONNABORTED' || error.name === 'AbortError') {
            console.error(`❌ TIMEOUT: La API de triage tardó más de ${TRIAGE_TIMEOUT/1000} segundos en responder`);
            console.error(`❌ Tipo de error: ${error.code || error.name || error.message}`);
            
            // Lanzar error específico para manejo en handlers
            const timeoutError = new Error('TRIAGE_TIMEOUT');
            timeoutError.name = 'TriageTimeoutError';
            timeoutError.code = 'TIMEOUT';
            timeoutError.originalMessage = userMessage;
            timeoutError.sessionId = sessionId;
            throw timeoutError;
        }
        
        // ERR_CANCELED significa que la solicitud fue cancelada, no timeout
        if (error.message === 'canceled') {
            console.error(`❌ CANCELACIÓN: La solicitud de triage fue cancelada`);
            console.error(`❌ Tipo de error: ${error.message}`);
            
            // Lanzar error específico para cancelación
            const cancelError = new Error('TRIAGE_CANCELED');
            cancelError.name = 'TriageCanceledError';
            cancelError.code = 'CANCELED';
            cancelError.originalMessage = userMessage;
            cancelError.sessionId = sessionId;
            throw cancelError;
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