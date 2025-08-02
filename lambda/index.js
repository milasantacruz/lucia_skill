const Alexa = require('ask-sdk-core');
const { getUserData,getReminders } = require('./linkAccount_helpers');
const RequestInterceptor = require('./interceptors/RequestInterceptor');
const ResponseInterceptor = require('./interceptors/ResponseInterceptor');
const CheckAccountLinkedInterceptor = require('./interceptors/CheckAccountLinkedInterceptor');
const LocalizationInterceptor = require('./interceptors/LocalizationInterceptor');
const TriageContextInterceptor = require('./interceptors/TriageContextInterceptor'); 
const allHandlers = require('./handlers');

const ErrorHandler = {
    canHandle() {
        return true;
    },
    handle(handlerInput, error) {
        const speakOutput = 'Sorry, I had trouble doing what you asked. Please try again.';
        console.log(`~~~~ Error handled: ${JSON.stringify(error)}`);

        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .getResponse();
    }
};

/**
 * This handler acts as the entry point for your skill, routing all request and response
 * payloads to the handlers above. Make sure any new handlers or interceptors you've
 * defined are included below. The order matters - they're processed top to bottom 
 **/

exports.handler = Alexa.SkillBuilders.custom()
        .addRequestInterceptors(
            RequestInterceptor,
            TriageContextInterceptor,
            ResponseInterceptor,
            LocalizationInterceptor,
            CheckAccountLinkedInterceptor,
        ).addRequestHandlers(
            ...allHandlers
    )
    .addErrorHandlers(
        ErrorHandler)
    .withCustomUserAgent('sample/hello-world/v1.2')
    .withApiClient(new Alexa.DefaultApiClient())
    .lambda();
    
    
    
    
    //EXAMPLE:https://github.com/alexa-samples/skill-sample-nodejs-consumable-hello-world/blob/master/lambda/custom/index.js#L800