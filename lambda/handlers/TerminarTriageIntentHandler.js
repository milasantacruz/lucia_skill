const Alexa = require('ask-sdk-core');

const TerminarTriageIntentHandler = {
  canHandle(handlerInput) {
    // Se activa solo si el intent es TerminarTriageIntent
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'TerminarTriageIntent';
  },
  handle(handlerInput) {
    const { attributesManager, responseBuilder } = handlerInput;
    const sessionAttributes = attributesManager.getSessionAttributes();

    console.log('🚪 TerminarTriageIntentHandler: El usuario ha solicitado salir del triage.');

    // Limpiar los atributos de sesión relacionados con el triage
    sessionAttributes.triageState = 'completado'; // O 'cancelado' para diferenciar
    sessionAttributes.triageSessionId = null;
    sessionAttributes.triageLastUpdate = new Date().toISOString();
    sessionAttributes.ultimaPreguntaTriage = null;
    
    // Guardar los atributos de sesión actualizados
    attributesManager.setSessionAttributes(sessionAttributes);

    // Mensaje de despedida del modo triage
    const speakOutput = 'Entendido. He finalizado la sesión de triage médico. Si necesitas algo más, solo tienes que pedirlo.';

    return responseBuilder
      .speak(speakOutput)
      .withShouldEndSession(false) // Mantenemos la sesión de la skill abierta por si quiere hacer otra cosa
      .getResponse();
  },
};

module.exports = TerminarTriageIntentHandler;