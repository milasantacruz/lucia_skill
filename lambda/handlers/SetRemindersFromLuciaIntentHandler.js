const Alexa = require('ask-sdk-core');
const { handleGetRemindersError, processReminders } = require('../reminders_helpers');
const { processMedications } = require('../medications_helpers');
const { isAccountLinked, isNameSimilar, parseReminderTypes, KNOWN_REMINDER_TYPES, KNOWN_MEDICAMENTO_TYPES } = require('../lib/utils');

const SetRemindersFromLuciaIntentHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'IntentRequest' && request.intent.name === 'SetReminderIntent';
  },
  async handle(handlerInput) {
    const { requestEnvelope, serviceClientFactory, responseBuilder, attributesManager } = handlerInput;
    const requestAttributes = attributesManager.getRequestAttributes();
    const consentToken = requestEnvelope.context.System.user.permissions
      && requestEnvelope.context.System.user.permissions.consentToken;

    if (!consentToken) {
      console.log('NO Consent Token');
      return responseBuilder
        .speak(requestAttributes.t('REMINDER_PERMISSIONS_REQUIRED_MSG'))
        .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
        .getResponse();
    } 

    if (!isAccountLinked(handlerInput)) {
      return handlerInput.responseBuilder
      .speak(requestAttributes.t('ACCOUNT_LINK_REQUIRED_MSG'))
      .withLinkAccountCard()
      .getResponse();
    }

    console.log('Consent Token ok');

    const seniorName = Alexa.getSlotValue(requestEnvelope, 'seniorName');
    console.log('slotvalue:', seniorName);
    
    const reminder_type = Alexa.getSlotValue(requestEnvelope, 'reminder_type');
    console.log('slot:', reminder_type);
   
    const medicamento_type = Alexa.getSlotValue(requestEnvelope, 'medicamentos');
    console.log('slot medicamento:', medicamento_type);

   const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();

      if(seniorName!==null && seniorName!==undefined){
        // Save the senior name in session attributes
        console.log("senior name not null;");
        console.log(seniorName);
        sessionAttributes.currentSeniorName = seniorName;
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentSeniorName");
        console.log(sessionAttributes.currentSeniorName);
      }
      if(reminder_type!==null && reminder_type!==undefined ){
        console.log("Valor crudo del slot 'reminder_type':", reminder_type);
    
        const reminderTypeSlot = Alexa.getSlot(requestEnvelope, 'reminder_type');
        let resolvedReminderTypes = [];

        const resolutions = reminderTypeSlot?.resolutions?.resolutionsPerAuthority?.[0];

        // Prioridad 1: Usar la resolución de entidades de Alexa si está disponible.
        if (resolutions && resolutions.values && resolutions.values.length > 0) {
          console.log("resolutions", "Usar la resolución de entidades de Alexa");
            resolvedReminderTypes = resolutions.values.map(v => v.value.name);
        } 
        // Prioridad 2: Si no hay resolución, usar nuestro parser manual.
        else if (reminder_type) {
          console.log("resolutions", "usar nuestro parser manual");
            resolvedReminderTypes = parseReminderTypes(reminder_type, KNOWN_REMINDER_TYPES);
        }

        console.log("Categorías resueltas:", resolvedReminderTypes);
        sessionAttributes.currentReminderType = resolvedReminderTypes;

        if(resolvedReminderTypes.some(type => type.toLowerCase() === "medicamentos")){
          console.log("incluye medicamentos");
          sessionAttributes.currentService = "medicamentos";
          sessionAttributes.remindersCategorys=[];
        }else{
          console.log("NOINCLUYE medicamentos");
          sessionAttributes.currentService = "recordatorios";
          sessionAttributes.remindersCategorys=[];
        }
    
        // Set the updated attributes back
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentReminderType");
        console.log(sessionAttributes.currentReminderType);
      }else{
        console.log("ANOINCLUYE medicamentos");
      }
      if (medicamento_type !== null && medicamento_type !== undefined) {
        console.log("Valor crudo del slot 'medicamento_type':", medicamento_type);
    
        const medicamentoTypeSlot = Alexa.getSlot(requestEnvelope, 'medicamentos');
        let resolvedMedicamentosTypes = [];
    
        const resolutions = medicamentoTypeSlot?.resolutions?.resolutionsPerAuthority?.[0];
    
        if (resolutions && resolutions.values && resolutions.values.length > 0) {
            console.log("resolutions", "Usar la resolución de entidades de Alexa para medicamentos");
            resolvedMedicamentosTypes = resolutions.values.map(v => v.value.name);
        } else if (medicamento_type) {
            console.log("resolutions", "usar nuestro parser manual para medicamentos");
            resolvedMedicamentosTypes = parseReminderTypes(medicamento_type, KNOWN_MEDICAMENTO_TYPES);
        }
    
        console.log("Tipos de medicamentos resueltos:", resolvedMedicamentosTypes);
        sessionAttributes.currentReminderType = resolvedMedicamentosTypes;
    
        if (resolvedMedicamentosTypes.some(type => type.toLowerCase() === "recordatorios")) {
            console.log("incluye recordatorios");
            sessionAttributes.currentService = "recordatorios";
            sessionAttributes.remindersCategorys = [];
        } else {
            console.log("NOINCLUYE recordatorios");
            sessionAttributes.currentService = "medicamentos";
            sessionAttributes.remindersCategorys=[];
        }
    
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
        console.log("sessionAttributes.currentReminderType (medicamento):", sessionAttributes.currentReminderType);
    }else{
      console.log("BNOINCLUYE medicamentos");
    }
  
    
   // Set the updated attributes back
   //handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
   console.log("sessionAttributes.currentService");
   console.log(sessionAttributes.currentService);
    const currentSeniorName = sessionAttributes.currentSeniorName || null;
    var adultos = sessionAttributes.patients;
    var speechText = '';
    var nombres = adultos.map(adulto => adulto.firstname.toLowerCase());
    console.log("nombres:::");
   console.log(nombres);
   console.log("sessionAttributes" + sessionAttributes);
     
    var shouldEndSession = false;
    if(currentSeniorName){
     let coinside = isNameSimilar(nombres, currentSeniorName,handlerInput,sessionAttributes);
      console.log("coinside:::");
   console.log(coinside);
        if (coinside) {
          try {
            console.log('inside try');
            console.log('Test last dep');
            if (sessionAttributes.currentService === 'medicamentos') {
              speechText = await processMedications(handlerInput, sessionAttributes.currentSeniorName.toLowerCase());
            } else {
              speechText = await processReminders(handlerInput, sessionAttributes.currentSeniorName.toLowerCase());
            }
          } catch (error) {
            speechText = handleGetRemindersError(error, handlerInput.responseBuilder);
          }
      } else {

        const validSeniorNames = [
          "abuelos", "abuela", "abuelo", "mayores", "adulto", "adultos",
          "mis adultos mayores", "mis abuelos", "mis abuelas", "mis mayores",
          "mis adultos", "mis adulto", "mis adultas", "mis abuelas", "mis abuelos"
      ];
      
      if (validSeniorNames.includes(currentSeniorName)) {
          const lastNombre = nombres.pop();
          speechText = requestAttributes.t('CONFIRM_SENIOR_NAMES_MSG',  sessionAttributes.currentService, nombres.join(', '), lastNombre);
      } else {
          speechText = requestAttributes.t('SENIOR_NOT_FOUND_MSG', currentSeniorName, sessionAttributes.currentService);
      }
        
      
      }

    }else{
      
        if (nombres.length > 1) {
          const lastNombre = nombres.pop();
          speechText = requestAttributes.t('CONFIRM_SENIOR_NAMES_MSG',  sessionAttributes.currentService, nombres.join(', '), lastNombre);
      } else {
          sessionAttributes.currentSeniorName = nombres[0];
      
          // Set the updated attributes back
          handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
          try {
            console.log('inside try', nombres[0]);
            if (sessionAttributes.currentService === 'medicamentos') {
              speechText = await processMedications(handlerInput,nombres[0]);
            } else {
              speechText = await processReminders(handlerInput,nombres[0]);
            }
          } catch (error) {
            speechText = handleGetRemindersError(error, handlerInput.responseBuilder);
          }
      }
    }

    if(speechText === requestAttributes.t('GET_REMINDERS_ERROR_MSG')){
      
      shouldEndSession = true;
    }
    console.log("END SESSION", handlerInput.responseBuilder.getResponse().shouldEndSession);
    return responseBuilder
      .speak(speechText)
      .reprompt(requestAttributes.t('GENERIC_REPROMPT_MSG'))
      .withShouldEndSession(false)
      .getResponse();

  }
};



module.exports = SetRemindersFromLuciaIntentHandler;

