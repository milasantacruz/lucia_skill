const NegateIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.NoIntent';
    },

    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const requestAttributes = handlerInput.attributesManager.getRequestAttributes();
        const currentService = sessionAttributes.currentService;
        const seniorName = sessionAttributes.currentSeniorName;
        const currentReminderType = sessionAttributes.currentReminderType;
        let speakOutput = "";

        if (currentService === 'recordatorios') {
            speakOutput = requestAttributes.t('NEGATE_REMINDERS_MSG', seniorName, currentReminderType);
        }


        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .getResponse();
    }
}

module.exports = NegateIntentHandler;