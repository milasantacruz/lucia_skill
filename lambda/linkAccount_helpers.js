const axios = require('axios');


async function getUserData(accessToken, handlerInput) {
  console.log('getUserData triggered');

  const config = {
    method: 'get',
    maxBodyLength: Infinity,
    url: 'https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda/user',
    headers: {
      'Accept': '*/*',
      'Authorization': `Bearer ${accessToken}`
    }
  };

  try {
    const response = await axios.request(config);
    console.log(JSON.stringify(response.data));
    setProfileAttributes(handlerInput, response.data);
    
    // Get the user ID from the profile and set patients
    const userId = response.data[0].id;
    await setPatients(handlerInput, accessToken, userId);
    
    return response.data;
  } catch (error) {
    throw error;
  }
}


    function setProfileAttributes(handlerInput, userData){
    const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
    
    sessionAttributes.userProfile = {
        id : userData[0].id,
        name: userData[0].firstname,
        email: userData[0].email
    };
    handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
    console.log("sessionAttributes.userProfil");
    console.log(sessionAttributes.userProfile);

  }

  async function setPatients(handlerInput, accessToken, userId) {
    try {
      const patientsData = await getAdultosMayores(accessToken, userId);
      const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
      
      sessionAttributes.patients = patientsData;
      handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
      
      console.log("sessionAttributes.patients set:");
      console.log(sessionAttributes.patients);
    } catch (error) {
      console.error("Error setting patients:", error);
      throw error;
    }
  }
  

  async function getAdultosMayores(accessToken, userId) {
    console.log('getAdultosMayores triggered');
    const config = {
      method: 'get',
      maxBodyLength: Infinity,
      //url: `${API_ENDPOINT}/reminders?patient_id=${PATIENT_ID}`,
      url:`https://vvg0rrf1kl.execute-api.us-east-1.amazonaws.com/dev/user?user_id=${userId}`,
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

  module.exports = { getUserData, getAdultosMayores  };