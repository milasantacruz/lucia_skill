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
        const requestAttributes = handlerInput.attributesManager.getRequestAttributes();
    
        if (!accessToken) {
            console.log('NO access token or ID token');
            return handlerInput.responseBuilder
                .speak(requestAttributes.t('ACCOUNT_LINK_REQUIRED_GENERIC_MSG'))
                .withLinkAccountCard()
                .getResponse();
        }
    
        console.log('access token:::', accessToken);
    
        try {
            const userData = await getUserProfile(accessToken);
            // NOTA: La siguiente línea asume que `userData` tiene las propiedades `name` y `email`.
            // La función `getUserProfile` actual no retorna ningún valor, lo cual es un bug que debe ser corregido.
            const speechText = requestAttributes.t('USER_PROFILE_INFO_MSG', userData.name, userData.email);
            console.log('RequestInfoHandler:::', userData);
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();
        } catch (error) {
            return handlerInput.responseBuilder
                .speak(requestAttributes.t('GET_PROFILE_ERROR_MSG'))
                .getResponse();
        }
    }
    
}


async function getUserProfile(accessToken) {
    console.log('getUserProfile triggered:::');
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
            console.log('Error en la respuesta del servidor:', error.response.data);
            console.log('Código de estado:', error.response.status);
            console.log('Headers:', error.response.headers);
        } else if (error.request) {
            console.log('No se recibió respuesta:', error.request);
        } else {
            // Algo sucedió al configurar la solicitud
            console.log('Error al configurar la solicitud:', error.message);
        }
        console.log('Config:', error.config);
    }
}

module.exports = RequestInfoHandler
