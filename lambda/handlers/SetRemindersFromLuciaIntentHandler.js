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
        //const speechText = `You have ${userReminders.length} reminder set`;
        const speechText = parseReminders(userReminders).join(', ');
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

function parseReminders(reminders) {
  return reminders.map((reminder, index) => {
    //const reminderTime = utcToZonedTime(reminder.trigger.scheduledTime, reminder.trigger.timeZoneId);
   // const formattedTime = format(reminderTime, 'h:mm a');

    const reminderText = reminder.title;
    const timeZoneId = 'America/Argentina/Buenos_Aires';
    console.log("Antes de formatear fechas todo OK");
    const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
    const endDateTime = utcToZonedTime(reminder.end_date, timeZoneId);
    const formattedStartDateTime = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const formattedEndDateTime = format(endDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const recurrenceRule = reminder.recurrence.match(/RRULE:(.*)/)[1];
    console.log("recurrence rule: ", recurrenceRule);
    return `Reminder ${index + 1} with title:${reminderText} is set for ${formattedStartDateTime}`;
  });
}

module.exports = SetRemindersFromLuciaIntentHandler;

