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

module.exports = {
    getReminders,
    getMedicamentos
}; 