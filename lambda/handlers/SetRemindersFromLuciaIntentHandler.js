const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');
const Alexa = require('ask-sdk-model');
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
        const speechTexts = await parseReminders(userReminders, serviceClientFactory);
        const speechText = speechTexts.join(', ');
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

async function parseReminders(reminders, serviceClientFactory) {
  const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
  const timeZoneId = 'America/Argentina/Buenos_Aires';

  const reminderPromises = reminders.map(async (reminder, index) => {
    const reminderText = reminder.title;
    const now = new Date();
    const startDateTimeNow = utcToZonedTime(now, timeZoneId);
    const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
    const endDateTime = utcToZonedTime(reminder.end_date, timeZoneId);
    const formattedStartDateTime = format(startDateTimeNow, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const formattedEndDateTime = format(endDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    var recurrenceRuleMatch = reminder.recurrence.match(/RRULE:(.*?);?"/);
    var recurrenceRule = '';
    if (recurrenceRuleMatch) {
      recurrenceRule = recurrenceRuleMatch[1];
      recurrenceRule = recurrenceRule.replace(/INTERVAL=\d+;?/g, '');
    }

    const recurrenceRules = [
      new Alexa.services.reminderManagement.RecurrenceRule({
        recurrenceRule,
      }),
    ];

    const reminderRequest = new Alexa.services.reminderManagement.ReminderRequest({
      requestTime: new Date().toISOString(),
      trigger: new Alexa.services.reminderManagement.Trigger({
        type: Alexa.services.reminderManagement.TriggerType.SCHEDULED_ABSOLUTE,
        timeZoneId,
        scheduledTime: formattedStartDateTime,
        recurrence: new Alexa.services.reminderManagement.Recurrence({
          startDateTime: formattedStartDateTime,
          endDateTime: formattedEndDateTime,
          recurrenceRules,
        }),
      }),
      alertInfo: new Alexa.services.reminderManagement.AlertInfo({
        spokenInfo: new Alexa.services.reminderManagement.SpokenInfo({
          content: [
            new Alexa.services.reminderManagement.Content({
              locale: 'es-ES',
              text: reminderText,
            }),
          ],
        }),
      }),
      pushNotification: new Alexa.services.reminderManagement.PushNotification({
        status: Alexa.services.reminderManagement.PushNotificationStatus.ENABLED,
      }),
    });

    try {
      const reminderResponse = await reminderClient.createReminder(reminderRequest);
      return `Okay, I have set a recurring reminder for you: with title:${reminderText} is set for ${formattedStartDateTime}`;
    } catch (error) {
      console.error('Error creating reminder:', error);
      if (error.name === 'ServiceException') {
        return `Sorry, I had trouble setting the reminder for "${reminderText}". Please try again later.`;
      } else {
        return `Sorry, an unexpected error occurred while setting the reminder for "${reminderText}". Please try again later.`;
      }
    }
  });

  const speechTexts = await Promise.all(reminderPromises);
  return speechTexts;
}


module.exports = SetRemindersFromLuciaIntentHandler;

