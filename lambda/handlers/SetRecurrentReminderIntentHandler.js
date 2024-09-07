const { formatISO, addWeeks } = require('date-fns');
const { utcToZonedTime, zonedTimeToUtc } = require('date-fns-tz');

const SetRecurringReminderIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'SetReminderIntent';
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
    // Fecha de inicio: hoy a las 06:00:00
    const startDateTime = utcToZonedTime(formatISO(new Date(), { representation: 'date' }) + 'T06:00:00Z', timeZoneId);

    // Fecha de finalización: diciembre 1 a las 17:00:00
    const endDateTime = utcToZonedTime('2023-12-01T17:00:00Z', timeZoneId);

    console.log('Start:', startDateTime);
    console.log('End:', endDateTime);
    const recurrenceRules = [                                          
            "FREQ=DAILY;BYDAY=SU;BYHOUR=17;BYMINUTE=15;BYSECOND=0;INTERVAL=1;",
            "FREQ=MONTHLY;BYMONTHDAY=5;BYHOUR=10;INTERVAL=1;"
          ];
    console.log('recurrenceRules:', recurrenceRules);
    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
    console.log('reminderClient ok');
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
          "content": [{ "locale": "es-ES", "text": reminderText }],
        },
      },
      "pushNotification": {
        "status": "ENABLED",
      },
    };

    console.log('reminderRequest:', reminderRequest);

    try {
      console.log('TRY OK:');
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
