const { format, addMinutes } = require('date-fns');
const { zonedTimeToUtc, utcToZonedTime } = require('date-fns-tz');

const SetReminderIntentHandler = {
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

    try {
      const { deviceId } = requestEnvelope.context.System.device;
      const minutes = 1; // set reminder 1 minute from now
      const reminderMessage = "This is just a demo reminder. Here you go!";

      const upsServiceClient = serviceClientFactory.getUpsServiceClient();
      const tz = await upsServiceClient.getSystemTimeZone(deviceId);
      console.log("tz:", tz);
      //const timezone = tz || 'America/Santiago'
      const timezone = 'America/New_York';
      const now = utcToZonedTime(new Date(), timezone);

      const ReminderManagementServiceClient = serviceClientFactory.getReminderManagementServiceClient();
      const reminderPayload = {
        "trigger": {
          "type": "SCHEDULED_ABSOLUTE",
          "scheduledTime": format(addMinutes(now, minutes), "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timezone }),
         // "timeZoneId": timezone
        },
        "alertInfo": {
          "spokenInfo": {
            "content": [{
              "locale": requestEnvelope.request.locale,
              "text": reminderMessage
            }]
          }
        },
        "pushNotification": {
          "status": "ENABLED"
        }
      };

      await ReminderManagementServiceClient.createReminder(reminderPayload);
      return responseBuilder
        .speak('Done! I\'ve scheduled a reminder for you.')
        .getResponse();

    } catch (error) {
      console.error(error);
      return responseBuilder
        .speak('Uh Oh. Looks like something went wrong.')
        .getResponse();
    }
  }
};

module.exports = SetReminderIntentHandler;
