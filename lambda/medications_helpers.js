const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require("axios");
var Speech = require('ssml-builder');

function isAccountLinked(handlerInput) {
  const accessToken =
    handlerInput.requestEnvelope.context.System.user.accessToken;
  return accessToken !== undefined;
}

async function getMedicamentos(accessToken, seniorId) {
  console.log("getuserMedications triggered");

  const config = {
    method: "get",
    maxBodyLength: Infinity,
   url: `https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda/inventario?patient_id=${seniorId}`,
    headers: {
      Accept: "*/*",
      Authorization: `Bearer ${accessToken}`,
    },
  };

  try {
    const response = await axios.request(config);
    console.log(JSON.stringify(response.data));
    return response.data;
  } catch (error) {
    throw error;
  }
}

async function parseMedicamentos(
  medicamentos,
  serviceClientFactory,
  attributesManager,
  seniorName
) {
 // var currentMedicamento = "";
  var medicamentosCategorys = new Set();
  var sessionAttributes = attributesManager.getSessionAttributes();
  //currentMedicamento = sessionAttributes.currentMedicamento;
  sessionAttributes.medicamentos = medicamentos;
  sessionAttributes.currentService = "medicamentos";
  attributesManager.setSessionAttributes(sessionAttributes);
  medicamentos.map((medicamento) => {
    var currentCategory = medicamento.medication;
    console.log("medicamento map category", medicamento);
    console.log("medicamento map category", medicamento.category);
    medicamentosCategorys.add(currentCategory);
  });

  // Convertir el conjunto de nuevo a un array
  medicamentosCategorys = Array.from(medicamentosCategorys);

  return [
    `Voy a configurar ${medicamentosCategorys.join(
      ", "
    )} para ${seniorName} , ¿Estas de acuerdo?`,
  ];
}

function splitRRules(rruleString) {
  // Eliminar espacios en blanco al principio y al final de la cadena
  rruleString = rruleString.trim();

  // Dividir la cadena en partes usando el delimitador " RRULE:"
  const rruleArray = rruleString.split(" RRULE:");

  // Eliminar el prefijo "RRULE:" de la primera parte si existe
  if (rruleArray[0].startsWith("RRULE:")) {
      rruleArray[0] = rruleArray[0].substring(6);
  }

  // Añadir el prefijo "RRULE:" a cada parte excepto la primera y luego eliminarlo
  for (let i = 1; i < rruleArray.length; i++) {
      rruleArray[i] = rruleArray[i];
  }

  return rruleArray;
}

function normalizeString(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function buildSsml(senior, reminderText) {
  const builder = new Speech();
  const normalizedSenior = normalizeString(senior);
  const normalizedReminderText = normalizeString(reminderText);

  builder
      .say(`${normalizedSenior} tiene un recordatorio de medicamentos:`)
      .sayAs({ word: normalizedReminderText, interpret: 'spell-out' });

  return builder.ssml();
}

async function createMedication(
  senior,
  medication,
  reminderClient,
  timeZoneId
) {
      const reminderText = medication.medication;
      const recurrencia = medication.recurrency;
      const finalRecurrencia = splitRRules(recurrencia);
      const ssml = buildSsml(senior, reminderText);

      //DATES
      const now = new Date();
      const startDateTimeNow = utcToZonedTime(now, timeZoneId);
      const startDateTime = utcToZonedTime(medication.date_start, timeZoneId);
      const startDateTimeF = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", {
        timeZone: timeZoneId,
      });
      const endDateTime = utcToZonedTime(medication.date_end, timeZoneId);
      const formattedStartDateTime = format(
        startDateTimeNow,
        "yyyy-MM-dd'T'HH:mm:ss",
        { timeZone: timeZoneId }
      );
      const formattedEndDateTime = format(
        endDateTime,
        "yyyy-MM-dd'T'HH:mm:ss",
        { timeZone: timeZoneId }
      );
      
    
      let reminderRequest = {};

      if(recurrencia === ""){
        reminderRequest = {
          requestTime: new Date().toISOString(), //
          trigger: {
            type: "SCHEDULED_ABSOLUTE",
            scheduledTime: startDateTimeF,
            timeZoneId,
          },
          alertInfo: {
            spokenInfo: {
              content: [{ 
                locale: "es-ES", 
                text: `${reminderText} -${senior}-`,
                 ssml:ssml
              }],
            },
          },
          pushNotification: {
            status: "ENABLED",
          },
        };

      }else{
        reminderRequest = {
          requestTime: new Date().toISOString(), //
          trigger: {
            type: "SCHEDULED_ABSOLUTE",
            timeZoneId,
            recurrence: {
              startDateTime: formattedStartDateTime,
              endDateTime: formattedEndDateTime,
              recurrenceRules:finalRecurrencia ,
            },
          },
          alertInfo: {
            spokenInfo: {
              content: [{ 
                locale: "es-ES", 
                text: `${reminderText} -${senior}-`,
                ssml:ssml
              }],
            },
          },
          pushNotification: {
            status: "ENABLED",
          },
        };
      }

      console.log(reminderRequest);
      console.log(finalRecurrencia);

      try {
        const reminderResponse = await reminderClient.createReminder(
          reminderRequest
        );
        console.log("reminderResponse:", reminderResponse);
        return `He configurado un recordatorio recurrente para ti con el título: ${reminderText} para ${formattedStartDateTime}.`;
      } catch (error) {
        console.error("Error creating medication:", error.response.code);
        if (error.response.code === "INVALID_INPUT_ERROR" || error.response.code === "TRIGGER_SCHEDULED_TIME_IN_PAST") {
          return `El recordatorio para  "${reminderText}" se omitió  debido a que su fecha figura como finalizado.`;
        } else if (error.name === "ServiceException"){
            
        }
        else {
          return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        }
      }
}



async function handleExistingMedicamentos(
  userMedications,
  serviceClientFactory,
  attributesManager,
  seniorName
) {
  const speechTexts = await parseMedicamentos(
    userMedications,
    serviceClientFactory,
    attributesManager,
    seniorName
  );
  const speechText = speechTexts.join(", ");
  return speechText;
}

function handleNoMedicamentos() {
  const speechText =
    "No tienes medicamentos configurados. ¿Quieres configurar un nuevo recordatorio?";
  return speechText;
}

function handleNoSenior() {
  const speechText =
    "El Adulto Mayor no se encuentra registrado. Por favor, regístralo desde la aplicación de Lucia.";
  return speechText;
}


function handleGetMedicamentosError(error) {
  if (error.response) {
    console.error("Server response error:", error.response.data);
    console.error("Status code:", error.response.status);
    console.error("Headers:", error.response.headers);
  } else if (error.request) {
    console.error("No response received:", error.request);
  } else {
    console.error("Error setting up the request:", error.message);
  }
  console.error("Config:", error.config);

  const speechText =
    "Lo sentimos, hubo un error al recuperar tus medicamentos. Por favor inténtalo de nuevo más tarde..";
  return speechText;
}

module.exports = {
  isAccountLinked,
  getMedicamentos,
  parseMedicamentos,
  createMedication,
  handleExistingMedicamentos,
  handleNoMedicamentos,
  handleNoSenior,
  handleGetMedicamentosError,
}
