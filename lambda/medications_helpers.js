const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const axios = require("axios");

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

  // Añadir el prefijo "RRULE:" a cada parte excepto la primera
  for (let i = 1; i < rruleArray.length; i++) {
      rruleArray[i] = "RRULE:" + rruleArray[i];
  }

  return rruleArray;
}

async function createMedication(
  medication,
  reminderClient,
  timeZoneId
) {
      const reminderText = medication.medication;
      const recurrencia = medication.recurrency;
      const finalRecurrencia = splitRRules(recurrencia);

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
      const recurrence = medication.recurrence;
      
    
      const reminderRequest = {
        requestTime: new Date().toISOString(), //
        trigger: {
          type: "SCHEDULED_ABSOLUTE",
          //scheduledTime: formattedStartDateTime,
          timeZoneId: timeZoneId,
          recurrence: {
            startDateTime: formattedStartDateTime,
            endDateTime: formattedEndDateTime,
            recurrenceRules:finalRecurrencia ,
          },
        },
        alertInfo: {
          spokenInfo: {
            content: [{ locale: "es-ES", text: reminderText }],
          },
        },
        pushNotification: {
          status: "ENABLED",
        },
      };

      console.log(reminderRequest);
      console.log(finalRecurrencia);

      try {
        const reminderResponse = await reminderClient.createReminder(
          reminderRequest
        );
        console.log("reminderResponse:", reminderResponse);
        return `He configurado un recordatorio recurrente para ti con el título: ${reminderText} para ${formattedStartDateTime}.`;
      } catch (error) {
        console.error("Error creating medication:", error);
        if (error.name === "ServiceException") {
          return `Lo siento, tuve problemas al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        } else {
          return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        }
      }
}

async function processMedicamentos(handlerInput, seniorName) {
  const { serviceClientFactory } = handlerInput;
  const accessToken =
    handlerInput.requestEnvelope.context.System.user.accessToken;
  const attributesManager = handlerInput.attributesManager;
  var patients = attributesManager.getSessionAttributes().patients;
  var seniorId = "";
  console.log("patients:", patients);
  console.log("seniorName:", seniorName);

  var senior = patients.find(
    (patient) => patient.firstname.toLowerCase() === seniorName.toLowerCase()
  );

  if (senior) {
    seniorId = senior.id;
    console.log("seniorId:", seniorId);

    const userMedications = await getMedicamentos(accessToken, seniorId);

    if (userMedications.length > 0) {
      return await handleExistingMedicamentos(
        userMedications,
        serviceClientFactory,
        attributesManager,
        seniorName
      );
    } else {
      return handleNoMedicamentos();
    }
  } else {
    return handleNoSenior();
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
  processMedicamentos,
  createMedication,
  handleExistingMedicamentos,
  handleNoMedicamentos,
  handleNoSenior,
  handleGetMedicamentosError,
}
