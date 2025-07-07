/* *
 * This sample demonstrates handling intents from an Alexa skill using the Alexa Skills Kit SDK (v2).
 * Please visit https://alexa.design/cookbook for additional examples on implementing slots, dialog management,
 * session persistence, api calls, and more.
 * */
const Alexa = require('ask-sdk-core');
const { getUserData,getReminders } = require('./linkAccount_helpers');
const RequestInterceptor = require('./interceptors/RequestInterceptor');
const ResponseInterceptor = require('./interceptors/ResponseInterceptor');
const CheckAccountLinkedInterceptor = require('./interceptors/CheckAccountLinkedInterceptor');
const RequestInfoHandler = require('./handlers/RequestInfoHandler');
const LocalizationInterceptor = require('./interceptors/LocalizationInterceptor');
const AyudaIntentHandler = require('./handlers/AyudaIntentHandler');
//const RecordarMedicamentosIntentHandler = require('./handlers/RecordarMedicamentosIntentHandler');

//const SetReminderIntentHandler = require('./handlers/SetReminderIntentHandler');
const SetRemindersFromLuciaIntentHandler = require('./handlers/SetRemindersFromLuciaIntentHandler');
const ConfirmIntentHandler = require('./handlers/ConfirmIntentHandler');
const NegateIntentHandler = require('./handlers/NegateIntentHandler');
const MessagingIntentHandler = require('./handlers/MessagingIntentHandler');
//const SetRecurrentRemindersFromLuciaIntentHandler = require('./handlers/SetRecurrentReminderIntentHandler');
//const GetLinkedInfoInterceptor = require('./interceptors/GetLinkedInfoInterceptor');
//const CheckAccountLinkedHandler = require('./handlers/CheckAccountLinkedHandler');
//const GetProfileIntentHandler = require('./handlers/GetProfileIntentHandler');
//test//22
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


const HelpIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
            && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.HelpIntent';
    },
    handle(handlerInput) {
        const speakOutput = 'You can say hello to me! How can I help?';

        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .getResponse();
    }
};

const CancelAndStopIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
            && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.CancelIntent'
                || Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.StopIntent');
    },
    handle(handlerInput) {
        const speakOutput = 'Goodbye!';

        return handlerInput.responseBuilder
            .speak(speakOutput)
            .getResponse();
    }
};
/* *
 * FallbackIntent triggers when a customer says something that doesn’t map to any intents in your skill
 * It must also be defined in the language model (if the locale supports it)
 * This handler can be safely added but will be ingnored in locales that do not support it yet 
 * */
const FallbackIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
            && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.FallbackIntent';
    },
    handle(handlerInput) {
        const speakOutput = 'Sorry, I don\'t know about that. Please try again.';

        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(speakOutput)
            .getResponse();
    }
};
/* *
 * SessionEndedRequest notifies that a session was ended. This handler will be triggered when a currently open 
 * session is closed for one of the following reasons: 1) The user says "exit" or "quit". 2) The user does not 
 * respond or says something that does not match an intent defined in your voice model. 3) An error occurs 
 * */
const SessionEndedRequestHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'SessionEndedRequest';
    },
    handle(handlerInput) {
        console.log(`~~~~ Session ended: ${JSON.stringify(handlerInput.requestEnvelope)}`);
        // Any cleanup logic goes here.
        return handlerInput.responseBuilder.getResponse(); // notice we send an empty response
    }
};
/* *
 * The intent reflector is used for interaction model testing and debugging.
 * It will simply repeat the intent the user said. You can create custom handlers for your intents 
 * by defining them above, then also adding them to the request handler chain below 
 * */
const IntentReflectorHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest';
    },
    handle(handlerInput) {
        const intentName = Alexa.getIntentName(handlerInput.requestEnvelope);
        const speakOutput = `You just triggered ${intentName}`;

        return handlerInput.responseBuilder
            .speak(speakOutput)
            //.reprompt('add a reprompt if you want to keep the session open for the user to respond')
            .getResponse();
    }
};
/**
 * Generic error handling to capture any syntax or routing errors. If you receive an error
 * stating the request handler chain is not found, you have not implemented a handler for
 * the intent being invoked or included it in the skill builder below 
 * */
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
            ResponseInterceptor,
            LocalizationInterceptor,
            CheckAccountLinkedInterceptor,
        ).addRequestHandlers(
        ConfirmIntentHandler,
        NegateIntentHandler,
        //RecordarMedicamentosIntentHandler,
        AyudaIntentHandler,
        LaunchRequestHandler,
        RequestInfoHandler,
       // SetReminderIntentHandler,
        SetRemindersFromLuciaIntentHandler,
        MessagingIntentHandler,
        //SetRecurrentRemindersFromLuciaIntentHandler,
        HelpIntentHandler,
        CancelAndStopIntentHandler,
        FallbackIntentHandler,
        SessionEndedRequestHandler,
       
        

    )
    .addErrorHandlers(
        ErrorHandler)
    .withCustomUserAgent('sample/hello-world/v1.2')
    .withApiClient(new Alexa.DefaultApiClient())
    .lambda();
    
    
    
    
    //EXAMPLE:https://github.com/alexa-samples/skill-sample-nodejs-consumable-hello-world/blob/master/lambda/custom/index.js#L800