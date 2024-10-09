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
    // Assuming 'FamilyMemberName' is your slot name
    const slotValue = Alexa.getSlotValue(requestEnvelope, 'seniorName');
    console.log('slotvalue:', slotValue);
    
    const slot = Alexa.getSlot(requestEnvelope, 'reminder_type');
    console.log('slot:', slot);

    return responseBuilder
      .speak('slotvalue: ' + slotValue)
      .getResponse();
   /* try {
      console.log('inside try');
      return await processReminders(handlerInput);
    } catch (error) {
      return handleGetRemindersError(error, handlerInput.responseBuilder);
    }*/
    
  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

