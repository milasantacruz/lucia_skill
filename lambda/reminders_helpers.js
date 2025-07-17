const { getReminders } = require('./lib/api_client');
const { isNameSimilar } = require("./lib/utils");
const { buildReminderRequests } = require("./lib/reminder_builder");
const log = require("./lib/log");

function handleGetRemindersError(error) {
    log.error('Error al recuperar recordatorios desde la API', {}, error);
    // El texto para el usuario ya está centralizado en el handler que llama a esta función.
    // Esta función ahora solo se encarga del logging.
}

async function parseReminders(
    reminders,
    skippedReminders,
    attributesManager,
    seniorName
) {
    var currentReminderType = [];
    var remindersCategorys = new Set();
    var sessionAttributes = attributesManager.getSessionAttributes();
    currentReminderType = sessionAttributes.currentReminderType;
    sessionAttributes.newReminders = reminders;
    sessionAttributes.skippedReminders = skippedReminders;
    sessionAttributes.currentService = "recordatorios";
    
    reminders.map((reminder) => {
        var currentCategory = reminder.category;
        remindersCategorys.add(currentCategory);
    });

    remindersCategorys = Array.from(remindersCategorys);
    sessionAttributes.remindersCategorys = remindersCategorys;
    console.log("reminder_type:", currentReminderType);
    console.log("remindersCategorys:", remindersCategorys);
    
    attributesManager.setSessionAttributes(sessionAttributes);

    if (Array.isArray(remindersCategorys) && remindersCategorys.length > 1) {
         // Verificamos si el usuario ha solicitado "todos" o si las categorías específicas son válidas.
         const userSaidTodos = currentReminderType && currentReminderType.map(t => t.toLowerCase()).includes('todos');

        
        // Verificamos si el usuario ha solicitado categorías específicas y si estas son válidas.
        const allRequestedCategoriesExist = userSaidTodos || (currentReminderType && currentReminderType.length > 0 &&
            currentReminderType.every(type => remindersCategorys.map(c => c.toLowerCase()).includes(type.toLowerCase())));

        console.log("allRequestedCategoriesExist:", allRequestedCategoriesExist);
        if (allRequestedCategoriesExist) {
            // Si las categorías solicitadas existen (o si se pidió "todos"), confirmamos la acción.
            const typesToConfirm = userSaidTodos ? "todos los recordatorios" : currentReminderType.join(", ");
            return [
                `Voy a configurar ${typesToConfirm} para ${seniorName}, ¿estás de acuerdo?`,
            ];
        } else {
            // Si no se solicitaron categorías o alguna no existe, mostramos las disponibles.
            return [
                `${seniorName} tiene recordatorios de ${remindersCategorys.join(', ')}, dime, ¿cuál de estas categorías deseas configurar?`,
            ];
        }
    } else {
        return [
            `Voy a configurar ${remindersCategorys.join(
                ", "
            )} para ${seniorName} , ¿Estas de acuerdo?`,
        ];
    }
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

function filterNewReminders(userReminders, existingAlexaReminders) {
    log.info("Filtrando recordatorios nuevos.", { 
        totalApiReminders: userReminders.length, 
        existingAlexaRemindersCount: existingAlexaReminders.size 
    });

    const newReminders = userReminders.filter(
        (reminder) => !existingAlexaReminders.has(reminder.description)
    );

    log.info("Recordatorios a crear (después de filtrar)", { 
        count: newReminders.length, 
        reminders: newReminders.map(r => r.description) 
    });

    return newReminders;
}

async function processReminders(handlerInput, seniorName) {
    const { serviceClientFactory, attributesManager } = handlerInput;
    const accessToken = handlerInput.requestEnvelope.context.System.user.accessToken;
    log.info('Iniciando processReminders', { seniorName });

    const patients = attributesManager.getSessionAttributes().patients;
    const senior = patients.find(
        (patient) => patient.firstname.toLowerCase() === seniorName.toLowerCase()
    );

    if (!senior) {
        return handleNoSenior();
    }

    try {
        const userReminders = await getReminders(accessToken, senior.id);
        if (!userReminders || userReminders.length === 0) {
            return handleNoReminders();
        }

        const reminderServiceClient = serviceClientFactory.getReminderManagementServiceClient();
        const alexaRemindersResponse = await reminderServiceClient.getReminders();
        const rawAlexaReminders = alexaRemindersResponse.alerts.map(
            (r) => r.alertInfo.spokenInfo.content[0].text
        );
        log.info("Recordatorios existentes en Alexa (raw)", { texts: rawAlexaReminders });

        const existingAlexaReminders = new Set(
            rawAlexaReminders.map((text) =>
                text.replace(/\s*-\s*lucia\s*-.*$/i, "").trim()
            )
        );
        log.info("Recordatorios existentes en Alexa (procesados)", { texts: Array.from(existingAlexaReminders) });

        const newReminders = filterNewReminders(userReminders, existingAlexaReminders);
        const skippedReminders = userReminders.filter(
            (reminder) => existingAlexaReminders.has(reminder.description)
        );

        if (newReminders.length > 0) {
            return await handleExistingReminders(
                newReminders,
                skippedReminders, // Pasamos los recordatorios omitidos
                attributesManager,
                seniorName
            );
        } else {
            return `Todos los recordatorios para ${seniorName} ya están configurados en Alexa.`;
        }
    } catch (error) {
        handleGetRemindersError(error);
        return 'GET_REMINDERS_ERROR_MSG';
    }
}

async function handleExistingReminders(
    newReminders,
    skippedReminders,
    attributesManager,
    seniorName
) {
    const speechTexts = await parseReminders(
        newReminders,
        skippedReminders,
        attributesManager,
        seniorName
    );
    const speechText = speechTexts.join(", ");
    return speechText;
}

function handleNoReminders() {
    return "No tienes recordatorios configurados. ¿Quieres configurar un nuevo recordatorio?";
}

function handleNoSenior() {
    return "El Adulto Mayor no se encuentra registrado. Por favor, regístralo desde la aplicación de Lucia.";
}

module.exports = {
    handleGetRemindersError,
    createReminder,
    processReminders,
};
