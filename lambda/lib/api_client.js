const axios = require("axios");

// TODO: Estos valores deberían moverse a variables de entorno para mayor seguridad y flexibilidad.
const API_BASE_URL = "https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda";

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Accept': '*/*'
    }
});

/**
 * Obtiene los recordatorios para un adulto mayor específico desde la API de Lucia.
 * @param {string} accessToken - El token de acceso del usuario para autorización.
 * @param {string} seniorId - El ID del adulto mayor.
 * @returns {Promise<Array>} Una promesa que resuelve a un array de recordatorios.
 */
async function getReminders(accessToken, seniorId) {
    console.log(`Buscando recordatorios para el senior ID: ${seniorId}`);
    try {
        const response = await apiClient.get(`/reminders?patient_id=${seniorId}`, {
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
        const response = await apiClient.get(`/inventario?patient_id=${seniorId}`, {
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
    console.log(`Iniciando consulta de triage - Session ID: ${sessionId || 'nueva sesión'}`);
    console.log(`Mensaje del usuario: ${userMessage}`);
    
    try {
        const requestBody = {
            session_id: sessionId,
            user_input: userMessage,
            timestamp: new Date().toISOString()
        };

        const response = await apiClient.post('/triage', requestBody, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });

        console.log('Respuesta de triage médico recibida con éxito.');
        
        // Validar estructura de respuesta esperada
        if (!response.data || !response.data.session_id || !response.data.output_text) {
            console.error('Respuesta malformada de la API de triage:', response.data);
            throw new Error('La API de triage devolvió una respuesta incompleta');
        }

        return {
            session_id: response.data.session_id,
            output_text: response.data.output_text,
            recommendations: response.data.recommendations || null,
            completed: response.data.completed || false
        };

    } catch (error) {
        console.error("Error al realizar consulta de triage:", error.message);
        
        // Manejo específico de errores HTTP
        if (error.response) {
            const { status, data } = error.response;
            console.error(`Error HTTP ${status}:`, data);
            
            // Crear error más descriptivo basado en status
            switch (status) {
                case 401:
                    throw new Error('Token de autorización inválido o expirado');
                case 429:
                    throw new Error('Demasiadas consultas de triage. Intenta más tarde');
                case 503:
                    throw new Error('Servicio de triage médico temporalmente no disponible');
                default:
                    throw new Error(`Error del servidor de triage (${status}): ${data?.message || 'Error desconocido'}`);
            }
        }
        
        // Re-lanzar otros tipos de error
        throw error;
    }
}

module.exports = {
    getReminders,
    getMedicamentos,
    getTriage
}; 