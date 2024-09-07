const { formatISO, addWeeks } = require('date-fns');
const { utcToZonedTime, zonedTimeToUtc } = require('date-fns-tz');

const SetRecurringReminderIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'SetRecurringReminderIntent';
  },
  async handle(handlerInput) {
    const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
    const consentToken = requestEnvelope.context.System.user.permissions
      && requestEnvelope.context.System.user.permissions.consentToken;

    if (!consentToken) {
      return responseBuilder
        .speak('Please enable Reminder permissions in the Amazon Alexa app.')
        .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
        .getResponse();
    }
    console.log('Has consent token');
    const reminderText = 'This is a recurring reminder';
    const timeZoneId = 'America/Los_Angeles';
    console.log('Timezone:', timeZoneId);
    const startDateTime = utcToZonedTime(formatISO(addWeeks(new Date(), 1), { representation: 'date' }) + 'T06:00:00Z', timeZoneId);
    const endDateTime = utcToZonedTime('2019-08-10T17:00:00Z', timeZoneId);
    console.log('Start:', startDateTime);
    console.log('End:', endDateTime);
    const recurrenceRules = [
      'FREQ=WEEKLY;BYDAY=SA,SU;BYHOUR=19,19,20;BYMINUTE=40,50,0;BYSECOND=0;COUNT=24',
    ];

    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
    const reminderRequest = {
      "requestTime": new Date().toISOString(),
      "trigger": {
        "type": "SCHEDULED_ABSOLUTE",
        "timeZoneId": timeZoneId,
        "recurrence": {
          "startDateTime": startDateTime.toISOString(),
          "endDateTime": endDateTime.toISOString(),
          "recurrenceRules": recurrenceRules,
        },
      },
      "alertInfo": {
        "spokenInfo": {
          "content": [{ "locale": "en-US", "text": reminderText }],
        },
      },
      "pushNotification": {
        "status": "ENABLED",
      },
    };

    try {
      const reminderResponse = await reminderClient.createReminder(reminderRequest);
      const speechText = 'Okay, I have set a recurring reminder for you.';
      return responseBuilder.speak(speechText).getResponse();
    } catch (error) {
      console.error('Error creating reminder:', error);
      const speechText = 'Sorry, I had trouble setting the reminder. Please try again later.';
      return responseBuilder.speak(speechText).getResponse();
    }
  },
};

module.exports = SetRecurringReminderIntentHandler;
