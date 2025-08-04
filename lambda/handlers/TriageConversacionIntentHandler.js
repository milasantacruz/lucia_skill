const Alexa = require('ask-sdk-core');
const { isAccountLinked, sendProgressiveResponse } = require('../lib/utils');
const { getTriage } = require('../lib/api_client');

const TriageConversacionIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'TriageConversacionIntent';
  },
  
  async handle(handlerInput) {
    console.log('⚡️ TriageConversacionIntentHandler: Procesando request. Redirigido:', !!handlerInput.requestEnvelope.request.intent.confirmationStatus); // <-
    const { requestEnvelope, responseBuilder, attributesManager } = handlerInput;
    const requestAttributes = attributesManager.getRequestAttributes();
    const sessionAttributes = attributesManager.getSessionAttributes();
    
    console.log('�� TriageConversacionIntent iniciado - DEBUGGING');
    
    try {
      // PUNTO 1: Validar Sesión de Triage Activa
      
      // Paso 1.1: Verificar que existe sesión de triage
      if (!sessionAttributes.triageSessionId || sessionAttributes.triageState !== 'conversacion_activa') {
        console.log('❌ No hay sesión de triage activa');
        return responseBuilder
          .speak('No detecté una sesión de triage médico activa. Di "hacer triage médico" para comenzar una evaluación.')
          .reprompt('¿Te gustaría comenzar un triage médico?')
          .getResponse();
      }
      
      // Paso 1.2: Verificar Account Linking (por seguridad)
      if (!isAccountLinked(handlerInput)) {
        console.log('❌ Usuario perdió account linking durante conversación');
        return responseBuilder
          .speak('Tu cuenta no está vinculada. Por favor, vincula tu cuenta para continuar.')
          .withLinkAccountCard()
          .getResponse();
      }
      
      // Paso 1.3: Validar Token de Usuario
      const accessToken = sessionAttributes.tokenUsuario || requestEnvelope.context.System.user.accessToken;
      
      if (!accessToken || accessToken.trim() === '') {
        console.log('❌ Token perdido durante conversación de triage');
        return responseBuilder
          .speak('Tu sesión ha expirado durante la consulta. Por favor, vuelve a vincular tu cuenta.')
          .withLinkAccountCard()
          .getResponse();
      }
      
      console.log('✅ Validaciones de sesión completadas');
      
      // PUNTO 2: Extraer Respuesta del Usuario
      
      // Paso 2.1: Extraer información de todos los slots disponibles
      const respuestaUsuario = Alexa.getSlotValue(requestEnvelope, 'respuesta_usuario');
      const parteDelCuerpo = Alexa.getSlotValue(requestEnvelope, 'parte_del_cuerpo');
      const signoVital = Alexa.getSlotValue(requestEnvelope, 'signo_vital');
      const valor = Alexa.getSlotValue(requestEnvelope, 'valor');
      
      console.log('🔍 Información extraída de slots:');
      console.log('  - respuesta_usuario:', respuestaUsuario);
      console.log('  - parte_del_cuerpo:', parteDelCuerpo);
      console.log('  - signo_vital:', signoVital);
      console.log('  - valor:', valor);
      
      // Paso 2.2: Construir respuesta coherente basada en los slots disponibles
      let finalUserResponse = '';
      const slotValues = [];
      
      // Recopilar todos los valores no vacíos
      if (respuestaUsuario && respuestaUsuario.trim() !== '') {
        slotValues.push(respuestaUsuario);
      }
      
      if (parteDelCuerpo && parteDelCuerpo.trim() !== '') {
        slotValues.push(parteDelCuerpo);
      }
      
      if (signoVital && valor && signoVital.trim() !== '' && valor.trim() !== '') {
        // Caso especial: signo vital con valor numérico
        slotValues.push(`${signoVital} ${valor}`);
      } else if (signoVital && signoVital.trim() !== '') {
        slotValues.push(signoVital);
      } else if (valor && valor.trim() !== '') {
        slotValues.push(valor);
      }
      
      // Construir respuesta final
      if (slotValues.length > 0) {
        finalUserResponse = slotValues.join(' ');
        console.log(`✅ Respuesta construida a partir de slots: "${finalUserResponse}"`);
      } else {
        // Fallback: intentar extraer del utterance completo (comportamiento anterior)
        console.log('⚠️ No se encontraron valores en slots, intentando extraer del utterance...');
        
        const utterance = requestEnvelope.request.intent.confirmationStatus === 'CONFIRMED' 
          ? requestEnvelope.request.intent.slots?.respuesta_usuario?.value 
          : requestEnvelope.request.intent.slots?.respuesta_usuario?.resolutions?.resolutionsPerAuthority?.[0]?.values?.[0]?.value?.name;
        
        if (utterance && utterance.trim() !== '') {
          finalUserResponse = utterance;
          console.log(`✅ Respuesta extraída del utterance: "${finalUserResponse}"`);
        } else {
          console.log('❌ Respuesta del usuario vacía o no detectada');
          return responseBuilder
            .speak('No entendí tu respuesta. ¿Puedes contarme más sobre cómo te sientes o qué síntomas tienes?')
            .reprompt('Describe tus síntomas o cómo te sientes.')
            .withShouldEndSession(false)
            .getResponse();
        }
      }
      
      console.log(`✅ Respuesta del usuario final: "${finalUserResponse}"`);
     
       // PUNTO 3: Continuar Conversación de Triage
       console.log('🔄 Continuando conversación de triage...');
      
       // >>> PASO CLAVE: Enviar respuesta progresiva ANTES de la llamada a la API
       await sendProgressiveResponse(handlerInput, 'Un momento por favor, estoy conectando al asistente médico.');
 
      
      const triageResponse = await getTriage(
        accessToken,
        sessionAttributes.triageSessionId,
        finalUserResponse
      );
      
      console.log('✅ Respuesta de continuación de triage recibida');
      
      // PUNTO 3.1: Validar Respuesta de API
      if (!triageResponse || !triageResponse.session_id || !triageResponse.output_text) {
        console.error('❌ Respuesta malformada en conversación:', triageResponse);
        return responseBuilder
          .speak('Hubo un problema procesando tu respuesta. ¿Puedes repetir cómo te sientes?')
          .reprompt('¿Puedes contarme nuevamente sobre tus síntomas?')
          .withShouldEndSession(false)
          .getResponse();
      }
      
      console.log('✅ Validación de respuesta exitosa');
      
      // PUNTO 3.2: Procesar Respuesta según Estado
      const modelResponse = triageResponse.output_text;
      const isCompleted = triageResponse.completed || false;
      const recommendations = triageResponse.recommendations;
      
      console.log(`📊 Conversación completada: ${isCompleted}`);
      console.log(`📋 Recomendaciones presentes: ${!!recommendations}`);
      
      // PUNTO 4: Manejar Finalización o Continuación
      
      if (isCompleted) {
        // Paso 4.1: Triage Completado
        console.log('✅ Triage médico completado');
        
        // Limpiar session attributes
        sessionAttributes.triageState = "completado";
        sessionAttributes.triageEndTime = new Date().toISOString();
        
        // Conservar recomendaciones en sesión para posible consulta
        if (recommendations) {
          sessionAttributes.lastTriageRecommendations = recommendations;
        }
        
        attributesManager.setSessionAttributes(sessionAttributes);
        
        // Respuesta final con recomendaciones
        let finalResponse = modelResponse;
        
        if (recommendations && Array.isArray(recommendations) && recommendations.length > 0) {
          finalResponse += '\n\nBasado en tu evaluación, estas son mis recomendaciones: ';
          finalResponse += recommendations.join('. ');
        }
        
        // Validar longitud para TTS
        if (finalResponse.length > 8000) {
          console.log('⚠️ Respuesta final muy larga, truncando...');
          finalResponse = finalResponse.substring(0, 7950) + '... Si necesitas más información, puedes pedirme ayuda.';
        }
        
        return responseBuilder
          .speak(finalResponse)
          .withShouldEndSession(false) // Mantener sesión para posibles preguntas
          .getResponse();
          
      } else {
        // Paso 4.2: Continuar Conversación
        console.log('🔄 Continuando conversación de triage');
        
        // Actualizar session attributes
        sessionAttributes.triageSessionId = triageResponse.session_id;
        sessionAttributes.triageLastUpdate = new Date().toISOString();
        
        attributesManager.setSessionAttributes(sessionAttributes);
        
        // Preparar respuesta para continuar
        let speechText = modelResponse;
        
        // Validar longitud para TTS
        if (speechText.length > 8000) {
          console.log('⚠️ Respuesta muy larga, truncando...');
          speechText = speechText.substring(0, 7950) + '... Por favor, continúa respondiendo.';
        }
        
        // Usar el mismo output_text como reprompt para mantener contexto
        const repromptText = modelResponse;
        
        console.log('🎯 Speech Text:', speechText);
        console.log('🎯 Reprompt Text:', repromptText);
        
        return responseBuilder
          .speak(speechText)
          .reprompt(repromptText)
          .withShouldEndSession(false)
          .getResponse();
      }
      
    } catch (error) {
      console.error('❌ ERROR GLOBAL en TriageConversacionIntent:', error);
      
      // Manejo de errores específicos
      if (error.message.includes('Token de autorización inválido')) {
        return responseBuilder
          .speak('Tu sesión ha expirado durante la consulta. Por favor, vuelve a vincular tu cuenta.')
          .withLinkAccountCard()
          .getResponse();
      }
      
      if (error.message.includes('Demasiadas consultas')) {
        return responseBuilder
          .speak('Has realizado muchas consultas de triage. Por favor, espera un momento antes de continuar.')
          .getResponse();
      }
      
      if (error.code === 'ECONNABORTED' || error.code === 'ENOTFOUND') {
        return responseBuilder
          .speak('Lo siento, hay problemas de conexión con el servicio médico. Intenta más tarde.')
          .getResponse();
      }
      
      // Error genérico manteniendo contexto de triage
      return responseBuilder
        .speak('Hubo un problema técnico durante la consulta. ¿Puedes repetir tu respuesta?')
        .reprompt('Por favor, cuéntame nuevamente sobre tus síntomas.')
        .withShouldEndSession(false)
        .getResponse();
    }
  }
};

module.exports = TriageConversacionIntentHandler;