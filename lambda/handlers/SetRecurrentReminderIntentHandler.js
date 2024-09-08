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
    // Set the startDateTime to the next upcoming Monday at 9:00 AM
    const startDateTime = utcToZonedTime(formatISO(getNextWeekday(new Date(), 1), { representation: 'date' }) + 'T09:00:00Z', timeZoneId);

    // Set the endDateTime to 52 weeks (1 year) from the startDateTime
    const endDateTime = addWeeks(startDateTime, 52);

    console.log('Start:', startDateTime);
    console.log('End:', endDateTime);
    const recurrenceRules = [
      "FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,FR"
    ];
    console.log('recurrenceRules:', recurrenceRules);
    const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
    console.log('reminderClient ok');
 
    const reminderRequest = {};
    reminderRequest.requestTime = new Date().toISOString();
    reminderRequest.trigger = {
      type: 'SCHEDULED_ABSOLUTE',
      timeZoneId: timeZoneId,
      recurrence: {
        freq: 'WEEKLY',
        byDay: ["MO", "TU", "FR"],
        startDateTime: startDateTime.toISOString(),
        endDateTime: endDateTime.toISOString(),
      },
    };
    reminderRequest.alertInfo = {
      spokenInfo: {
        content: [{ locale: "es-ES", text: reminderText }],
      },
    };
    reminderRequest.pushNotification = {
      status: "ENABLED",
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

// Helper function to get the next upcoming weekday
function getNextWeekday(date, dayOfWeek) {
  const daysUntilNextWeekday = (7 + dayOfWeek - date.getDay()) % 7;
  return new Date(date.getTime() + daysUntilNextWeekday * 24 * 60 * 60 * 1000);
}

module.exports = SetRecurringReminderIntentHandler;