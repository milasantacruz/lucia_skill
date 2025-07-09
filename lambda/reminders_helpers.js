const { getReminders } = require('./lib/api_client');
const { isNameSimilar } = require("./lib/utils");
const { buildReminderRequest } = require("./lib/reminder_builder");

function handleGetRemindersError(error) {
    if (error.response) {
        console.error("Server response error:", error.response.data);
        console.error("Status code:", error.response.status);
        console.error("Headers:", error.response.headers);
    } else if (error.request) {
        console.error("No response received:", error.request);
    } else {
        console.error("Error setting up the request:", error.message);
    }
    console.error("Config:", error.config);

    const speechText =
        "Lo sentimos, hubo un error al recuperar tus recordatorios. Por favor inténtalo de nuevo más tarde..";
    return speechText;
}

async function parseReminders(
    reminders,
    serviceClientFactory,
    attributesManager,
    seniorName
) {
    var currentReminderType = [];
    var remindersCategorys = new Set();
    var sessionAttributes = attributesManager.getSessionAttributes();
    currentReminderType = sessionAttributes.currentReminderType;
    sessionAttributes.reminders = reminders;
    attributesManager.setSessionAttributes(sessionAttributes);
    reminders.map((reminder) => {
        var currentCategory = reminder.category;
        remindersCategorys.add(currentCategory);
    });

    remindersCategorys = Array.from(remindersCategorys);

    console.log("reminder_type:", currentReminderType);

    if (Array.isArray(currentReminderType) && currentReminderType.length === 0) {
        return [
            `${seniorName} tiene recordatorios de ${remindersCategorys}, dime, cual de estas categorias deseas configurar`,
        ];
    } else {
        if (currentReminderType[0] === "recordatorios") {
            sessionAttributes.currentReminderType = remindersCategorys;
            attributesManager.setSessionAttributes(sessionAttributes);
            return [
                `${seniorName} tiene recordatorios de ${remindersCategorys}. Deseas configurarlos todos?`,
            ];
        } else {
            return [
                `Voy a configurar ${currentReminderType.join(
                    ", "
                )} para ${seniorName} , ¿Estas de acuerdo?`,
            ];
        }
    }
}

async function createReminder(
    sessionAttributes,
    senior,
    reminder,
    reminderClient,
    timeZoneId,
    currentReminderType
) {
    if (!currentReminderType || !Array.isArray(currentReminderType)) {
        return `Lo siento, no he podido configurar el recordatorio. Las categorias no coinciden.`;
    }

    const categoryMatches = currentReminderType.some(type => reminder.category.toLowerCase().indexOf(type.toLowerCase()) !== -1);

    if (!categoryMatches) {
        return null;
    }
    console.log("sessionAttributes:::", sessionAttributes);
    console.log("reminder:::", reminder);
   // console.log("senior:::", senior);
   // console.log("timeZoneId:::", timeZoneId);
   // console.log("currentReminderType:::", currentReminderType);

    const reminderText = reminder.description;
    const existe = false;
    if(sessionAttributes.currentTitles.isArray && sessionAttributes.currentTitles.length > 0){
        existe = isNameSimilar(sessionAttributes.currentTitles, `${reminderText} -${senior}-`, {}, sessionAttributes);
    }

    if (existe) {
        return `Ya existe un recordatorio para ${senior} con el titulo ${reminderText}`;
    }

    const reminderRequest = buildReminderRequest(reminder, senior, timeZoneId);

    // Si el reminderRequest es null, significa que el recordatorio está en el pasado y debe ser ignorado.
    if (!reminderRequest) {
        return null;
    }

    try {
        const reminderResponse = await reminderClient.createReminder(reminderRequest);
        console.log("reminderResponse:", reminderResponse);
        return `He configurado un recordatorio para ti con el título: ${reminderText}.`;
    } catch (error) {
        console.error("Error creating reminder:", error);
        if (error.name === 'ServiceException' && (error.code === 400 || error.code === 404)) { // Ejemplo de códigos de error
            return `El recordatorio para "${reminderText}" se omitió debido a un error de formato o porque la fecha ya pasó.`;
        }
        return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${reminderText}".`;
    }
}

async function processReminders(handlerInput, seniorName) {
    const { serviceClientFactory } = handlerInput;
    const accessToken = handlerInput.requestEnvelope.context.System.user.accessToken;
    const attributesManager = handlerInput.attributesManager;
    var patients = attributesManager.getSessionAttributes().patients;
    var seniorId = "";
    var senior = patients.find(
        (patient) => patient.firstname.toLowerCase() === seniorName.toLowerCase()
    );

    if (senior) {
        seniorId = senior.id;
        try {
            const userReminders = await getReminders(accessToken, seniorId);
            if (userReminders.length > 0) {
                return await handleExistingReminders(
                    userReminders,
                    serviceClientFactory,
                    attributesManager,
                    seniorName
                );
            } else {
                return handleNoReminders();
            }
        } catch (error) {
            return handleGetRemindersError(error);
        }
    } else {
        return handleNoSenior();
    }
}

async function handleExistingReminders(
    userReminders,
    serviceClientFactory,
    attributesManager,
    seniorName
) {
    const speechTexts = await parseReminders(
        userReminders,
        serviceClientFactory,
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
