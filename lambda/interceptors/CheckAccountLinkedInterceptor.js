const { v4: uuidv4 } = require('uuid');
const log = require('../lib/log')
const axios = require('axios');

/*
The 
addDirectivePayload
 method is used to add a directive to the response sent 
 back to the Alexa service. Directives are instructions that tell 
 the Alexa service to perform specific actions, such as displaying 
 a card or opening a web browser.
*/

/*
withLinkAccountCard is a specific directive used to display an account 
linking card for third-party services.
*/

const CheckAccountLinkedInterceptor = {
    async process(handlerInput) {
        log.info("CheckAccountLinkedInterceptor:::ACCESSTOKEN", handlerInput.requestEnvelope.session.user.accessToken);

        const accessToken = handlerInput.requestEnvelope.session.user.accessToken;

        if (!accessToken) {
            const token = uuidv4();
            const userPoolId ="us-east-1_MHOLeGbES"; // Replace with your user pool ID
            const clientId = "odrahfu5lgbutk3p6p18e8bgu"
            log.info("CheckAccountLinkedInterceptor:::NOTOKEN", token);
            //DOCS:
            //http://ask-sdk-node-typedoc.s3-website-us-east-1.amazonaws.com/index.html#directive
            //http://ask-sdk-node-typedoc.s3-website-us-east-1.amazonaws.com/interfaces/interfaces.connections.sendrequestdirective.html
            return handlerInput.responseBuilder
            .speak("to start using this skill, please use the companion app to authenticate")
            .reprompt("to start using this skill, please use the companion app to authenticate")
            .withLinkAccountCard()
            .getResponse();
        }else{
            const userData = await getUserData(accessToken);
            log.info("CheckAccountLinkedInterceptor:::USERDATA", userData);
            const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
            sessionAttributes.userProfile = {
                name: userData.firstname,
                email: userData.email
            };
            handlerInput.attributesManager.setSessionAttributes(sessionAttributes);

        
        }
        return handlerInput.responseBuilder.getResponse();
    }
};

async function getUserData(accessToken) {
    console.log('getUserData triggered');
    

    const config = {
      method: 'get',
      maxBodyLength: Infinity,
      //url: `${API_ENDPOINT}/reminders?patient_id=${PATIENT_ID}`,
      url:'https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda/user',
      headers: {
        'Accept': '*/*',
        'Authorization': `Bearer ${accessToken}`
      }
    };
  
    try {
      const response = await axios.request(config);
      console.log(JSON.stringify(response.data));
      return response.data;
    } catch (error) {
      throw error;
    }
  }

module.exports = CheckAccountLinkedInterceptor;