const Alexa = require('ask-sdk-core');
const { getUserData } = require('../linkAccount_helpers');

const LaunchRequestHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
    },
    async handle(handlerInput) {
        const accessToken = handlerInput.requestEnvelope.session.user.accessToken;
        var speakOutput = "";
        if (accessToken) {
            try {
                await getUserData(accessToken, handlerInput);
                const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
                const name = sessionAttributes.userProfile.name;
                speakOutput = `¡Hola nuevamente ${name}! ¿Deseas configurar los recordatorios y medicamentos de tus adultos mayores o realizar un triaje médico?`;
            } catch (error) {
                console.error('Error in getUserData:', error);
                speakOutput = 'Lo siento, hubo un problema al obtener tus datos de usuario. Por favor, inténtalo de nuevo más tarde.';
            }
        } else {
            speakOutput = '¡Bienvenido a "Lucia Te Cuida"! Con mi habilidad puedes configurar los recordatorios y medicamentos de tus adultos mayores y realizar triaje médico, ¿Cómo puedo asistirte hoy?';
        }
       
        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .withShouldEndSession(false)
            .getResponse();
    }
};

module.exports = LaunchRequestHandler; 