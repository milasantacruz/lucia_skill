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
        const idToken = handlerInput.requestEnvelope.session.user.idToken; // Assuming the ID token is available here
    
        if (!accessToken || !idToken) {
            console.log('NO access token or ID token');
            return handlerInput.responseBuilder
                .speak('Please link your account to use this skill.')
                .withLinkAccountCard()
                .getResponse();
        }
    
        console.log('access token:::', accessToken);
        console.log('ID token:::', idToken);
    
        try {
            const userData = await getUserProfile(accessToken, idToken);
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

async function getUserProfile(accessToken, idToken) {
    console.log('getUserProfile triggered');

    try {
        // Decode the ID token
        const decodedIdToken = jwt.decode(idToken);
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
