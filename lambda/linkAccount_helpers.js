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
    //const userId = response.data[0].id;
    await setPatients(handlerInput, accessToken);
     // Llamar a getReminders
    await getReminders(handlerInput);
    
    
    return response.data;
  } catch (error) {
    throw error;
  }
}

function extractTextsFromReminders(reminderResponse) {
  if (!reminderResponse || !reminderResponse.alerts) {
      return [];
  }

  return reminderResponse.alerts.map(alert => {
      if (alert.alertInfo && alert.alertInfo.spokenInfo && alert.alertInfo.spokenInfo.content) {
          const content = alert.alertInfo.spokenInfo.content;
          if (Array.isArray(content) && content.length > 0) {
              return content[0].text;
          }
      }
      return null;
  }).filter(text => text !== null); // Filtrar valores nulos
}

async function getReminders(handlerInput) {
  console.log('getReminders init::');
  const serviceClientFactory = handlerInput.serviceClientFactory;
  const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
  const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();



  try {
    console.log('getReminders INSIDE try::');
    const reminderResponse = await reminderClient.getReminders();
    const currentTitles = extractTextsFromReminders(reminderResponse);
    sessionAttributes.currentTitles = currentTitles;
    handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
    console.log('getReminders triggered::', sessionAttributes.currentTitles);
  } catch (error) {
    throw error;
  }
}


   async function setProfileAttributes(handlerInput, userData){
    const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();

    try{
      await getReminders(handlerInput);
    }catch(e){
      console.log("Error getting reminders");
    }
    
    sessionAttributes.userProfile = {
        id : userData[0].id,
        name: userData[0].firstname,
        email: userData[0].email
    };
    handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
    console.log("sessionAttributes.userProfil");
    console.log(sessionAttributes.userProfile);

  }

  async function setPatients(handlerInput, accessToken) {
    try {
      const patientsData = await getAdultosMayores(accessToken);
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
  

  async function getAdultosMayores(accessToken) {
    console.log('getAdultosMayores triggered');
    const config = {
      method: 'get',
      maxBodyLength: Infinity,
      //url: `${API_ENDPOINT}/reminders?patient_id=${PATIENT_ID}`,
      url:`https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda/patient`,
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

  module.exports = { getUserData, getAdultosMayores,getReminders };