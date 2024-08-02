const AWS = require('aws-sdk');
//const jwt = require('jsonwebtoken');
const axios = require('axios');
const cognito = new AWS.CognitoIdentityServiceProvider();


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
            const speechText = `Your profile name is ${userData.name} and your email is ${userData.email}.`;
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
    const params = {
        AccessToken: accessToken
      };
      
    try {
        // Make a GET request to the API endpoint with the access token
        var idToken;
        cognito.getUser(params, (err, data) => {
            if (err) {
              console.log(err, err.stack);
            } else {
              idToken = data.IdToken;
              console.log('ID Token:', idToken);
              // Use the ID token as needed
            }
          });

        return idToken;
    } catch (err) {
        console.error('Error fetching user profile:', err);
        throw err;
    }
}

module.exports = RequestInfoHandler
