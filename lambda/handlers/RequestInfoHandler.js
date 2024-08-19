const AWS = require('aws-sdk');
const jwt = require('jsonwebtoken');
const axios = require('axios');


const RequestInfoHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'InformacionCuentaIntent';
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
            const speechText = `Tu nombre de perfil es ${userData} y tu email ${userData}.`;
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
        // Make a GET request to the API endpoint with the access token
        const response = await axios.get('https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/v1/alexa-cognito-proxy-lucia/servicio-de-lucia-xyz', {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });

        // Handle the response data as needed
        console.log('API response:', response.data);


        return response.data;
    } catch (err) {
        console.error('Error fetching user profile:', err);
        throw err;
    }
}

module.exports = RequestInfoHandler
