const axios = require('axios');
//const { API_ENDPOINT, PATIENT_ID } = process.env;

async function getUserReminders(accessToken) {
  console.log('getUserReminders triggered');

  const config = {
    method: 'get',
    maxBodyLength: Infinity,
    //url: `${API_ENDPOINT}/reminders?patient_id=${PATIENT_ID}`,
    url:'https://vvg0rrf1kl.execute-api.us-east-1.amazonaws.com/dev/reminders?patient_id=3',
    headers: {
      'Accept': '*/*',
      // 'Authorization': `Bearer ${accessToken}`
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

function handleGetRemindersError(error, responseBuilder) {
  if (error.response) {
    console.error('Server response error:', error.response.data);
    console.error('Status code:', error.response.status);
    console.error('Headers:', error.response.headers);
  } else if (error.request) {
    console.error('No response received:', error.request);
  } else {
    console.error('Error setting up the request:', error.message);
  }
  console.error('Config:', error.config);

  const speechText = 'Sorry, there was an error fetching your reminders. Please try again later.';
  return responseBuilder.speak(speechText).getResponse();
}

module.exports = { getUserReminders, handleGetRemindersError };
