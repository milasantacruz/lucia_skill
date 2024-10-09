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
    console.log(Alexa.getSlotValue(requestEnvelope.request.intent.slots));
    console.log(Alexa.getSlot(requestEnvelope.request.intent.slots));
   /* try {
      console.log('inside try');
      return await processReminders(handlerInput);
    } catch (error) {
      return handleGetRemindersError(error, handlerInput.responseBuilder);
    }*/
    
  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

