const { format, addMinutes } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const stringSimilarity = require('string-similarity');
var Speech = require('ssml-builder');
const { getMedicamentos, handleExistingMedicamentos, handleNoMedicamentos } = require('./medications_helpers');

const axios = require("axios");
//const { API_ENDPOINT, PATIENT_ID } = process.env;
function isAccountLinked(handlerInput) {
  const accessToken =
    handlerInput.requestEnvelope.context.System.user.accessToken;
  return accessToken !== undefined;
}

async function getUserReminders(accessToken, seniorId) {
  console.log("getUserReminders triggered");

  const config = {
    method: "get",
    maxBodyLength: Infinity,
    //url: `${API_ENDPOINT}/reminders?patient_id=${PATIENT_ID}`,
    //url:`https://vvg0rrf1kl.execute-api.us-east-1.amazonaws.com/dev/reminders?patient_id=${seniorId}`,
    url: `https://7inxqg330m.execute-api.us-east-1.amazonaws.com/dev/lambda/reminders?patient_id=${seniorId}`,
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

function handleGetRemindersError(error) {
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
    "Lo sentimos, hubo un error al recuperar tus recordatorios. Por favor inténtalo de nuevo más tarde..";
  return speechText;
}

async function parseReminders(
  reminders,
  serviceClientFactory,
  attributesManager,
  seniorName
) {
  var currentReminderType = [];
  var remindersCategorys = new Set();
  var sessionAttributes = attributesManager.getSessionAttributes();
  currentReminderType = sessionAttributes.currentReminderType;
  sessionAttributes.reminders = reminders;
  attributesManager.setSessionAttributes(sessionAttributes);
  reminders.map((reminder) => {
    var currentCategory = reminder.category;
    console.log("remindes map category", reminder);
    console.log("remindes map category", reminder.category);
    remindersCategorys.add(currentCategory);
  });

  // Convertir el conjunto de nuevo a un array
  remindersCategorys = Array.from(remindersCategorys);

  //verificar si el usuario especifico un tipo de recordatorio
  console.log("reminder_type:", currentReminderType);

  if (Array.isArray(currentReminderType) && currentReminderType.length === 0) {
    console.log("if:", "1");
    //sessionAttributes.currentReminderType = remindersCategorys;
    //attributesManager.setSessionAttributes(sessionAttributes);
    console.log(
      "sessionAttributes.currentReminderType",
      sessionAttributes.currentReminderType
    );
    return [
      `${seniorName} tiene recordatorios de  ${remindersCategorys}, dime, cual de estas categorias deseas configurar`,
    ];
  } else {
    console.log("reminder_type:", currentReminderType);
    console.log("reminderTypes:", currentReminderType);
    console.log("reminderTypes length:", currentReminderType.length);
    console.log("senior name: ", seniorName);

    if (currentReminderType[0] === "recordatorios") {
      console.log("if:", "3");
      sessionAttributes.currentReminderType = remindersCategorys;
      attributesManager.setSessionAttributes(sessionAttributes);
      console.log(
        "sessionAttributes.currentReminderType",
        sessionAttributes.currentReminderType
      );
      return [
        `${seniorName} tiene recordatorios de  ${remindersCategorys}. Deseas configurarlos todos?`,
      ];
    } else {
      return [
        `Voy a configurar ${currentReminderType.join(
          ", "
        )} para ${seniorName} , ¿Estas de acuerdo?`,
      ];

    }
  }
}

function parseRRuleToObject(rruleString) {
  if (typeof rruleString !== "string" || rruleString.trim() === "") {
    console.error(
      "rruleString es undefined, no es una cadena, o es una cadena vacía."
    );
    return {};
  }

  // Eliminar el prefijo "RRULE:"
  let rrule = rruleString.includes("RRULE:")
    ? rruleString.replace("RRULE:", "")
    : rruleString;

  // Dividir la cadena en partes usando el delimitador ";"
  const parts = rrule.split(";");

  // Crear un objeto para almacenar los componentes
  const rruleObject = {};

  // Iterar sobre cada parte y dividir en clave y valor
  parts.forEach((part) => {
    const [key, value] = part.split("=");

    if (value !== undefined) {
      // Si el valor contiene comas, convertirlo en un array
      if (value.includes(",")) {
        rruleObject[key] = value.split(",");
      } else if (!isNaN(value)) {
        // Si el valor es un número, convertirlo a número
        rruleObject[key] = Number(value);
      } else {
        // De lo contrario, mantenerlo como cadena
        if(key === 'BYDAY'){
          console.log("iSBYDAY:", key);
          rruleObject[key] = [value];

        }else{
          rruleObject[key] = value;
          console.log("NOTBYDAY:",key );
        }
      }
    } else {
      console.warn(`El valor para la clave "${key}" es undefined.`);
    }
  });

  return rruleObject;
}

function objectToRRule(rruleObject) {
  // Crear un array para almacenar las partes del RRule
  const parts = [];

  // Iterar sobre las claves del objeto
  for (const key in rruleObject) {
    if (rruleObject.hasOwnProperty(key)) {
      const value = rruleObject[key];
      // Si el valor es un array, unir los elementos con comas
      if (Array.isArray(value)) {
        parts.push(`${key}=${value.join(",")}`);
      } else {
        // De lo contrario, añadir la clave y el valor tal cual
        parts.push(`${key}=${value}`);
      }
    }
  }

  // Unir todas las partes con ";" y añadir el prefijo "RRULE:"
  //return `RRULE:${parts.join(";")}`;
  return parts.join(";");
}

function normalizeString(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function isSimilar(nombresArray, nombre) {
    console.log("Existe?:::", nombre)
    const normalizedNombre = normalizeString(nombre);

    for (const nombreArray of nombresArray) {
        const normalizedNombreArray = normalizeString(nombreArray);
        const similarity = stringSimilarity.compareTwoStrings(normalizedNombre, normalizedNombreArray);
        if (similarity > 0.7) { // Umbral de similitud, ajustable según necesidad
        console.log("SiExiste:::");
        console.log(nombreArray);
            return true;
        }
    }
    return false;
}
  
  function isNameSimilar(nombresArray, nombre,handlerInput, sessionAttributes) {
    console.log("isNameSimilar:::", nombre)
    const normalizedNombre = normalizeString(nombre);

    for (const nombreArray of nombresArray) {
        const normalizedNombreArray = normalizeString(nombreArray);
        const similarity = stringSimilarity.compareTwoStrings(normalizedNombre, normalizedNombreArray);
        if (similarity > 0.7) { // Umbral de similitud, ajustable según necesidad
        console.log("nombreArray:::");
        console.log(nombreArray);
          sessionAttributes.currentSeniorName = nombreArray;
          handlerInput.attributesManager.setSessionAttributes(sessionAttributes);
            return true;
        }
    }
    return false;
}

function buildSsml(senior, reminderText) {
    const builder = new Speech();
    const normalizedSenior = normalizeString(senior);
    const normalizedReminderText = normalizeString(reminderText);

    builder
        .say(`${normalizedSenior} tiene un recordatorio con el título`)
        .sayAs({ word: reminderText, interpret: 'spell-out' });

    return builder.ssml();
}

async function createReminder(
  sessionAttributes,
  senior,
  reminder,
  reminderClient,
  timeZoneId,
  currentReminderType
) {
  if (currentReminderType && Array.isArray(currentReminderType)) {
    let categoryMatches = false;
    let existe = false;
    let currentTitles = sessionAttributes.currentTitles;

    for (let i = 0; i < currentReminderType.length; i++) {
      const type = currentReminderType[i];
      console.log("//////");
      console.log("reminder.category:", reminder.category.toLowerCase());
      console.log("type:", type.toLowerCase());
      
      const result = reminder.category.toLowerCase().indexOf(type.toLowerCase()) !== -1;
      console.log("result:", result);
      
      if (result) {
          categoryMatches = true;
          break; // Salir del bucle si se encuentra una coincidencia
      }
  }
  
    if (!categoryMatches) {
      // console.log(`Skipping reminder "${reminder.title}" as it doesn't match currentReminderType`);
      return null; // or return early if it doesn't match
    } else {
      const reminderText = reminder.title;
      const ssml = buildSsml(senior, reminderText);
      existe = isSimilar(currentTitles, `${reminderText} -${senior}-`)
      console.log("existe?:", existe);

      //HOURS
      const hoursString = reminder.hours.replace(/\\"/g, '"');
      const timeArray = JSON.parse(hoursString);

      //DATES
      const now = new Date();
      const startDateTimeNow = utcToZonedTime(now, timeZoneId);
      const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
      const startDateTimeF = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", {
        timeZone: timeZoneId,
      });
      const endDateTime = utcToZonedTime(reminder.end_date, timeZoneId);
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
      const recurrence = reminder.recurrence;
      const rruleArray = JSON.parse(recurrence.replace(/\\"/g, '"'));

      const cleanedRruleArray = rruleArray.map((rule) =>
        rule.replace("RRULE:", "")
      ); //.replace(/INTERVAL=\d+;?/g, '')
      console.log("cleanedRruleArray:", cleanedRruleArray);

      //Switch categorias
      var reminderRequest = {};
      var finalRrules = [];

     if(existe){
      return `Ya existe un recordatorio para ${senior} con el titulo ${reminderText}`;

     }else{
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
        /* } else {
          // rRuleObject está vacío
          console.warn("rRuleObject está vacío.");
          // Manejar el caso en que rRuleObject está vacío
      }*/
      }

      console.log(reminderRequest);
      console.log(finalRrules);

      try {
        const reminderResponse = await reminderClient.createReminder(
          reminderRequest
        );
        console.log("reminderResponse:", reminderResponse);
        return `He configurado un recordatorio recurrente para ti con el título: ${reminderText}.`;
      } catch (error) {
        console.error("Error creating reminder:", error);
        if (error.response.code === "INVALID_INPUT_ERROR" || error.response.code === "TRIGGER_SCHEDULED_TIME_IN_PAST") {
          return `El recordatorio para  "${reminderText}" se omitió  debido a que su fecha figura como finalizado.`;
        } else {
          return `Lo siento, ocurrió un error inesperado al configurar el recordatorio para "${reminderText}". Por favor, inténtalo de nuevo más tarde.`;
        }
      }
     }
    }
  } else {
    return `Lo siento, no he podido configurar el recordatorio . Las categorias no coinsiden.`;
  }
}

async function processRequest(handlerInput, seniorName) {
  const { serviceClientFactory } = handlerInput;
  const accessToken =  handlerInput.requestEnvelope.context.System.user.accessToken;
  const attributesManager = handlerInput.attributesManager;
  const currentService = attributesManager.getSessionAttributes().currentService ;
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

    if(currentService === "recordatorios"){
      console.log("currentService:", currentService);
      const userReminders = await getUserReminders(accessToken, seniorId);

      if (userReminders.length > 0) {
        return await handleExistingReminders(
          userReminders,
          serviceClientFactory,
          attributesManager,
          seniorName
        );
      } else {
        return handleNoReminders();
      }
    }else if(currentService ==="medicamentos"){
      console.log("currentService:", currentService);
      const userMedicamentos = await getMedicamentos(accessToken, seniorId);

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
    }else{
      console.log("currentService:", currentService);
      return "Lo siento, no he podido configurar el recordatorio. Por favor, inténtalo de nuevo más tarde.";
    }
    
  } else {
    return handleNoSenior();
  }
}

async function handleExistingReminders(
  userReminders,
  serviceClientFactory,
  attributesManager,
  seniorName
) {
  const speechTexts = await parseReminders(
    userReminders,
    serviceClientFactory,
    attributesManager,
    seniorName
  );
  const speechText = speechTexts.join(", ");
  return speechText;
}

function handleNoReminders() {
  const speechText =
    "No tienes recordatorios configurados. ¿Quieres configurar un nuevo recordatorio?";
  return speechText;
}

function handleNoSenior() {
  const speechText =
    "El Adulto Mayor no se encuentra registrado. Por favor, regístralo desde la aplicación de Lucia.";
  return speechText;
}

module.exports = {
  getUserReminders,
  handleGetRemindersError,
  createReminder,
  processRequest,
  isAccountLinked,
  normalizeString,
  isNameSimilar
};
