const Alexa = require('ask-sdk-core');
const stringSimilarity = require('string-similarity');
const { handleGetRemindersError, processRequest, isAccountLinked } = require('../reminders_helpers');



const SetRemindersFromLuciaIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'SetReminderIntent';
  },
  async handle(handlerInput) {
    const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
    const consentToken = requestEnvelope.context.System.user.permissions
      && requestEnvelope.context.System.user.permissions.consentToken;

    if (!consentToken) {
      console.log('NO Consent Token');
      return responseBuilder
        .speak('Por favor , Habilite los permisos de Recordatorio en la aplicación Amazon Alexa..')
        .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
        .getResponse();
    } 

    if (!isAccountLinked(handlerInput)) {
      return handlerInput.responseBuilder
      .speak("Para usar esta habilidad, primero debes vincular tu cuenta de Amazon con la aplicación de Lucia. Te he enviado una notificación a tu dispositivo con un enlace para vincular tu cuenta. Por favor, sigue las instrucciones en la notificación o en la aplicación de Alexa.")
      .withLinkAccountCard()
      .getResponse();
    }

    console.log('Consent Token ok');

    const seniorName = Alexa.getSlotValue(requestEnvelope, 'seniorName');
    console.log('slotvalue:', seniorName);
    
    const reminder_type = Alexa.getSlotValue(requestEnvelope, 'reminder_type');
    console.log('slot:', reminder_type);
   
   const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();

      if(seniorName!==null && seniorName!==undefined){
        // Save the senior name in session attributes
        console.log("senior name not null;");
        console.log(seniorName);
        sessionAttributes.currentSeniorName = seniorName;
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentSeniorName");
        console.log(sessionAttributes.currentSeniorName);
      }
      if(reminder_type!==null && reminder_type!==undefined){
        // Save the senior name in session attributes
        console.log("reminder_type name not null;");
        console.log(reminder_type);
        var reminderTypes = [];
        reminderTypes = reminder_type.split(" ");
        sessionAttributes.currentReminderType = reminderTypes;

        if(reminderTypes.includes("medicamentos")){
          console.log("incluye medicamentos");
          sessionAttributes.currentService = "medicamentos";
        }else{
          console.log("NOINCLUYE medicamentos");
          sessionAttributes.currentService = "recordatorios";
        }
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentReminderType");
        console.log(sessionAttributes.currentReminderType);
      }
      
      
    function normalizeString(str) {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    }
    
    function isNameSimilar(nombresArray, nombre) {
      console.log("isNameSimilar:::", nombre)
      const normalizedNombre = normalizeString(nombre);
  
      for (const nombreArray of nombresArray) {
          const normalizedNombreArray = normalizeString(nombreArray);
          const similarity = stringSimilarity.compareTwoStrings(normalizedNombre, normalizedNombreArray);
          if (similarity > 0.7) { // Umbral de similitud, ajustable según necesidad
          console.log("nombreArray:::");
          console.log(nombreArray);
            sessionAttributes.currentSeniorName = nombreArray;
            handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
              return true;
          }
      }
      return false;
  }
   
    
   // Set the updated attributes back
   //handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
   console.log("sessionAttributes.currentService");
   console.log(sessionAttributes.currentService);
    const currentSeniorName = sessionAttributes.currentSeniorName || null;
    var adultos = sessionAttributes.patients;
    var speechText = '';
    var nombres = adultos.map(adulto => adulto.firstname.toLowerCase());
    console.log("nombres:::");
   console.log(nombres);
     
    var shouldEndSession = false;
    if(currentSeniorName){
     let coinside = isNameSimilar(nombres, currentSeniorName);
      console.log("coinside:::");
   console.log(coinside);
        if (coinside) {
          try {
            console.log('inside try');
            speechText = await processRequest(handlerInput,sessionAttributes.currentSeniorName.toLowerCase());
          } catch (error) {
            speechText = handleGetRemindersError(error, handlerInput.responseBuilder);
          }
      } else {

        const validSeniorNames = [
          "abuelos", "abuela", "abuelo", "mayores", "adulto", "adultos",
          "mis adultos mayores", "mis abuelos", "mis abuelas", "mis mayores",
          "mis adultos", "mis adulto", "mis adultas", "mis abuelas", "mis abuelos"
      ];
      
      if (validSeniorNames.includes(currentSeniorName)) {
          const lastNombre = nombres.pop();
          speechText = "Deseas configurar los recordatorios para " + nombres.join(', ') + " Ó " + lastNombre + ".";
      } else {
          speechText = `Tu lista de Adultos Mayores no contiene a ${currentSeniorName}. Por favor, regístralo desde la aplicación de Lucia.`;
      }
        
      
      }

    }else{
      
        if (nombres.length > 1) {
          const lastNombre = nombres.pop();
          speechText = "Deseas configurar los recordatorios para  " + nombres.join(', ') + " Ó " + lastNombre + ".";
      } else {
          sessionAttributes.currentSeniorName = nombres[0];
      
          // Set the updated attributes back
          handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
          try {
            console.log('inside try', nombres[0]);
            speechText = await processRequest(handlerInput,nombres[0]);
          } catch (error) {
            speechText = handleGetRemindersError(error, handlerInput.responseBuilder);
          }
      }
    }

    if(speechText === 'Lo sentimos, hubo un error al recuperar tus recordatorios. Por favor inténtalo de nuevo más tarde..'){
      
      shouldEndSession = true;
    }
    console.log("END SESSION", handlerInput.responseBuilder.getResponse().shouldEndSession);
    return responseBuilder
      .speak(speechText)
      .reprompt('¿Hay algo más en lo que pueda ayudarte?')
      .withShouldEndSession(false)
      .getResponse();

  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

