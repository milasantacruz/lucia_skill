const Alexa = require('ask-sdk-core');

const EsperarTriageIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'EsperarTriageIntent';
  },
  
  async handle(handlerInput) {
    console.log('⏳ EsperarTriageIntent: Usuario quiere esperar la respuesta');
    
    const { responseBuilder, attributesManager } = handlerInput;
    const sessionAttributes = attributesManager.getSessionAttributes();
    
    // Verificar que estamos en estado de espera
    if (sessionAttributes.triageState !== 'esperando_respuesta') {
      return responseBuilder
        .speak('No hay ninguna consulta de triage esperando respuesta. Di "hacer triage médico" para comenzar.')
        .getResponse();
    }
    
    console.log('✅ Usuario eligió esperar, manteniendo sesión activa');
    
    // Mantener sesión activa con reprompt
    return responseBuilder
      .speak('Perfecto, mantendré la sesión activa mientras la API procesa tu consulta. Te avisaré cuando tengamos la respuesta.')
      .reprompt('La API está procesando tu consulta. Puedes decir "terminar" si cambias de opinión.')
      .withShouldEndSession(false)
      .getResponse();
  }
};

module.exports = EsperarTriageIntentHandler;
