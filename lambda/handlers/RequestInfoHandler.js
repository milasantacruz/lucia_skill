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
    console.log(accessToken);

    let config = {
        method: 'get',
        maxBodyLength: Infinity,
        url: 'https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/v1/alexa-cognito-proxy-lucia/servicio-de-lucia-xyz',
        headers: { 
            'Content-Type': 'text/plain',    
            'Accept': 'text/plain',
            'Authorization': `Bearer ${accessToken}`
        }
    };
    
    try {
        const response = await axios.request(config);
        console.log(JSON.stringify(response.data));
    } catch (error) {
        if (error.response) {
            // El servidor respondió con un código de estado fuera del rango 2xx
            console.log('Error en la respuesta del servidor:', error.response.data);
            console.log('Código de estado:', error.response.status);
            console.log('Headers:', error.response.headers);
        } else if (error.request) {
            // La solicitud fue hecha pero no se recibió respuesta
            console.log('No se recibió respuesta:', error.request);
        } else {
            // Algo sucedió al configurar la solicitud
            console.log('Error al configurar la solicitud:', error.message);
        }
        console.log('Config:', error.config);
    }
}

module.exports = RequestInfoHandler
