const Alexa = require('ask-sdk-core');
const { isAccountLinked, sendProgressiveResponse } = require('../lib/utils');
const { getTriage } = require('../lib/api_client');

const TriageMedicoIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'TriageMedicoIntent';
  },
  
  async handle(handlerInput) {
    console.log('🚀 TriageMedicoIntent iniciado - DEBUGGING');
    
    try {
      const { requestEnvelope, responseBuilder, attributesManager } = handlerInput;
      const requestAttributes = attributesManager.getRequestAttributes();
      
      console.log('✅ Handler input destructured successfully');
    
    // PUNTO 1: Validar Requisitos Previos
    
    // Paso 1.1: Verificar Account Linking
    if (!isAccountLinked(handlerInput)) {
      console.log('Usuario sin account linking');
      return responseBuilder
        .speak('Para usar el triage médico, necesitas vincular tu cuenta. Por favor, revisa la aplicación Alexa.')
        .withLinkAccountCard()
        .getResponse();
    }
    
    // Paso 1.2: Validar Token de Usuario
    const accessToken = requestEnvelope.context.System.user.accessToken;
    
    if (!accessToken || accessToken.trim() === '') {
      console.log('Token de acceso inválido o vacío');
      return responseBuilder
        .speak('Tu sesión ha expirado. Por favor, vuelve a vincular tu cuenta.')
        .withLinkAccountCard()
        .getResponse();
    }
    
    console.log('Validaciones completadas');
    
    // PUNTO 2: Inicializar Sesión de Triage
    // MOVER sessionAttributes AQUÍ para que esté disponible en todo el scope
    const sessionAttributes = attributesManager.getSessionAttributes();
    const sessionId = sessionAttributes.triageSessionId;
    console.log('Session ID:', sessionId);
    var currentSessionId = sessionId?sessionId:"";

    try {
      console.log('Iniciando consulta de triage médico...');
      
      // >>> PASO CLAVE: Enviar respuesta progresiva ANTES de la llamada a la API
      await sendProgressiveResponse(handlerInput, 'Un momento por favor, estoy conectando al asistente médico.');

      const triageResponse = await getTriage(
        accessToken, 
        currentSessionId, // session_id vacío para nueva sesión
        "Buenos días, necesito una evaluación médica"
      );
      
      console.log('Respuesta de triage recibida');
      
      // PUNTO 2: Validar Respuesta de API
      if (!triageResponse || !triageResponse.session_id || !triageResponse.output_text) {
        console.error('Respuesta malformada de la API:', triageResponse);
        return responseBuilder
          .speak('No pude procesar tu solicitud médica. Por favor, intenta de nuevo.')
          .getResponse();
      }
      
      console.log('Validación de respuesta exitosa');
      
      // PUNTO 3: Procesar Respuesta del Modelo IA
      
      // Paso 3.1: Extraer Datos de Respuesta
      const triageSessionId = triageResponse.session_id;
      const modelResponse = triageResponse.output_text;
      
      console.log('Datos extraídos - Session ID:', triageSessionId);
      console.log('Respuesta del modelo:', modelResponse);
      
      // Validar contenido válido
      if (!triageSessionId || triageSessionId.trim() === '' || !modelResponse || modelResponse.trim() === '') {
        console.error('Datos de respuesta inválidos');
        return responseBuilder
          .speak('Recibí una respuesta incompleta del servicio médico. Por favor, intenta de nuevo.')
          .getResponse();
      }
      
      // Paso 3.2: Actualizar Session Attributes
      
      sessionAttributes.triageSessionId = triageSessionId;
      sessionAttributes.triageState = "conversacion_activa";
      sessionAttributes.tokenUsuario = accessToken;
      sessionAttributes.triageStartTime = new Date().toISOString();
      sessionAttributes.ultimaPreguntaTriage = modelResponse; // Guardar la pregunta actual
      sessionAttributes.outputTextActual = modelResponse; // Guardar el output_text actual
      
      attributesManager.setSessionAttributes(sessionAttributes);
      
      console.log('Session attributes actualizados');
      
      // Paso 3.3: Preparar Respuesta de Alexa
      let speechText = modelResponse;
      
      // Validar longitud para TTS de Alexa (máximo ~8000 caracteres)
      if (speechText.length > 8000) {
        console.log('Respuesta muy larga, truncando...');
        speechText = speechText.substring(0, 7950) + '... Por favor, continúa contándome cómo te sientes.';
      }
      
      // Usar el mismo output_text como reprompt para mantener contexto
      const repromptText = modelResponse;
      
      console.log('🎯 Speech Text:', speechText);
      console.log('🎯 Reprompt Text:', repromptText);
      
      // PUNTO 4: Mantener Sesión Abierta
      
      // Paso 4.1: Configurar Response Builder
      return responseBuilder
        .speak(speechText)
        .reprompt(repromptText)
        .withShouldEndSession(false)  // Paso 4.1: Mantener sesión abierta
        .getResponse();  // Paso 4.3: Finalizar y retornar response
        
         } catch (error) {
       console.error('Error en llamada a API de triage:', error.message);
       
       // Manejo específico de timeout de triage
       if (error.name === 'TriageTimeoutError') {
         console.log('⏰ Timeout de triage detectado, preguntando al usuario si quiere esperar');
         
         // Cambiar estado de sesión a "esperando_respuesta"
         sessionAttributes.triageState = "esperando_respuesta";
         sessionAttributes.triageTimeoutAt = new Date().toISOString();
         sessionAttributes.triageOriginalMessage = "Buenos días, necesito una evaluación médica";
         sessionAttributes.triageRequestPending = true;
         attributesManager.setSessionAttributes(sessionAttributes);
         
         return responseBuilder
           .speak('La API de triage está procesando tu consulta. Di "esperar" si deseas esperar la respuesta, o "terminar" si prefieres finalizar ahora.')
           .reprompt('¿Quieres esperar la respuesta o terminar el triage?')
           .withShouldEndSession(false)
           .getResponse();
       }
       
       // Manejo específico de cancelación de triage
       if (error.name === 'TriageCanceledError') {
         console.log('❌ Solicitud de triage cancelada, informando al usuario');
         
         return responseBuilder
           .speak('La consulta médica fue cancelada. Puedes intentar nuevamente diciendo "hacer triage médico".')
           .withShouldEndSession(false)
           .getResponse();
       }
       
       // Manejo de errores específicos
       if (error.code === 'ECONNABORTED' || error.code === 'ENOTFOUND') {
         return responseBuilder
           .speak('Lo siento, hay problemas de conexión. Intenta más tarde.')
           .getResponse();
       }
       
       if (error.response && error.response.status === 401) {
         return responseBuilder
           .speak('Tu sesión ha expirado. Por favor, vuelve a vincular tu cuenta.')
           .withLinkAccountCard()
           .getResponse();
       }
       
       return responseBuilder
         .speak('Lo siento, no pude conectar con el servicio médico. Intenta más tarde.')
         .getResponse();
     }
    
  } catch (globalError) {
    console.error('❌ ERROR GLOBAL en TriageMedicoIntent:', globalError);
    console.error('❌ Stack trace:', globalError.stack);
    
    return handlerInput.responseBuilder
      .speak('Lo siento, hubo un error inesperado en el triage médico. Por favor, intenta de nuevo.')
      .getResponse();
  }
  }
};

module.exports = TriageMedicoIntentHandler;