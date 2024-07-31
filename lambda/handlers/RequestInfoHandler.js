const AWS = require('aws-sdk');

const RequestInfoHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'IntentRequest'
        && handlerInput.requestEnvelope.request.intent.name === 'RequestInfo';
    },
    async handle(handlerInput) {
        console.log('RequestInfoHandler:::');
        const accessToken = handlerInput.requestEnvelope.session.user.accessToken;
        
        if (!accessToken) {
            console.log('NO access token');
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
    console.log('getUserProfile trigered');
    const cognito = new AWS.CognitoIdentityServiceProvider();
    
    // Assuming accessToken is the token to get the user details
    const params = {
        AccessToken: accessToken
    };

    var user;

    cognito.getUser(params, function(err, data) {
        if (err){ 
        console.log(err, err.stack);
        } // an error occurred
        else{ 
         console.log(data);
         user = data; 
        }          // successful response
      });

      const attributes = user.UserAttributes.reduce((acc, attr) => {
        acc[attr.Name] = attr.Value;
        return acc;
    }, {});

    console.log('Atributes:::', attributes);

    return {
        name: attributes['name'] || 'Unknown',
        email: attributes['email'] || 'Unknown'
    };
}

module.exports = RequestInfoHandler
