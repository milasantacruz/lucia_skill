const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require('axios');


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
      return responseBuilder
        .speak('Please enable Reminder permissions in the Amazon Alexa app.')
        .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
        .getResponse();
    }

    const userReminders = await getUserRemineders(consentToken);
    if(userReminders.length > 0){
        const speechText =  `You have ${userReminders.length} reminder set`;
        return responseBuilder
        .speak(speechText)
        .getResponse();
    }

    
  }
};

async function getUserRemineders(accessToken) {
    console.log('getUserProfile triggered:::');
    console.log(accessToken);

    let config = {
        method: 'get',
        maxBodyLength: Infinity,
        url: 'https://vvg0rrf1kl.execute-api.us-east-1.amazonaws.com/dev/reminders?patient_id=3',
        headers: { 
            //'Content-Type': 'text/plain',    
            'Accept': '*/*',
            //'Authorization': `Bearer ${accessToken}`
        }
    };
    
    try {
        const response = await axios.request(config);
        console.log(JSON.stringify(response.data));
        return response.data;
    } catch (error) {
        if (error.response) {
            console.log('Error en la respuesta del servidor:', error.response.data);
            console.log('Código de estado:', error.response.status);
            console.log('Headers:', error.response.headers);
        } else if (error.request) {
            console.log('No se recibió respuesta:', error.request);
        } else {
            // Algo sucedió al configurar la solicitud
            console.log('Error al configurar la solicitud:', error.message);
        }
        console.log('Config:', error.config);
    }
}

module.exports = SetRemindersFromLuciaIntentHandler;