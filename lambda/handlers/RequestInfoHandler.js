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
            // Llamada a la API con timeout y manejo de errores
            const userData = await getUserProfile(accessToken);

            // Validación exhaustiva de la respuesta
            if (!userData) {
                console.error('RequestInfoHandler: getUserProfile retornó null/undefined');
                return handlerInput.responseBuilder
                    .speak('No pude obtener tu información de perfil. Por favor, verifica tu cuenta vinculada.')
                    .getResponse();
            }

            // Validar que userData sea un array y tenga elementos
            if (!Array.isArray(userData) || userData.length === 0) {
                console.error('RequestInfoHandler: userData no es un array válido:', userData);
                return handlerInput.responseBuilder
                    .speak('La información de tu perfil está incompleta. Por favor, contacta soporte.')
                    .getResponse();
            }

            // Validar el primer elemento del array
            const user = userData[0];
            if (!user || typeof user !== 'object') {
                console.error('RequestInfoHandler: Primer elemento de userData inválido:', user);
                return handlerInput.responseBuilder
                    .speak('Tu información de perfil está malformada. Por favor, vuelve a vincular tu cuenta.')
                    .getResponse();
            }

            // Validar propiedades requeridas con fallbacks
            const firstname = user.firstname || 'Usuario';
            const lastname = user.first_surname || 'Usuario';
            const username = firstname + ' ' + lastname;
            const email = user.email || 'No disponible';

            console.log('RequestInfoHandler: Datos de usuario validados:', { username, email });

            // Construir mensaje con datos validados
            const speechText = requestAttributes.t('USER_PROFILE_INFO_MSG', username, email);

            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();

        } catch (error) {
            // Log detallado para debugging
            console.error('RequestInfoHandler: Error al obtener perfil:', {
                message: error.message,
                code: error.code,
                status: error.response?.status,
                stack: error.stack
            });

            // Mensajes específicos según el tipo de error
            let errorMessage = requestAttributes.t('GET_PROFILE_ERROR_MSG');

            if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
                errorMessage = 'No pude conectarme al servicio en este momento. Por favor, intenta de nuevo en unos minutos.';
            } else if (error.response?.status === 401) {
                errorMessage = 'Tu sesión ha expirado. Por favor, vuelve a vincular tu cuenta desde la aplicación Alexa.';
            } else if (error.response?.status >= 500) {
                errorMessage = 'El servicio está temporalmente no disponible. Por favor, intenta más tarde.';
            } else if (error.message.includes('timeout')) {
                errorMessage = 'La consulta tardó demasiado. Por favor, intenta de nuevo.';
            }

            return handlerInput.responseBuilder
                .speak(errorMessage)
                .getResponse();
        }
    }

}



module.exports = RequestInfoHandler
