const Alexa = require('ask-sdk-core');

const { handleGetRemindersError, processReminders } = require('../reminders_helpers');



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
    console.log('Consent Token ok');

    const seniorName = Alexa.getSlotValue(requestEnvelope, 'seniorName');
    console.log('slotvalue:', seniorName);
    
    const reminder_type = Alexa.getSlotValue(requestEnvelope, 'reminder_type');
    console.log('slot:', reminder_type);
   
    //switch(reminder_type)
    //case citamedica/cumpleaños/examenes
    //{selectedCategorys.push(citas medicas, cumpleaños, examenes)}
    //case medicamento
    //{selectedCategorys.push(medicamentos)}
    //case sessiones/terapias
    //{selectedCategorys.push(sessiones/terapias)}
    //case ejercicios
    //{selectedCategorys.push(ejercicios)}

     //if reminder_type == null
    //{return 'Por favor, especifique el tipo de recordatorios que desea configurar'}
    const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();

    if(seniorName!==null || seniorName!==undefined){
        // Save the senior name in session attributes
        console.log("senior name not null;");
        console.log(seniorName);
        sessionAttributes.currentSeniorName = seniorName;
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentSeniorName");
        console.log(sessionAttributes.currentSeniorName);
      }
      if(reminder_type!==null || reminder_type!==undefined){
        // Save the senior name in session attributes
        console.log("reminder_type name not null;");
        console.log(reminder_type);
        sessionAttributes.currentReminderType = reminder_type;
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentReminderType");
        console.log(sessionAttributes.currentReminderType);
      }

    sessionAttributes.currentService = "recordatorios";
    
   // Set the updated attributes back
   handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
    console.log("sessionAttributes.currentService");
    console.log(sessionAttributes.currentService);
    const currentSeniorName = sessionAttributes.currentSeniorName || null;
    var speechText = '';
    var shouldEndSession = false;
    if(currentSeniorName){
     
      try {
        console.log('inside try');
        speechText = await processReminders(handlerInput,currentSeniorName);
      } catch (error) {
        speechText = handleGetRemindersError(error, handlerInput.responseBuilder);
      }
    }else{
      speechText = 'Por favor, especifique el nombre del Adulto para quien desea configurar los recordatorios';
    }

    if(speechText === 'Lo sentimos, hubo un error al recuperar tus recordatorios. Por favor inténtalo de nuevo más tarde..'){
      
      shouldEndSession = true;
    }
    console.log("END SESSION", handlerInput.responseBuilder.getResponse().shouldEndSession);
    return responseBuilder
      .speak('speechText: ' + speechText)
      .reprompt('¿Hay algo más en lo que pueda ayudarte?')
      .withShouldEndSession(false)
      .getResponse();

  
    
  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

