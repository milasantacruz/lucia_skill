const Alexa = require('ask-sdk-core');

const TerminarTriageIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'TerminarTriageIntent';
  },
  
  async handle(handlerInput) {
    console.log('🚫 TerminarTriageIntent: Usuario quiere terminar el triage');
    
    const { responseBuilder, attributesManager } = handlerInput;
    const sessionAttributes = attributesManager.getSessionAttributes();
    
    // Verificar que estamos en estado de espera o triage activo
    if (sessionAttributes.triageState !== 'esperando_respuesta' && sessionAttributes.triageState !== 'conversacion_activa') {
      return responseBuilder
        .speak('No hay ninguna sesión de triage activa para terminar.')
        .getResponse();
    }
    
    console.log('✅ Usuario eligió terminar, limpiando sesión de triage');
    
    // Limpiar session attributes relacionados con triage
    sessionAttributes.triageState = undefined;
    sessionAttributes.triageSessionId = undefined;
    sessionAttributes.triageStartTime = undefined;
    sessionAttributes.triageEndTime = undefined;
    sessionAttributes.triageTimeoutAt = undefined;
    sessionAttributes.triageOriginalMessage = undefined;
    sessionAttributes.triageRequestPending = undefined;
    sessionAttributes.ultimaPreguntaTriage = undefined;
    sessionAttributes.outputTextActual = undefined;
    sessionAttributes.vitalSigns = undefined;
    sessionAttributes.lastTriageRecommendations = undefined;
    
    attributesManager.setSessionAttributes(sessionAttributes);
    
    return responseBuilder
      .speak('Perfecto, he terminado la sesión de triage médico. Si necesitas ayuda médica en el futuro, solo di "hacer triage médico".')
      .withShouldEndSession(false)
      .getResponse();
  }
};

module.exports = TerminarTriageIntentHandler;