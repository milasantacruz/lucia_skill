const AyudaIntentHandler = {
    canHandle(handlerInput) {
      return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'ayudaIntent';
    },
    handle(handlerInput) {
      const requestAttributes = handlerInput.attributesManager.getRequestAttributes();
      const speechText = requestAttributes.t('HELP_MSG');
      const repromptText = requestAttributes.t('HELP_REPROMPT');
  
      return handlerInput.responseBuilder
        .speak(speechText)
        .reprompt(repromptText)
        .getResponse();
    }
  };

  module.exports = AyudaIntentHandler;
  