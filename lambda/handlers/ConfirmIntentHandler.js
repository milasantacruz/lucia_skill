
const { createReminder } = require('../reminders_helpers');
const { createMedication } = require('../medications_helpers');


const ConfirmIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.YesIntent';
    },
    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const reminders = sessionAttributes.reminders; // TODO
        const medicamentos = sessionAttributes.medicamentos; 
        const currentService = sessionAttributes.currentService;
        const seniorName = sessionAttributes.currentSeniorName;
        const currentReminderType = sessionAttributes.currentReminderType;
        const currentMedicamento = sessionAttributes.currentMedicamento;

        console.log("handlerInput.requestEnvelope");
        console.log(handlerInput.requestEnvelope);

        if (currentService === 'recordatorios') {
            console.log("Confirm: Si");
            // User confirmed, so configure all reminders
            const serviceClientFactory = handlerInput.serviceClientFactory;
            const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
            const timeZoneId = 'America/Argentina/Buenos_Aires';

            try {
                const reminderPromises = reminders.map(reminder => createReminder(sessionAttributes, seniorName , reminder, reminderClient, timeZoneId,currentReminderType));
                const speechTextsArray = await Promise.all(reminderPromises);
                const speechTexts = speechTextsArray.join(' ');
                
                console.log("speechTexts:", speechTextsArray);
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
        }else if (currentService === 'medicamentos') {
            console.log("Confirm: Si");
            // User confirmed, so configure all reminders
            const serviceClientFactory = handlerInput.serviceClientFactory;
            const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
            const timeZoneId = 'America/Argentina/Buenos_Aires';

            try {
                const medicamentosPromises = medicamentos.map(medicamento => createMedication(seniorName, medicamento, reminderClient, timeZoneId,currentMedicamento));
                const speechTextsArray = await Promise.all(medicamentosPromises);
                const speechTexts = speechTextsArray.join(' ');
                
                console.log("speechTexts:", speechTextsArray);
                console.log("speechTexts:", speechTexts);
                const speechText = `¡Genial! He configurado todos los recordatorios de medicamentos para ${seniorName}. ${speechTexts}`;
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .getResponse();
            } catch (error) {
                console.error('Error setting reminders:', error);
                const speechText = 'Lo siento, hubo un problema al configurar los recordatorios de medicamentos . Por favor, inténtalo de nuevo más tarde.';
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .getResponse();
            }
        }  else {
            console.log("currentService:", currentService);
            const speechText = 'Lo siento, no puedo manejar este servicio en este momento.';
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();
        }
    }
};


module.exports = ConfirmIntentHandler;