const AWS = require('aws-sdk');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const { getUserProfile } = require('../lib/api_client');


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



module.exports = RequestInfoHandler
