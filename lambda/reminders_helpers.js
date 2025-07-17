const { getReminders } = require('./lib/api_client');
const { isNameSimilar, parseReminderTypes, joinArrayWithAnd } = require("./lib/utils");
const { buildReminderRequests } = require("./lib/reminder_builder");
const log = require("./lib/log");

function handleGetRemindersError(error) {
    log.error('Error al recuperar recordatorios desde la API', {}, error);
    // El texto para el usuario ya está centralizado en el handler que llama a esta función.
    // Esta función ahora solo se encarga del logging.
}

async function parseReminders(
    reminders,
    serviceClientFactory,
    attributesManager,
    seniorName
) {
    const sessionAttributes = attributesManager.getSessionAttributes();

    // PASO 1: Obtener los recordatorios que ya existen en Alexa
    const reminderApiClient = serviceClientFactory.getReminderManagementServiceClient();
    const alexaRemindersResponse = await reminderApiClient.getReminders();
    const alexaRemindersText = new Set(
        alexaRemindersResponse.alerts.map(r => r.alertInfo.spokenInfo.content[0].text.toLowerCase())
    );

    // PASO 2: Filtrar para quedarnos solo con los recordatorios nuevos
    const recordatoriosParaCrear = reminders.filter(
        reminder => !alexaRemindersText.has((reminder.description || '').toLowerCase())
    );
    
    log.info('Recordatorios filtrados', {
        totalFromLucia: reminders.length,
        totalFromAlexa: alexaRemindersText.size,
        nuevosParaCrear: recordatoriosParaCrear.length
    });

    // PASO 3: Generar la respuesta adecuada
    if (recordatoriosParaCrear.length === 0) {
        return ["Veo que todos los recordatorios de esta categoría ya están configurados en Alexa. No hay nada nuevo que añadir."];
    }
    
    // PASO 4: Actualizar la sesión con los nuevos recordatorios y construir el mensaje de confirmación
    sessionAttributes.reminders = recordatoriosParaCrear;
    sessionAttributes.currentService = "recordatorios";
    attributesManager.setSessionAttributes(sessionAttributes);
    
    const descriptions = recordatoriosParaCrear.map(r => r.description);
    const plural = recordatoriosParaCrear.length > 1;
    const speechText = `He encontrado ${recordatoriosParaCrear.length} nuevo${plural ? 's' : ''} recordatorio${plural ? 's' : ''} para configurar: ${joinArrayWithAnd(descriptions)}. ¿Quieres que los cree?`;
    
    return [speechText];
}

async function createReminder(
    sessionAttributes,
    senior,
    reminderData, // Renombrado para mayor claridad
    reminderClient,
    timeZoneId,
    currentReminderType
) {
    console.log("currentReminderType:", currentReminderType);
    
    // Validamos que el array de tipos solicitados por el usuario exista y no esté vacío.
    if (!currentReminderType || !Array.isArray(currentReminderType) || currentReminderType.length === 0) {
        log.warn('createReminder fue llamado sin un currentReminderType válido.', { reminderData });
        return `Lo siento, no he podido configurar el recordatorio porque no se especificó qué tipo de recordatorio crear.`;
    }

    // Normalizamos ambas cadenas para una comparación robusta e insensible a mayúsculas/acentos.
    const normalizedRequestedTypes = currentReminderType.map(t => t.toLowerCase());
    const normalizedReminderCategory = reminderData.category.toLowerCase();

    // La validación correcta:
    // 1. Si el usuario pidió "todos", se considera una coincidencia.
    // 2. Si no, compruebo si la categoría de este recordatorio
    //    está incluida en la lista de las que el usuario pidió explícitamente.
    const userSaidTodos = normalizedRequestedTypes.includes('todos');
    const categoryMatches = userSaidTodos || normalizedRequestedTypes.includes(normalizedReminderCategory);
    
    if (!categoryMatches) {
        log.info('Omitiendo recordatorio porque su categoría no coincide con la solicitud del usuario.', { 
            reminderCategory: reminderData.category, 
            requestedTypes: currentReminderType 
        });
        return null; // No es un recordatorio de la categoría solicitada.
    }
   
    // Aquí usamos el nuevo builder para obtener un array de peticiones
    const reminderRequests = buildReminderRequests(reminderData, "recordatorios", senior, timeZoneId);

    if (!reminderRequests || reminderRequests.length === 0) {
        // No se generaron recordatorios (ej. todos en el pasado)
        return null;
    }

    const reminderPromises = reminderRequests.map(request => {
        log.info('Enviando la siguiente solicitud de creación de recordatorio a la API de Alexa:', { request });
        return reminderClient.createReminder(request);
    });
    const results = await Promise.allSettled(reminderPromises);

    const allSucceeded = results.every(result => result.status === 'fulfilled');

    results.forEach(result => {
        if (result.status === 'fulfilled') {
            log.info("Reminder creado con éxito:", { reminderId: result.value.alertToken });
        } else {
            log.error("Error creando reminder:", { reminderRequest: result.reason.config?.data }, result.reason);
        }
    });

    // Usamos el campo 'text' del reminderData como descripción. Asegúrate que este campo existe en tu API.
    const description = reminderData.description || 'un recordatorio'; 

    if (allSucceeded) {
        return { status: 'success', description: description };
    } else {
        return { status: 'failure', description: description };
    }
}

/**
 * Une una lista de strings en una frase gramaticalmente correcta.
 * Ejemplo: ['a', 'b', 'c'] => "a, b y c"
 * @param {string[]} array - La lista de strings.
 * @returns {string} La frase construida.
 */
function joinArrayWithAnd(array) {
    if (!array || array.length === 0) return '';
    if (array.length === 1) return `'${array[0]}'`; // Añade comillas simples
    if (array.length === 2) return `'${array[0]}' y '${array[1]}'`;
    return `${array.slice(0, -1).map(item => `'${item}'`).join(', ')} y '${array[array.length - 1]}'`;
}


async function processReminders(handlerInput, seniorName) {
    const { serviceClientFactory, attributesManager } = handlerInput;
    const accessToken = handlerInput.requestEnvelope.context.System.user.accessToken;
    const sessionAttributes = attributesManager.getSessionAttributes();
    const requestAttributes = attributesManager.getRequestAttributes();

    log.info('Iniciando processReminders', { seniorName });
    const patients = sessionAttributes.patients;
    const senior = patients.find(
        (patient) => patient.firstname.toLowerCase() === seniorName.toLowerCase()
    );

    if (!senior) {
        return handleNoSenior();
    }

    try {
        // PASO 1: Obtener recordatorios de AMBAS fuentes en paralelo
        const reminderApiClient = serviceClientFactory.getReminderManagementServiceClient();
        const [userRemindersFromLucia, alexaRemindersResponse] = await Promise.all([
            getReminders(accessToken, senior.id),
            reminderApiClient.getReminders()
        ]);
        
        const alexaRemindersText = new Set(
            alexaRemindersResponse.alerts.map(r => r.alertInfo.spokenInfo.content[0].text.toLowerCase())
        );

        // PASO 2: Filtrar los recordatorios que ya existen en Alexa
        const nuevosRecordatorios = userRemindersFromLucia.filter(
            reminder => !alexaRemindersText.has(reminder.description.toLowerCase())
        );

        log.info('Recordatorios filtrados', {
            totalFromLucia: userRemindersFromLucia.length,
            totalFromAlexa: alexaRemindersText.size,
            nuevosParaCrear: nuevosRecordatorios.length
        });
        
        // PASO 3: Generar el mensaje de confirmación y actualizar la sesión
        if (nuevosRecordatorios.length > 0) {
            sessionAttributes.reminders = nuevosRecordatorios;
            sessionAttributes.currentService = "recordatorios";
            attributesManager.setSessionAttributes(sessionAttributes);

            const descriptions = nuevosRecordatorios.map(r => r.description);
            const plural = nuevosRecordatorios.length > 1;
            
            const speechText = `He encontrado ${nuevosRecordatorios.length} nuevo${plural ? 's' : ''} recordatorio${plural ? 's' : ''} para configurar: ${joinArrayWithAnd(descriptions)}. ¿Quieres que los cree?`;
            return speechText;

        } else {
            return "Veo que todos los recordatorios para esta categoría ya están configurados en Alexa. No hay nada nuevo que añadir.";
        }

    } catch (error) {
        log.error("Error en processReminders", error);
        return requestAttributes.t('GET_REMINDERS_ERROR_MSG');
    }
}

function handleNoSenior() {
    return "El Adulto Mayor no se encuentra registrado. Por favor, regístralo desde la aplicación de Lucia.";
}

module.exports = {
    handleGetRemindersError,
    createReminder,
    processReminders,
};
