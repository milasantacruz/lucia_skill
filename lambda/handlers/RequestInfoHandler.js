const AWS = require('aws-sdk');
const jwt = require('jsonwebtoken');

const RequestInfoHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'RequestInfo';
    },
    async handle(handlerInput) {
        console.log('RequestInfoHandler:::');
        const accessToken = handlerInput.requestEnvelope.session.user.accessToken;
    
        if (!accessToken) {
            console.log('NO access token or ID token');
            return handlerInput.responseBuilder
                .speak('Please link your account to use this skill.')
                .withLinkAccountCard()
                .getResponse();
        }
    
        console.log('access token:::', accessToken);
    
        try {
            const userData = await getUserProfile(accessToken);
            const speechText = `Your profile name is ${userData.email} and your email is ${userData.email}.`;
            console.log('RequestInfoHandler:::', userData);
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();
        } catch (error) {
            return handlerInput.responseBuilder
                .speak('There was an error fetching your profile information.')
                .getResponse();
        }
    }
    
}

async function getUserProfile(accessToken) {
    console.log('getUserProfile triggered');

    try {
        // Decode the ID token
        const decodedIdToken = jwt.decode(accessToken);
        console.log('getUserProfile triggered', decodedIdToken);
        // Extract the user's profile information from the claims
        const email = decodedIdToken['email'] || 'Unknown';
        console.log('getUserProfile triggered', email);
        console.log('User profile:', { email });

        return {  email };
    } catch (err) {
        console.error('Error decoding ID token:', err);
        throw err;
    }
}

module.exports = RequestInfoHandler
