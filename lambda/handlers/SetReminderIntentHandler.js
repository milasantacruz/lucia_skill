const moment = require('moment-timezone');
const rp = require('request-promise');


const SetReminderIntentHandler = {
    canHandle(handlerInput) {
      return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'SetReminderIntent';
    },
    async handle(handlerInput) {
      const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
      const {deviceId} = requestEnvelope.context.System.device;
      const minutes = 1; //set reminder 1 minute from now
      const reminderMessage = "This is just a demo reminder. Here you go!";
      const alert = {};
      let timezone, now, consentToken;
  
      consentToken = requestEnvelope.context.System.apiAccessToken;
  
      if(!consentToken) {
        return responseBuilder
            .speak('You need to enable permissions in the Alexa app so this skill can send you reminders. I just sent you a card to do this')
            .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
            .getResponse();
      }
  
      const upsServiceClient = serviceClientFactory.getUpsServiceClient();
      const tz = await upsServiceClient.getSystemTimeZone(deviceId);
      timezone = tz ? tz : 'Europe/Madrid';
      moment.locale('en');
      now = moment().tz(timezone);
      alert.requestTime = now.format('YYYY-MM-DDTHH:mm:00.000');
      alert.trigger = {
        type: 'SCHEDULED_ABSOLUTE',
        scheduledTime: now.add(minutes, 'minutes').format('YYYY-MM-DDTHH:mm:00.000'),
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
      if(result.status === "ON")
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