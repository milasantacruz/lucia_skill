const Alexa = require('ask-sdk-core');
const { getUserData } = require('../linkAccount_helpers');

const LaunchRequestHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
    },
    async handle(handlerInput) {
        const accessToken = handlerInput.requestEnvelope.session.user.accessToken;
        const requestAttributes = handlerInput.attributesManager.getRequestAttributes();
        let speakOutput = "";
        if (accessToken) {
            try {
                await getUserData(accessToken, handlerInput);
                const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
                const name = sessionAttributes.userProfile.name;
                speakOutput = requestAttributes.t('WELCOME_BACK_MSG', name);
            } catch (error) {
                console.error('Error in getUserData:', error);
                speakOutput = requestAttributes.t('GET_USER_DATA_ERROR_MSG');
            }
        } else {
            speakOutput = requestAttributes.t('WELCOME_MSG');
        }
       
        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .withShouldEndSession(false)
            .getResponse();
    }
};

module.exports = LaunchRequestHandler; 