const { getMedicamentos } = require("./lib/api_client");
const { buildReminderRequests } = require("./lib/reminder_builder");
const log = require('./lib/log');

async function createMedication(
    sessionAtribute,
    senior,
    medication,
    reminderClient,
    timeZoneId,
    currentReminderType
) {
    log.info('Iniciando createMedication', { senior, medicationName: medication.medication });
    
    const reminderType = Array.isArray(currentReminderType) ? currentReminderType[0] : currentReminderType;

    const reminderRequests = buildReminderRequests(medication, "medicamentos", senior, timeZoneId);

    if (!reminderRequests || reminderRequests.length === 0) {
        log.warn('No se generaron peticiones de recordatorio para el medicamento.', { medication });
        return `No se crearon recordatorios para ${medication.medication}, puede que su fecha de fin ya haya pasado.`;
    }

    const reminderPromises = reminderRequests.map(request => {
        log.info('Enviando la siguiente solicitud de creación de recordatorio de medicamento a la API de Alexa:', { request });
        return reminderClient.createReminder(request);
    });
    
    const results = await Promise.allSettled(reminderPromises);

    const successfulCreations = results.filter(r => r.status === 'fulfilled').length;
    const failedCreations = results.length - successfulCreations;

    results.forEach(result => {
        if (result.status === 'fulfilled') {
            log.info("Reminder de medicamento creado con éxito:", { reminderId: result.value.alertToken });
        } else {
            log.error("Error creando reminder de medicamento:", { error: result.reason.message }, result.reason);
        }
    });

    let responseText = "";
    if (successfulCreations > 0) {
        responseText += `He configurado ${successfulCreations} recordatorios para ${medication.medication}. `;
    }
    if (failedCreations > 0) {
        responseText += `Falló la creación de ${failedCreations} recordatorios para ${medication.medication}.`;
    }

    return responseText.trim() || 'No se configuró ningún recordatorio.';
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
  return "No tienes medicamentos configurados. Ingresa en la app de Lucia para configurarlos.";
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
