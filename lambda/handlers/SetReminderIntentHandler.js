const { format, addMinutes } = require('date-fns');
const { zonedTimeToUtc, utcToZonedTime } = require('date-fns-tz');
const rp = require('request-promise');

const SetReminderIntentHandler = {
    canHandle(handlerInput) {
      return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'SetReminderIntent';
    },
    async handle(handlerInput) {
      console.log("Handler de recordatorios");
      const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
      const { deviceId } = requestEnvelope.context.System.device;
      const minutes = 1; // set reminder 1 minute from now
      const reminderMessage = "This is just a demo reminder. Here you go!";
      const alert = {};
      let timezone, now, consentToken;

      consentToken = requestEnvelope.context.System.apiAccessToken;
      console.log("preguntar por consentToken");
      if (!consentToken) {
        console.log("NO consentToken");
        return responseBuilder
            .speak('You need to enable permissions in the Alexa app so this skill can send you reminders. I just sent you a card to do this')
            .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
            .getResponse();
      }
      console.log("HAY consent");
      const upsServiceClient = serviceClientFactory.getUpsServiceClient();
      console.log("upsServiceClient: " + upsServiceClient);
      const tz = await upsServiceClient.getSystemTimeZone(deviceId);
      console.log("tz: " + tz);
      timezone = tz ? tz : 'Europe/Madrid';
      now = utcToZonedTime(new Date(), timezone);
      console.log("timezone: " + timezone);
      alert.requestTime = format(now, "yyyy-MM-dd'T'HH:mm:ss.SSSxxx", { timeZone: timezone });
      alert.trigger = {
        type: 'SCHEDULED_ABSOLUTE',
        scheduledTime: format(addMinutes(now, minutes), "yyyy-MM-dd'T'HH:mm:ss.SSSxxx", { timeZone: timezone }),
        timeZoneId: timezone,
      };
      alert.alertInfo = {
        spokenInfo: {
          content: [{
            locale: requestEnvelope.request.locale,
            text: reminderMessage
          }]
        }
      };
      alert.pushNotification = {
        status: 'ENABLED'
      };
      const params = {
        url: requestEnvelope.context.System.apiEndpoint + '/v1/alerts/reminders',
        method: 'POST',
        headers: {
          'Authorization': 'bearer ' + consentToken,
        },
        json: alert,
      };
      // Post the reminder
      console.log('Params: ' + JSON.stringify(params));
      let result = await rp(params);
      console.log('Result: ' + JSON.stringify(result));
      let speechOut;
      if (result.status === "ON")
        return handlerInput.responseBuilder
          .speak('Done!')
          .getResponse();
      else
        return handlerInput.responseBuilder
        .speak('Failed to create reminder. Sorry!')
        .getResponse();
    }
};

module.exports = SetReminderIntentHandler;