const { format, addMinutes } = require("date-fns");
const Alexa = require('ask-sdk-core');
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');

const ConfirmRemindersIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.YesIntent';
    },
    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const reminders = sessionAttributes.reminders; // TODO
        const currentService = sessionAttributes.currentService;
        const seniorName = sessionAttributes.currentSeniorName;
        const currentReminderType = sessionAttributes.currentReminderType;

        console.log("handlerInput.requestEnvelope");
        console.log(handlerInput.requestEnvelope);

        if (currentService === 'recordatorios') {
            console.log("Confirm: Si");
            // User confirmed, so configure all reminders
            const serviceClientFactory = handlerInput.serviceClientFactory;
            const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
            const timeZoneId = 'America/Argentina/Buenos_Aires';

            try {
                const reminderPromises = reminders.map(reminder => createReminder(reminder, reminderClient, timeZoneId));
                const speechTextsArray = await Promise.all(reminderPromises);
                const speechTexts = speechTextsArray.join(' ');

                console.log("speechTexts:", speechTexts);
                const speechText = `¡Genial! He configurado todos los recordatorios para ${seniorName}. ${speechTexts}`;
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .getResponse();
            } catch (error) {
                console.error('Error setting reminders:', error);
                const speechText = 'Lo siento, hubo un problema al configurar los recordatorios. Por favor, inténtalo de nuevo más tarde.';
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .getResponse();
            }
        } else {
            console.log("currentService:", currentService);
            const speechText = 'Lo siento, no puedo manejar este servicio en este momento.';
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();
        }
    }
};

async function createReminder(reminder, reminderClient, timeZoneId) {
    const reminderText = reminder.title;
    const now = new Date();
    const startDateTimeNow = utcToZonedTime(now, timeZoneId);
    const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
    const endDateTime = utcToZonedTime(reminder.end_date, timeZoneId);
    const formattedStartDateTime = format(startDateTimeNow, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const formattedEndDateTime = format(endDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const recurrence = reminder.recurrence;
    const rruleArray = JSON.parse(recurrence.replace(/\\"/g, '"'));

    const cleanedRruleArray = rruleArray.map(rule => rule.replace("RRULE:", "").replace(/INTERVAL=\d+;?/g, ''));
//TODO: SI CURRENTREMINDERTYPE CONTAINS REMINDER.CATEGORY, CREAR REMINDER
    console.log("recurrenceRule despues:", cleanedRruleArray);
    const reminderRequest = {
        requestTime: new Date().toISOString(),
        trigger: {
            type: 'SCHEDULED_ABSOLUTE',
            timeZoneId: timeZoneId,
            scheduledTime: formattedStartDateTime,
            recurrence: {
                startDateTime: formattedStartDateTime,
                endDateTime: formattedEndDateTime,
                recurrenceRules: cleanedRruleArray,
            },
        },
        alertInfo: {
            spokenInfo: {
                content: [{ locale: "es-ES", text: reminderText }],
            },
        },
        pushNotification: {
            status: "ENABLED",
        },
    };

    try {
        const reminderResponse = await reminderClient.createReminder(reminderRequest);
        console.log("reminderResponse:", reminderResponse);
        return `He configurado un recordatorio recurrente para ti con el título: ${reminderText} para ${formattedStartDateTime}.`;
    } catch (error) {
        console.error('Error creating reminder:', error);
        if (error.name === 'ServiceException') {
            return `Lo siento, tuve problemas al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        } else {
            return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        }
    }
}

module.exports = ConfirmRemindersIntentHandler;