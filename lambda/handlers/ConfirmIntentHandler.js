
const { createReminder } = require('../reminders_helpers');
const { createMedication } = require('../medications_helpers');

async function getTimeZone(handlerInput) {
    const serviceClientFactory = handlerInput.serviceClientFactory;
    const deviceId = handlerInput.requestEnvelope.context.System.device.deviceId;
    const upsServiceClient = serviceClientFactory.getUpsServiceClient();
    try {
        return await upsServiceClient.getSystemTimeZone(deviceId);
    } catch (error) {
        console.error('Error getting timezone:', error);
        return 'America/New_York'; 
    }
}

async function configureItems(handlerInput, items, createItemFunction) {
    const { serviceClientFactory, attributesManager } = handlerInput;
    const sessionAttributes = attributesManager.getSessionAttributes();
    const { currentSeniorName, currentReminderType } = sessionAttributes;
    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
    const timeZoneId = await getTimeZone(handlerInput);
    
    const itemPromises = items.map(item => createItemFunction(sessionAttributes, currentSeniorName, item, reminderClient, timeZoneId, currentReminderType));
    const speechTextsArray = await Promise.all(itemPromises);
    
    return speechTextsArray.filter(text => text !== null).join(' ');
}

const ConfirmIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.YesIntent';
    },
    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const { currentService, reminders, medicamentos } = sessionAttributes;
        let speechText = '';

        try {
            if (currentService === 'recordatorios' && reminders) {
                const configuredRemindersText = await configureItems(handlerInput, reminders, createReminder);
                speechText = `¡Genial! He configurado los recordatorios. ${configuredRemindersText}`;
            } else if (currentService === 'medicamentos' && medicamentos) {
                const configuredMedsText = await configureItems(handlerInput, medicamentos, createMedication);
                speechText = `¡Perfecto! He configurado los medicamentos. ${configuredMedsText}`;
            } else {
                speechText = 'Lo siento, no he encontrado qué configurar. Por favor, inténtalo de nuevo.';
            }
        } catch (error) {
            console.error('Error in ConfirmIntentHandler:', error);
            speechText = 'Lo siento, hubo un problema al configurar los elementos. Por favor, inténtalo de nuevo más tarde.';
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};

module.exports = ConfirmIntentHandler;