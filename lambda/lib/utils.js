const stringSimilarity = require('string-similarity');
const axios = require('axios');

const KNOWN_MEDICAMENTOS_TYPES = [
    "Atorvastatina", "Metformina", "Aspirina", "Ibuprofeno", "Paracetamol", "Antibióticos", "Vitamina C", "Amoxicilina", "Omeprazol", "Diclofenaco", "Clamoxyl", "Ciprofloxacino", "Fluoxetina", "Loratadina", "Dexametasona", "Sertralina", "Rivotril (Clonazepam)", "Alprazolam", "Mebendazol", "Atorvastatina", "Enalapril", "Metronidazol", "Prednisona", "Tramadol", "Losartán", "Furosemida", "Ondansetrón", "Hidroclorotiazida", "Tamsulosina", "Salbutamol", "Levotiroxina", "Otros"

];

const KNOWN_REMINDER_TYPES = [
    "Consulta multimorbilidad",
    "Control médico",
    "Control cardiovascular con médico",
    "control cardiovascular con enfermera",
    "Control cardiovascular con nutricionista",
    "Control nutricional",
    "Consulta morbilidad",
    "EMPAM",
    "Inyectable",
    "Control ginecologico",
    "Consulta social",
    "Revisión de exámenes",
    "Atención dental preferente",
    "Prioritario dental",
    "Urgencia dental",
    "Teleconsulta",
    "Rehabilitacion kinesiologica",
    "Control salud mental",
    "Taller",
    "PAMA",
    "Tratamiento odontológico",
    "Examen con ayuno",
    "Examen sin ayuno",
    "Prueba de la tolerancia a la glucosa",
    "Examen VIH/VDRL",
    "Toma de electrocardiograma",
    "Lavado de oidos",
    "Espirometría",
    "Toma de pap",
    "Seguimiento de la presión arterial",
    "recordatorios",
    "recordatorios de terapias",
    "recordatorios de cumpleaños",
    "medicamentos",
    "todos",
    "ejercicios",
    "sesiones y terapias",
    "terapias",
    "cumpleaños",
    "cumple",
    "citas medicas",
    "cita",
    "turno"
];

/**
 * Envía una respuesta progresiva para mantener al usuario informado durante una operación larga.
 * @param {object} handlerInput - El objeto handlerInput de la Skill.
 * @param {string} speechOutput - El texto que Alexa debe decir.
 * @returns {Promise<void>}
 */
async function sendProgressiveResponse(handlerInput, speechOutput) {
    console.log("sendProgressiveResponse:::", speechOutput)
    try {
        const { requestEnvelope, serviceClientFactory } = handlerInput;
        const directiveServiceClient = serviceClientFactory.getDirectiveServiceClient();

        const directive = {
            header: {
                requestId: requestEnvelope.request.requestId,
            },
            directive: {
                type: 'VoicePlayer.Speak',
                speech: speechOutput,
            },
        };
        console.log("directive:::", directive)

        await directiveServiceClient.enqueue(directive);
        console.log("directive enqueued:::", directive)
    } catch (error) {
        // Si falla, lo registramos pero no detenemos el flujo principal.
        console.log(`❌ Error al enviar la respuesta progresiva: ${error.message}`);
    }
}

/**
 * Verifica si el usuario ha vinculado su cuenta de Amazon.
 * @param {object} handlerInput - El objeto handlerInput de la Skill.
 * @returns {boolean} True si la cuenta está vinculada, de lo contrario false.
 */
function isAccountLinked(handlerInput) {
    const accessToken = handlerInput.requestEnvelope.context.System.user.accessToken;
    return accessToken !== undefined;
}

/**
 * Normaliza una cadena de texto a minúsculas, sin acentos y sin espacios extra.
 * @param {string} str - La cadena a normalizar.
 * @returns {string} La cadena normalizada.
 */
function normalizeString(str) {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/**
 * Compara un nombre con un array de nombres y encuentra la coincidencia más similar
 * por encima de un umbral. Si la encuentra, actualiza el nombre en los atributos de sesión.
 * @param {string[]} nombresArray - El array de nombres contra el que comparar.
 * @param {string} nombre - El nombre a buscar.
 * @param {object} handlerInput - El objeto handlerInput para acceder a los atributos.
 * @param {object} sessionAttributes - Los atributos de sesión actuales.
 * @returns {boolean} True si se encuentra una similitud, de lo contrario false.
 */
function isNameSimilar(nombresArray, nombre, handlerInput, sessionAttributes) {
    console.log("isNameSimilar:::", nombre)
    const normalizedNombre = normalizeString(nombre);

    for (const nombreArray of nombresArray) {
        const normalizedNombreArray = normalizeString(nombreArray);
        const similarity = stringSimilarity.compareTwoStrings(normalizedNombre, normalizedNombreArray);
        if (similarity > 0.7) { // Umbral de similitud, ajustable según necesidad
            console.log("nombreArray:::");
            console.log(nombreArray);
            sessionAttributes.currentSeniorName = nombreArray;
            handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
            return true;
        }
    }
    return false;
}

/**
 * Analiza una cadena de texto para encontrar múltiples valores de tipos de recordatorios.
 * @param {string} rawValue - La cadena de texto cruda del slot.
 * @param {Array<string>} knownTypes - Un array con los valores canónicos conocidos del slot type.
 * @returns {Array<string>} Un array con los tipos de recordatorios encontrados.
 */
function parseReminderTypes(rawValue, knownTypes) {
    if (!rawValue || typeof rawValue !== 'string') {
        return [];
    }

    let normalizedInput = normalizeString(rawValue);
    const foundTypes = new Set();

    // Ordenamos los tipos conocidos por longitud, de mayor a menor, para priorizar las coincidencias más largas.
    const sortedTypes = [...knownTypes].sort((a, b) => b.length - a.length);

    let somethingFound = true;
    while (somethingFound) {
        somethingFound = false;
        for (const type of sortedTypes) {
            const normalizedType = normalizeString(type);
            if (normalizedInput.includes(normalizedType)) {
                foundTypes.add(type); // Añadimos el tipo original, no el normalizado
                // "Consumimos" la parte del string que ya hemos identificado
                normalizedInput = normalizedInput.replace(normalizedType, '').trim();
                somethingFound = true;
                break; // Rompemos el bucle for para reiniciar la búsqueda desde el principio con el string modificado
            }
        }
    }

    return Array.from(foundTypes);
}

module.exports = {
    isAccountLinked,
    normalizeString,
    isNameSimilar,
    parseReminderTypes,
    KNOWN_REMINDER_TYPES,
    sendProgressiveResponse,
    KNOWN_MEDICAMENTOS_TYPES
};
