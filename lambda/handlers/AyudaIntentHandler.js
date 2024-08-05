const AyudaIntentHandler = {
    canHandle(handlerInput) {
      return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'ayudaIntent';
    },
    handle(handlerInput) {
      const speechText = 'Con la habilidad "Lucia Te Cuida", puedes programar recordatorios para medicamentos, citas médicas y cumpleaños. También puedes realizar un triaje médico para obtener recomendaciones rápidas. ¿Hay algo específico en lo que pueda ayudarte?';
  
      return handlerInput.responseBuilder
        .speak(speechText)
        .reprompt(speechText)
        .getResponse();
    }
  };

  module.exports = AyudaIntentHandler;
  