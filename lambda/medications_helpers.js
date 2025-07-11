const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const Speech = require('ssml-builder');
const { getMedicamentos } = require("./lib/api_client");
const { normalizeString } = require("./lib/utils");
const { buildReminderRequests } = require("./lib/reminder_builder"); // Reutilizamos el builder!

function splitRRules(rruleString) {
    rruleString = rruleString.trim();
    const rruleArray = rruleString.split(" RRULE:");
    if (rruleArray[0].startsWith("RRULE:")) {
        rruleArray[0] = rruleArray[0].substring(6);
    }
    for (let i = 1; i < rruleArray.length; i++) {
        rruleArray[i] = rruleArray[i];
    }
    return rruleArray;
}

async function createMedication(
    sessionAtribute,
    senior,
    medication,
    reminderClient,
    timeZoneId,
    currentReminderType
) {
    // La lógica de negocio para un medicamento es crear un objeto "reminder" compatible
    // y luego usar el mismo builder.
    console.log("medication:::", medication);
    console.log("senior:::", senior);
    console.log("timeZoneId:::", timeZoneId);
    console.log("reminderClient:::", reminderClient);
    console.log("currentReminderType:::", currentReminderType);
    const reminderData = {
        title: medication.medication,
        hours: "[]", // Los medicamentos en tu estructura no parecen tener horas específicas, se usa la recurrencia
        start_date: medication.date_start,
        end_date: medication.date_end,
        recurrence: JSON.stringify(splitRRules(medication.recurrency)),
        category: 'medicamento'
    };
    
    const reminderRequest = buildReminderRequests(reminderData, currentReminderType, senior, timeZoneId);

    try {
        const reminderResponse = await reminderClient.createReminder(reminderRequest);
        console.log("reminderResponse:", reminderResponse);
        return `He configurado el recordatorio de medicamento: ${medication.medication}.`;
    } catch (error) {
        console.error("Error creating medication reminder:", error);
        if (error.name === 'ServiceException') {
            return `El recordatorio para "${medication.medication}" se omitió debido a un error.`;
        }
        return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${medication.medication}".`;
    }
}


async function parseMedicamentos(
  medicamentos,
  serviceClientFactory,
  attributesManager,
  seniorName
) {
  var medicamentosCategorys = new Set();
  var sessionAttributes = attributesManager.getSessionAttributes();
  sessionAttributes.medicamentos = medicamentos;
  sessionAttributes.currentService = "medicamentos";
  attributesManager.setSessionAttributes(sessionAttributes);
  medicamentos.map((medicamento) => {
    medicamentosCategorys.add(medicamento.medication);
  });

  medicamentosCategorys = Array.from(medicamentosCategorys);

  return [
    `Voy a configurar los medicamentos ${medicamentosCategorys.join(
      ", "
    )} para ${seniorName}, ¿Estas de acuerdo?`,
  ];
}


async function processMedications(handlerInput, seniorName) {
    const { serviceClientFactory } = handlerInput;
    const accessToken = handlerInput.requestEnvelope.context.System.user.accessToken;
    const attributesManager = handlerInput.attributesManager;
    var patients = attributesManager.getSessionAttributes().patients;
    var senior = patients.find(
        (patient) => patient.firstname.toLowerCase() === seniorName.toLowerCase()
    );

    if (senior) {
        try {
            const userMedicamentos = await getMedicamentos(accessToken, senior.id);
            if (userMedicamentos.length > 0) {
                return await handleExistingMedicamentos(
                    userMedicamentos,
                    serviceClientFactory,
                    attributesManager,
                    seniorName
                );
            } else {
                return handleNoMedicamentos();
            }
        } catch (error) {
            return handleGetMedicamentosError(error);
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
  return "No tienes medicamentos configurados. ¿Quieres configurar un nuevo recordatorio?";
}

function handleNoSenior() {
  return "El Adulto Mayor no se encuentra registrado. Por favor, regístralo desde la aplicación de Lucia.";
}

function handleGetMedicamentosError(error) {
  if (error.response) {
    console.error("Server response error:", error.response.data);
  } else if (error.request) {
    console.error("No response received:", error.request);
  } else {
    console.error("Error setting up the request:", error.message);
  }
  return "Lo sentimos, hubo un error al recuperar tus medicamentos. Por favor inténtalo de nuevo más tarde..";
}

module.exports = {
  parseMedicamentos,
  createMedication,
  handleExistingMedicamentos,
  handleNoMedicamentos,
  handleNoSenior,
  handleGetMedicamentosError,
  processMedications
}
