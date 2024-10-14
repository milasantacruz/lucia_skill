const NegateIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'AMAZON.NoIntent';
    },

    async handle(handlerInput) {
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const currentService = sessionAttributes.currentService;
        const seniorName = sessionAttributes.currentSeniorName;
        const currentReminderType = sessionAttributes.currentReminderType;
        var speakOutput = "";

        if (currentService === 'recordatorios') {
            speakOutput = `${seniorName} tiene recordatorios de  ${currentReminderType}, dime, cual de estas categorias deseas configurar`;
        }


        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .getResponse();
    }
}

module.exports = NegateIntentHandler;