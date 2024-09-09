const { formatISO, addWeeks } = require('date-fns');
const { utcToZonedTime, zonedTimeToUtc, format } = require('date-fns-tz');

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

    const reminderText = 'This is a recurring reminder';
    const timeZoneId = 'America/Argentina/Buenos_Aires';

    // Set the startDateTime to the next upcoming Monday at 9:00 AM in the correct time zone
    const startDateTime = utcToZonedTime(getNextWeekday(new Date(), 1), timeZoneId);
    const formattedStartDateTime = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });  // Updated format

    // Set the endDateTime to 52 weeks (1 year) from the startDateTime
    const endDateTime = addWeeks(startDateTime, 52);
    const formattedEndDateTime = format(endDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });  // Updated format

    const recurrenceRules = [
      "FREQ=WEEKLY;BYDAY=SA,SU;BYHOUR=23;BYMINUTE=35"
    ];

    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();

    const reminderRequest = {
      requestTime: new Date().toISOString(),
      trigger: {
        type: 'SCHEDULED_ABSOLUTE',
        timeZoneId: timeZoneId,
        scheduledTime: formattedStartDateTime,  // Correct field for trigger start time
        recurrence: {
          startDateTime: formattedStartDateTime,  // Corrected startDateTime format
          endDateTime: formattedEndDateTime,      // Corrected endDateTime format
          recurrenceRules : recurrenceRules
        },
      },
      alertInfo: {
        spokenInfo: {
          content: [{ locale: "es-ES", text: reminderText }],
        },
      },
      pushNotification: {
        status: "ENABLED",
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

// Helper function to get the next upcoming weekday
function getNextWeekday(date, dayOfWeek) {
  const daysUntilNextWeekday = (7 + dayOfWeek - date.getDay()) % 7;
  return new Date(date.getTime() + daysUntilNextWeekday * 24 * 60 * 60 * 1000);
}

module.exports = SetRecurringReminderIntentHandler;


/*const SetRecurringReminderIntentHandler = {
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
            "FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,FR"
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
          "startDateTime": "2024-09-09T6:00:00.000",
          "endDateTime": "2024-12-09T6:00:00.000",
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

module.exports = SetRecurringReminderIntentHandler;*/
