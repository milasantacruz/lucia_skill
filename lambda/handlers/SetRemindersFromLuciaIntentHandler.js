const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');
const { getUserReminders, 
  handleGetRemindersError, 
  parseReminders ,
  handleNoReminders,
  handleExistingReminders,
  processReminders

} = require('../reminders_helpers');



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
        .speak('Please enable Reminder permissions in the Amazon Alexa app.')
        .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
        .getResponse();
    }
    console.log('Consent Token ok');
    try {
      console.log('inside try');
      return await this.processReminders(handlerInput);
    } catch (error) {
      return handleGetRemindersError(error, handlerInput.responseBuilder);
    }
    
  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

