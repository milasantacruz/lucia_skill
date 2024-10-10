const axios = require('axios');


async function getUserData(accessToken, handlerInput) {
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
      setProfileAttributes(handlerInput, response.data);
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  function setProfileAttributes(handlerInput, userData){
    const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
    sessionAttributes.userProfile = {
        name: userData.firstname,
        email: userData.email
    };
    handlerInput.attributesManager.setSessionAttributes(sessionAttributes);

  }

  module.exports = { getUserData };