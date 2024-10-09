const { format, addMinutes } = require("date-fns");
const Alexa = require('ask-sdk-core');
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');

const ConfirmRemindersIntentHandler = {
    canHandle(handlerInput) {
      return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'ConfirmIntent';
    },
    async handle(handlerInput) {
      const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
      const reminders = sessionAttributes.reminders;//TODO
      const currentService = sessionAttributes.currentService;
      const seniorName = sessionAttributes.seniorName;
      
      const userResponse = Alexa.getSlotValue(handlerInput.requestEnvelope, 'confirmacion');
      console.log("handlerInput.requestEnvelope");
      console.log(handlerInput.requestEnvelope);
      if(currentService === 'recordatorios') {
        console.log("Confirm recordatorios", userResponse);
        if (userResponse === 'si') {
            console.log("Confirm: Si");
            // User confirmed, so configure all reminders
            const serviceClientFactory = handlerInput.serviceClientFactory;
            const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
            const timeZoneId = 'America/Argentina/Buenos_Aires';
      
            const reminderPromises = reminders.map(reminder => createReminder(reminder, reminderClient, timeZoneId));
            const speechTexts = await Promise.all(reminderPromises);
      
            const speechText = `Great! I've configured all reminders for ${seniorName}. ${speechTexts.join(' ')}`;
            return handlerInput.responseBuilder
              .speak(speechText)
              .getResponse();
          } else {
            console.log("Confirm: NO");
            // User declined
            const speechText = `Okay, I won't configure the reminders for ${seniorName} now. Let me know if you need anything else.`;
            return handlerInput.responseBuilder
              .speak(speechText)
              .getResponse();
          }
      }else{
        console.log("currentService:" , currentService);
      }
    }
  };
  
  async function createReminder(reminder, reminderClient, timeZoneId) {
    const reminderText = reminder.title;
    const now = new Date();
    const startDateTimeNow = utcToZonedTime(now, timeZoneId);
    const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
    const endDateTime = utcToZonedTime(reminder.end_date, timeZoneId);
    const formattedStartDateTime = format(startDateTimeNow, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const formattedEndDateTime = format(endDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    const recurrence = reminder.recurrence;
    const rruleArray = JSON.parse(recurrence.replace(/\\"/g, '"'));
  
    const cleanedRruleArray = rruleArray.map(rule => rule.replace("RRULE:", "").replace(/INTERVAL=\d+;?/g, ''));
  
    console.log("recurrenceRule despues:", cleanedRruleArray);
    const reminderRequest = {
      requestTime: new Date().toISOString(),
      trigger: {
        type: 'SCHEDULED_ABSOLUTE',
        timeZoneId: timeZoneId,
        scheduledTime: formattedStartDateTime,
        recurrence: {
          startDateTime: formattedStartDateTime,
          endDateTime: formattedEndDateTime,
          recurrenceRules: cleanedRruleArray,    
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
      return `Okay, I have set a recurring reminder for you: with title:${reminderText} is set for ${formattedStartDateTime}`;
    } catch (error) {
      console.error('Error creating reminder:', error);
      if (error.name === 'ServiceException') {
        return `Sorry, I had trouble setting the reminder for "${reminderText}". Please try again later.`;
      } else {
        return `Sorry, an unexpected error occurred while setting the reminder for "${reminderText}". Please try again later.`;
      }
    }
  }

    module.exports = ConfirmRemindersIntentHandler;