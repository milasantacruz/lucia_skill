const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');
const { getUserReminders, handleGetRemindersError } = require('../reminders_helpers');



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
      const userReminders = await getUserReminders(consentToken);
      if (userReminders.length > 0) {
        const speechText = `You have ${userReminders.length} reminder set`;
        return responseBuilder.speak(speechText).getResponse();
      } else {
        const speechText = 'You have no reminders set. Would you like to set a new reminder?';
        return responseBuilder.speak(speechText).reprompt(speechText).getResponse();
      }
    } catch (error) {
      return handleGetRemindersError(error, responseBuilder);
    }
    
  }
};

module.exports = SetRemindersFromLuciaIntentHandler;

