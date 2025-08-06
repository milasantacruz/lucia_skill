const Alexa = require('ask-sdk-core');


const { handleGetMedicamentosError, processMedicamentos, isAccountLinked } = require('../../reminders_helpers');

const RecordarMedicamentosIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'RecordarMedicamentosIntent';
    },
    async handle(handlerInput) {

        const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
        const consentToken = requestEnvelope.context.System.user.permissions
        && requestEnvelope.context.System.user.permissions.consentToken;

        if (!consentToken) {
        console.log('NO Consent Token');
        return responseBuilder
            .speak('Por favor , Habilite los permisos de Recordatorio en la aplicación Amazon Alexa..')
            .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
            .getResponse();
        } 

        if (!isAccountLinked(handlerInput)) {
        return handlerInput.responseBuilder
        .speak("Para usar esta habilidad, primero debes vincular tu cuenta de Amazon con la aplicación de Lucia. Te he enviado una notificación a tu dispositivo con un enlace para vincular tu cuenta. Por favor, sigue las instrucciones en la notificación o en la aplicación de Alexa.")
        .withLinkAccountCard()
        .getResponse();
        }

        const seniorName = Alexa.getSlotValue(requestEnvelope, 'seniorName');
        console.log('slotvalue:', seniorName);
        
        const medicamentos = Alexa.getSlotValue(requestEnvelope, 'medicamentos');
        console.log('slot:', medicamentos);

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
          if(medicamentos!==null && medicamentos!==undefined){
            // Save the senior name in session attributes
            console.log("reminder_type name not null;");
            console.log(medicamentos);
            var currentMedicamento = [];
            currentMedicamento = medicamentos.split(" ");
            sessionAttributes.currentMedicamento = currentMedicamento;
        
            // Set the updated attributes back
            handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
            console.log("sessionAttributes.currentMedicamento");
            console.log(sessionAttributes.currentMedicamento);
          }

          sessionAttributes.currentService = "medicamentos";
          handlerInput.attributesManager.setSessionAttributes(sessionAttributes);

          const currentSeniorName = sessionAttributes.currentSeniorName || null;
          let adultos = sessionAttributes.patients;
          let speechText = '';
          let nombres = adultos.map(adulto => adulto.firstname.toLowerCase());
    
          if(currentSeniorName){
     
            if (nombres.includes(currentSeniorName.toLowerCase())) {
              try {
                console.log('inside try');
                speechText = await processMedicamentos(handlerInput,currentSeniorName.toLowerCase());
              } catch (error) {
                speechText = handleGetMedicamentosError(error, handlerInput.responseBuilder);
              }
          } else {
    
            if(currentSeniorName === "abuelos" || currentSeniorName === "abuela" || currentSeniorName === "abuelo"){
              const lastNombre = nombres.pop();
              speechText = "Deseas configurar los recordatorios para  " + nombres.join(', ') + " Ó " + lastNombre + ".";
            }else{
              speechText =`Tu lista de Adultos Mayores no contiene a ${currentSeniorName}. Por favor, regístralo desde la aplicación de Lucia.`;
            }
            
          
          }
    
        }else{
          
            if (nombres.length > 1) {
              const lastNombre = nombres.pop();
              speechText = "Deseas configurar los recordatorios para  " + nombres.join(', ') + " Ó " + lastNombre + ".";
          } else {
              sessionAttributes.currentSeniorName = nombres[0];
          
              // Set the updated attributes back
              handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
              try {
                console.log('inside try', nombres[0]);
                speechText = await processMedicamentos(handlerInput,nombres[0]);
              } catch (error) {
                speechText = handleGetMedicamentosError(error, handlerInput.responseBuilder);
              }
          }
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};

module.exports = RecordarMedicamentosIntentHandler;



/*
const medicamentos = [
    {
        titulo: "Paracetamol",
        fecha: "2024-08-05",
        horas: ["08:00", "14:00", "20:00"]
    },
    {
        titulo: "Ibuprofeno",
        fecha: "2024-08-02",
        horas: ["09:00", "15:00", "21:00"]
    },
    {
        titulo: "Amoxicilina",
        fecha: "2024-08-06",
        horas: ["07:00", "13:00", "19:00"]
    },
    {
        titulo: "Loratadina",
        fecha: "2023-08-07",
        horas: ["10:00", "16:00", "22:00"]
    },
    {
        titulo: "Metformina",
        fecha: "2024-08-05",
        horas: ["06:00", "12:00", "18:00"]
    },
    {
        titulo: "Omeprazol",
        fecha: "2024-08-06",
        horas: ["08:30", "14:30", "20:30"]
    },
    {
        titulo: "Aspirina",
        fecha: "2024-08-07",
        horas: ["07:30", "13:30", "19:30"]
    },
    {
        titulo: "Simvastatina",
        fecha: "2024-08-08",
        horas: ["09:30", "15:30", "21:30"]
    },
    {
        titulo: "Levotiroxina",
        fecha: "2024-08-09",
        horas: ["06:30", "12:30", "18:30"]
    },
    {
        titulo: "Amlodipino",
        fecha: "2024-08-10",
        horas: ["08:15", "14:15", "20:15"]
    },
    {
        titulo: "Losartán",
        fecha: "2024-08-11",
        horas: ["07:15", "13:15", "19:15"]
    },
    {
        titulo: "Atorvastatina",
        fecha: "2024-08-12",
        horas: ["09:15", "15:15", "21:15"]
    }
];
const RecordarMedicamentosIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'RecordarMedicamentosIntent';
    },
    handle(handlerInput) {
        const tiempoSlot = handlerInput.requestEnvelope.request.intent.slots.tiempo.value;
        let speechText = 'No tengo información sobre medicamentos para el período solicitado.';

        // Obtener la fecha actual
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Filtrar medicamentos por fecha según el slot "Tiempo"
        let medicamentosFiltrados = [];
        if (tiempoSlot === 'hoy') {
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == HOY:medDate", medDate);
                console.log("SLOTYPE == HOY:today", today);
                return medDate.getTime() === today.getTime();
            });
        } else if (tiempoSlot === 'mañana') {
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == ma;ana", medDate);
                return medDate.getTime() === tomorrow.getTime();
            });
        } else if (tiempoSlot === 'semana') {
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() + 7);
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == semana", medDate);
                return medDate >= today && medDate <= endOfWeek;
            });
        }

        if (medicamentosFiltrados.length > 0) {
            speechText = 'Aquí tienes tus medicamentos para ' + tiempoSlot + ': ';
            medicamentosFiltrados.forEach(med => {
                speechText += `${med.titulo} a las ${med.horas.join(', ')}. `;
            });
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};*/


