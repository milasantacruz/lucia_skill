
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

/**
 * Une una lista de strings en una frase gramaticalmente correcta.
 * Ejemplo: ['a', 'b', 'c'] => "a, b y c"
 * @param {string[]} array - La lista de strings.
 * @returns {string} La frase construida.
 */
function joinArrayWithAnd(array) {
    if (!array || array.length === 0) return '';
    if (array.length === 1) return array[0];
    if (array.length === 2) return array.join(' y ');
    return `${array.slice(0, -1).join(', ')} y ${array[array.length - 1]}`;
}


async function configureItems(handlerInput, items, createItemFunction) {
    const { serviceClientFactory, attributesManager } = handlerInput;
    const sessionAttributes = attributesManager.getSessionAttributes();
    const { currentSeniorName, currentReminderType } = sessionAttributes;
    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
    const timeZoneId = await getTimeZone(handlerInput);
    
    const itemPromises = items.map(item => createItemFunction(sessionAttributes, currentSeniorName, item, reminderClient, timeZoneId, currentReminderType));
    // La función ahora es más genérica: solo ejecuta las promesas y devuelve los resultados crudos.
    const resultsArray = await Promise.all(itemPromises);
    
    return resultsArray.filter(result => result !== null);
}

const ConfirmIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.YesIntent';
    },
    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const requestAttributes = handlerInput.attributesManager.getRequestAttributes();
        const { currentService, newReminders, skippedReminders, medicamentos, remindersCategorys } = sessionAttributes;
        let speechText = '';

        try {
            if (currentService === 'recordatorios' && newReminders) {
                const results = await configureItems(handlerInput, newReminders, createReminder);
                
                const successfulItems = [];
                const failedItems = [];

                results.forEach(result => {
                    if (result.status === 'success') {
                        successfulItems.push(result.description);
                    } else {
                        failedItems.push(result.description);
                    }
                });

                if (successfulItems.length > 0) {
                    const successMessage = successfulItems.length === 1 ? 'el recordatorio para' : 'los recordatorios para';
                    speechText += `He configurado correctamente ${successMessage} ${joinArrayWithAnd(successfulItems)}. `;
                }

                if (failedItems.length > 0) {
                    const failureMessage = failedItems.length === 1 ? 'el recordatorio para' : 'los recordatorios para';
                    speechText += `Sin embargo, no pude configurar ${failureMessage} ${joinArrayWithAnd(failedItems)}. Por favor, inténtalo de nuevo más tarde. `;
                }

                if (skippedReminders && skippedReminders.length > 0 && sessionAttributes.currentReminderType) {
                    const requestedTypes = new Set(sessionAttributes.currentReminderType.map(t => t.toLowerCase()));
                    const userSaidTodos = requestedTypes.has('todos');

                    const relevantSkippedReminders = skippedReminders.filter(
                        r => userSaidTodos || requestedTypes.has(r.category.toLowerCase())
                    );
                
                    if (relevantSkippedReminders.length > 0) {
                        const skippedDescriptions = relevantSkippedReminders.map(r => r.description);
                        const skippedMessage = relevantSkippedReminders.length === 1 ? 'el recordatorio para' : 'los recordatorios para';
                        speechText += `Omití ${skippedMessage} ${joinArrayWithAnd(skippedDescriptions)} porque ya estaba configurado.`;
                    }
                }
                
                if (speechText.trim() === '') {
                     speechText = "No había nuevos recordatorios que configurar.";
                }

            } else if (currentService === 'medicamentos' && medicamentos) {
                console.log("medicamentos:::", medicamentos);
                // La lógica de medicamentos no se ve afectada. Espera un array de strings.
                const configuredMedsTextArray = await configureItems(handlerInput, medicamentos, createMedication);
                const configuredMedsText = configuredMedsTextArray.join(' ');
                speechText = requestAttributes.t('CONFIRM_MEDS_SUCCESS_MSG', configuredMedsText);
            } else {
                speechText = requestAttributes.t('CONFIRM_NOTHING_TO_CONFIGURE_MSG');
            }
        } catch (error) {
            console.error('Error in ConfirmIntentHandler:', error);
            speechText = requestAttributes.t('CONFIRM_ERROR_MSG');
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};

module.exports = ConfirmIntentHandler;