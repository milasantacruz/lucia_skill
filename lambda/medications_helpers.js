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
  const reminderClient = serviceClientFactory.getReminderManagementServiceClient();
  const timeZoneId = "America/Argentina/Buenos_Aires";
  var currentMedicamento = "";
  var medicamentosCategorys = new Set();
  var sessionAttributes = attributesManager.getSessionAttributes();
  currentMedicamento = sessionAttributes.currentMedicamento;
  sessionAttributes.medicamentos = medicamentos;
  attributesManager.setSessionAttributes(sessionAttributes);
  medicamentos.map((medicamento) => {
    var currentCategory = medicamento.medication;
    console.log("medicamento map category", medicamento);
    console.log("medicamento map category", medicamento.category);
    medicamentosCategorys.add(currentCategory);
  });

  // Convertir el conjunto de nuevo a un array
  medicamentosCategorys = Array.from(medicamentosCategorys);

  //verificar si el usuario especifico un tipo de recordatorio
  console.log("reminder_type:", currentMedicamento);

  if (currentMedicamento === null || currentMedicamento === undefined) {
    console.log("if:", "1");
    sessionAttributes.currentMedicamento = medicamentosCategorys;
    attributesManager.setSessionAttributes(sessionAttributes);
    console.log(
      "sessionAttributes.currentMedicamento",
      sessionAttributes.currentMedicamento
    );
    return [
      `${seniorName} tiene medicamentos de  ${medicamentosCategorys}, dime, cual de estas categorias deseas configurar`,
    ];
  } else {

    if (currentMedicamento[0] === "medicamentos") {
      console.log("if:", "3");
      sessionAttributes.currentMedicamento = medicamentosCategorys;
      attributesManager.setSessionAttributes(sessionAttributes);
      console.log(
        "sessionAttributes.currentMedicamento",
        sessionAttributes.currentMedicamento
      );
      return [
        `${seniorName} tiene medicamentos de  ${medicamentosCategorys}. Deseas configurarlos todos?`,
      ];
    } else {
      //return [`${seniorName} tiene medicamentos de  ${medicamentosCategorys}, Deseas configurarlos todos?`];
      return [
        `Voy a configurar ${currentMedicamento.join(
          ", "
        )} para ${seniorName} , ¿Estas de acuerdo?`,
      ];
    }
  }
}

async function createMedication(
  medication,
  reminderClient,
  timeZoneId,
  currentMedicamento
) {
  if (currentMedicamento && Array.isArray(currentMedicamento)) {
    let categoryMatches = false;

    for (let i = 0; i < currentMedicamento.length; i++) {
      const type = currentMedicamento[i];
      console.log("//////");
      console.log("medication.category:", medication.category.toLowerCase());
      console.log("type:", type.toLowerCase());
      
      const result = medication.category.toLowerCase().indexOf(type.toLowerCase()) !== -1;
      console.log("result:", result);
      
      if (result) {
          categoryMatches = true;
          break; // Salir del bucle si se encuentra una coincidencia
      }
  }
  

    console.log("categoryMatches:", categoryMatches);

    if (!categoryMatches) {
      // console.log(`Skipping reminder "${reminder.title}" as it doesn't match currentMedicamento`);
      return null; // or return early if it doesn't match
    } else {
      const reminderText = medication.title;

      //HOURS
      const hoursString = medication.hours.replace(/\\"/g, '"');
      const timeArray = JSON.parse(hoursString);

      //DATES
      const now = new Date();
      const startDateTimeNow = utcToZonedTime(now, timeZoneId);
      const startDateTime = utcToZonedTime(medication.start_date, timeZoneId);
      const startDateTimeF = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", {
        timeZone: timeZoneId,
      });
      const endDateTime = utcToZonedTime(medication.end_date, timeZoneId);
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
      const rruleArray = JSON.parse(recurrence.replace(/\\"/g, '"'));

      const cleanedRruleArray = rruleArray.map((rule) =>
        rule.replace("RRULE:", "")
      ); //.replace(/INTERVAL=\d+;?/g, '')
      console.log("cleanedRruleArray:", cleanedRruleArray);

      //Switch categorias
      var reminderRequest = {};
      var finalRrules = [];

      if (
        cleanedRruleArray.length === 0 ||
        cleanedRruleArray[0].trim() === ""
      ) {
        console.log("cleanedArray EMPTY");
        reminderRequest = {
          requestTime: new Date().toISOString(), //
          trigger: {
            type: "SCHEDULED_ABSOLUTE",
            scheduledTime: startDateTimeF,
            timeZoneId: timeZoneId,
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
      } else {
        const rRuleObject = parseRRuleToObject(cleanedRruleArray[0]);
        console.log("rRuleObject:", rRuleObject);
        console.log("timearray:", timeArray);

        // if (rRuleObject && Object.keys(rRuleObject).length > 0) {
        // rRuleObject no está vacío
        console.log("rRuleObject no está vacío:", rRuleObject);
        // Continuar con el procesamiento
        switch (rRuleObject.FREQ) {
          case "DAILY":
            console.log("ISDAYLY:");
            //si es diario: iterar sobre timearray y crear un rrule x cada hora
            for (const timeElement of timeArray) {
              const currentRule = rRuleObject;
              const time = timeElement;
              const timeSplit = time.split(":");
              console.log("timearray split:", timeSplit);
              const hour = timeSplit[0];
              const minute = timeSplit[1];
              const second = timeSplit[2];
              currentRule.BYHOUR = hour;
              currentRule.BYMINUTE = minute;
              currentRule.BYSECOND = second;
              currentRule.INTERVAL = 1;
              // Eliminar las propiedades UNTIL y COUNT si existen
              if (currentRule.UNTIL) {
                delete currentRule.UNTIL;
              }
              if (currentRule.COUNT) {
                delete currentRule.COUNT;
              }
              if (currentRule.BYSETPOS) {
                delete currentRule.BYSETPOS;
              }
              finalRrules.push(objectToRRule(currentRule));
            }

            reminderRequest = {
              requestTime: new Date().toISOString(), //
              trigger: {
                type: "SCHEDULED_ABSOLUTE",
                //scheduledTime: formattedStartDateTime,
                timeZoneId: timeZoneId,
                recurrence: {
                  //startDateTime: formattedStartDateTime,
                  //endDateTime: formattedEndDateTime,
                  recurrenceRules: finalRrules,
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
            break;
          case "WEEKLY":
            console.log("ISWEEKLY:", rRuleObject.BYDAY);
            //iterar sobre BYDAY y crear un rrule x cada dia
            for (const dayElement of rRuleObject.BYDAY) {
              const currentRule = rRuleObject;
              currentRule.BYDAY = dayElement;
              if (timeArray.length > 0){
                const time = timeArray[0];
              const timeSplit = time.split(":");
              const hour = timeSplit[0];
              const minute = timeSplit[1];
              // const second = timeSplit[2];
              currentRule.BYHOUR = hour;
              currentRule.BYMINUTE = minute;
              currentRule.INTERVAL = 1;
              }
              
              //currentRule.BYSECOND = second;
              if (currentRule.UNTIL) {
                delete currentRule.UNTIL;
              }
              if (currentRule.COUNT) {
                delete currentRule.COUNT;
              }
              if (currentRule.BYSETPOS) {
                delete currentRule.BYSETPOS;
              }
              finalRrules.push(objectToRRule(currentRule));
            }
            reminderRequest = {
              requestTime: startDateTimeNow,
              trigger: {
                type: "SCHEDULED_ABSOLUTE",
                //scheduledTime: formattedStartDateTime,
                timeZoneId: timeZoneId,
                recurrence: {
                  //startDateTime: formattedStartDateTime,
                  //endDateTime: formattedEndDateTime,
                  recurrenceRules: finalRrules,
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
            break;
          case "MONTHLY":
            console.log("ISMONTHLY:");
            const currentRuleMonthly = rRuleObject;
            const timeMonthly = timeArray[0];
            const timeSplitMonthly = timeMonthly.split(":");
            const hourMonthly = timeSplitMonthly[0];
            const minuteMonthly = timeSplitMonthly[1];
            //const secondMonthly = timeSplitMonthly[2];
            currentRuleMonthly.BYHOUR = hourMonthly;
            currentRuleMonthly.BYMINUTE = minuteMonthly;
            currentRuleMonthly.INTERVAL = 1;
            //currentRuleMonthly.BYSECOND = secondMonthly;
            if (currentRuleMonthly.UNTIL) {
              delete currentRuleMonthly.UNTIL;
            }
            if (currentRuleMonthly.COUNT) {
              delete currentRuleMonthly.COUNT;
            }
            if (currentRuleMonthly.BYSETPOS) {
              delete currentRuleMonthly.BYSETPOS;
            }
            finalRrules.push(objectToRRule(currentRuleMonthly));
            reminderRequest = {
              requestTime: new Date().toISOString(),
              trigger: {
                type: "SCHEDULED_ABSOLUTE",
                // scheduledTime: formattedStartDateTime,
                timeZoneId: timeZoneId,
                recurrence: {
                  //startDateTime: formattedStartDateTime,
                  //endDateTime: formattedEndDateTime,
                  recurrenceRules: finalRrules,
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
            break;
          case "YEARLY":
            console.log("ISYEARLY:");
            const currentRuleYearly = rRuleObject;
            const timeYearly = timeArray[0];
            const timeSplitYearly = timeYearly.split(":");
            const hourYearly = timeSplitYearly[0];
            const minuteYearly = timeSplitYearly[1];
            //const secondYearly = timeSplitYearly[2];
            currentRuleYearly.BYHOUR = hourYearly;
            currentRuleYearly.BYMINUTE = minuteYearly;
            //currentRuleYearly.BYSECOND = secondYearly;
            currentRuleYearly.INTERVAL = 1;
            if (currentRuleYearly.UNTIL) {
              delete currentRuleYearly.UNTIL;
            }
            if (currentRuleYearly.COUNT) {
              delete currentRuleYearly.COUNT;
            }
            if (currentRuleYearly.BYSETPOS) {
              delete currentRuleYearly.BYSETPOS;
            }
            finalRrules.push(objectToRRule(currentRuleYearly));
            reminderRequest = {
              requestTime: new Date().toISOString(),
              trigger: {
                type: "SCHEDULED_ABSOLUTE",
                //scheduledTime: formattedStartDateTime,
                timeZoneId: timeZoneId,
                recurrence: {
                  //startDateTime: formattedStartDateTime,
                  //endDateTime: formattedEndDateTime,
                  recurrenceRules: finalRrules,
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
            break;
          default:
            console.log("ISDEFAULT:");
            reminderRequest = {
              requestTime: new Date().toISOString(),
              trigger: {
                type: "SCHEDULED_ABSOLUTE",
                timeZoneId: timeZoneId,
                //scheduledTime: formattedStartDateTime,
                recurrence: {
                  startDateTime: formattedStartDateTime,
                  //endDateTime: formattedEndDateTime,
                  recurrenceRules: cleanedRruleArray,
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
        }
      }

      console.log(reminderRequest);
      console.log(finalRrules);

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
  } else {
    return `Lo siento, no he podido configurar el recordatorio . Las categorias no coinsiden.`;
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
