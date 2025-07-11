const { format, isBefore, addDays, setHours, setMinutes, setSeconds } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const Speech = require('ssml-builder');
const { normalizeString } = require("./utils");
const log = require("./log");

function buildSsml(senior, reminderText) {
    const builder = new Speech();
    const normalizedSenior = normalizeString(senior);
    const normalizedReminderText = normalizeString(reminderText);

    builder
        .say(`${normalizedSenior} tiene un recordatorio con el título:`)
        .pause("1s")
        .say(normalizedReminderText);

    return builder.ssml();
}

/**
 * Parses a single RRULE string into an object.
 */
function parseRRuleToObject(rruleString) {
    if (typeof rruleString !== "string" || rruleString.trim() === "") {
        log.warn('parseRRuleToObject recibió un rruleString inválido.', { rruleString });
        return {};
    }

    let rrule = rruleString.includes("RRULE:") ? rruleString.replace("RRULE:", "") : rruleString;
    const parts = rrule.split(";");
    const rruleObject = {};

    parts.forEach((part) => {
        if (!part) return;
        const [key, value] = part.split("=");
        if (value !== undefined) {
            // If the value contains commas, split it into an array. Otherwise, handle as a single value.
            if (value.includes(',')) {
                rruleObject[key] = value.split(',');
            } else {
                // UNTIL values can be date strings that look like numbers (e.g., "20240801").
                // We must prevent them from being converted to the Number type.
                if (key === 'UNTIL') {
                    rruleObject[key] = value;
                } else {
                    rruleObject[key] = !isNaN(value) && value.trim() !== '' ? Number(value) : value;
                }
            }
        }
    });

    return rruleObject;
}

/**
 * Converts a rule object back into an RRULE string.
 */
function objectToRRule(rruleObject) {
    const parts = [];
    for (const key in rruleObject) {
        if (rruleObject.hasOwnProperty(key)) {
            const value = rruleObject[key];
            if (Array.isArray(value)) {
                parts.push(`${key}=${value.join(",")}`);
            } else {
                parts.push(`${key}=${value}`);
            }
        }
    }
    return parts.join(";");
}

/**
 * Builds reminder requests for standard reminders (non-medication).
 * Generates one request per hour provided in the reminder data.
 */
function buildStandardReminderRequests(reminder, senior, timeZoneId) {
    log.info('Iniciando buildStandardReminderRequests', { senior, reminderId: reminder.id });
    const baseRecurrenceRules = reminder.recurrence ? JSON.parse(reminder.recurrence.replace(/\\"/g, '"')) : [];
    const isRecurring = baseRecurrenceRules.length > 0 && baseRecurrenceRules[0].trim() !== "";
    const hours = reminder.hours ? JSON.parse(reminder.hours.replace(/\\"/g, '"')) : [];

    const baseRequestConfig = {
        requestTime: new Date().toISOString(),
        alertInfo: {
            spokenInfo: {
                content: [{
                    locale: "es-ES",
                    text: `${reminder.description} -${senior}-`,
                    ssml: buildSsml(senior, reminder.description)
                }]
            },
        },
        pushNotification: { status: "ENABLED" },
    };

    if (isRecurring) {
        const allReminderRequests = [];
        const rruleObject = parseRRuleToObject(baseRecurrenceRules[0]); // Assume one base rule for simplicity

        const untilDateValue = rruleObject.UNTIL;
        let endDateTime; // This will be the string for the Alexa API
        let endDateForComparison; // This will be a Date object for checks

        if (untilDateValue) {
            const untilDateString = String(untilDateValue);
            // Handle YYYYMMDD and make it inclusive by setting time to end of day.
            // This ensures reminders on the last day are included.
            const isoFriendlyDate = untilDateString.includes('T') ?
                untilDateString.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6') :
                untilDateString.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3T23:59:59');

            const parsedUntilDate = new Date(isoFriendlyDate);
            if (!isNaN(parsedUntilDate.getTime())) {
                endDateForComparison = parsedUntilDate;
                log.info(`UNTIL date from RRULE ('${untilDateValue}') is being used, interpreted as: ${isoFriendlyDate}`);
            } else {
                log.warn(`Invalid UNTIL date format: '${untilDateValue}'. Falling back to reminder.end_date.`);
                if (reminder.end_date) {
                    endDateForComparison = new Date(reminder.end_date);
                }
            }
        } else if (reminder.end_date) {
            endDateForComparison = new Date(reminder.end_date);
        }

        // If an end date is specified (from UNTIL or end_date), check if it's in the past.
        if (endDateForComparison) {
            if (isBefore(endDateForComparison, new Date())) {
                log.warn(`La fecha de fin del recordatorio recurrente (${endDateForComparison.toISOString()}) ya ha pasado. No se crearán peticiones.`, { reminderId: reminder.id });
                return []; // Stop processing and return no requests
            }

            // If the date is valid and in the future, format it for the API request.
            // This converts the UTC date to a local date string for the given timezone.
            endDateTime = format(utcToZonedTime(endDateForComparison, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss");
            log.info(`endDateTime for recurrence set to: ${endDateTime}`);
        }

        // Clean properties from the object so they aren't in the final RRULE string
        delete rruleObject.UNTIL;
        delete rruleObject.COUNT;
        delete rruleObject.BYSETPOS;

        if (rruleObject.FREQ === 'WEEKLY') {
            log.info('Manejando lógica WEEKLY: una petición por hora.');
            for (const time of hours) {
                const [hour, minute, second] = time.split(':');
                const rulesForThisHour = [];
                const days = Array.isArray(rruleObject.BYDAY) ? rruleObject.BYDAY : [rruleObject.BYDAY];

                for (const day of days) {
                    const newRule = { 
                        ...rruleObject, 
                        BYDAY: day, 
                        BYHOUR: hour.padStart(2, '0'), 
                        BYMINUTE: minute.padStart(2, '0'), 
                        BYSECOND: second.padStart(2, '0') 
                    };
                    rulesForThisHour.push(objectToRRule(newRule));
                }

                if (rulesForThisHour.length > 0) {
                    allReminderRequests.push({
                        ...baseRequestConfig,
                        trigger: {
                            type: "SCHEDULED_ABSOLUTE",
                            timeZoneId: timeZoneId,
                            recurrence: {
                                startDateTime: format(utcToZonedTime(reminder.start_date, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss"),
                                endDateTime: endDateTime,
                                recurrenceRules: rulesForThisHour
                            }
                        }
                    });
                }
            }
        } else { // Handles DAILY and other frequencies
            log.info('Manejando lógica DAILY/otra: una única petición con todas las reglas de hora.');
            const finalRules = [];
            for (const time of hours) {
                const [hour, minute, second] = time.split(':');
                const newRule = { 
                    ...rruleObject, 
                    BYHOUR: hour.padStart(2, '0'), 
                    BYMINUTE: minute.padStart(2, '0'), 
                    BYSECOND: second.padStart(2, '0') 
                };
                finalRules.push(objectToRRule(newRule));
            }

            if (finalRules.length > 0) {
                allReminderRequests.push({
                    ...baseRequestConfig,
                    trigger: {
                        type: "SCHEDULED_ABSOLUTE",
                        timeZoneId: timeZoneId,
                        recurrence: {
                            startDateTime: format(utcToZonedTime(reminder.start_date, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss"),
                            endDateTime: endDateTime,
                            recurrenceRules: finalRules
                        }
                    }
                });
            }
        }
        
        log.info(`Finalizado buildStandardReminderRequests. ${allReminderRequests.length} peticiones recurrentes creadas.`, { senior, reminderId: reminder.id });
        return allReminderRequests;

    } else {
        log.info('Generando recordatorios absolutos no recurrentes.', { numHours: hours.length });
        const reminderRequests = [];
        const now = utcToZonedTime(new Date(), timeZoneId);
        for (const time of hours) {
            const [hour, minute, second] = time.split(':');
            // Use the reminder's start_date as the base, not the current date
            const scheduledDate = utcToZonedTime(new Date(reminder.start_date), timeZoneId);
            const scheduledDateTime = setSeconds(setMinutes(setHours(scheduledDate, hour), minute), second);

            if (isBefore(scheduledDateTime, now)) {
                log.info(`Recordatorio absoluto ignorado por estar en el pasado.`, { reminderId: reminder.id, scheduledTime: scheduledDateTime });
                continue;
            }

            const reminderRequest = {
                ...baseRequestConfig,
                trigger: {
                    type: "SCHEDULED_ABSOLUTE",
                    scheduledTime: format(scheduledDateTime, "yyyy-MM-dd'T'HH:mm:ss"),
                    timeZoneId: timeZoneId
                }
            };
            reminderRequests.push(reminderRequest);
        }
        log.info(`Finalizado buildStandardReminderRequests. ${reminderRequests.length} peticiones absolutas creadas.`, { senior, reminderId: reminder.id });
        return reminderRequests;
    }
}

/**
 * Builds reminder requests for medication reminders.
 * Can create multiple reminders if multiple RRULEs are provided.
 */
function buildMedicationReminderRequests(medication, senior, timeZoneId) {
    log.info('Iniciando buildMedicationReminderRequests', { senior, medicationName: medication.medication });

    // First, check if the medication's end date is in the past to avoid creating expired reminders.
    if (medication.date_end) {
        const endDateForComparison = new Date(medication.date_end);
        // Set to the end of the day (UTC) to make the check inclusive for the last day.
        endDateForComparison.setUTCHours(23, 59, 59, 999);

        if (isBefore(endDateForComparison, new Date())) {
            log.warn(`La fecha de fin del medicamento (${medication.date_end}) ya ha pasado. No se crearán peticiones.`, { medicationName: medication.medication });
            return []; // Stop processing, return no requests.
        }
    }

    const reminderRequests = [];

    // Split by "RRULE:" keyword. Handles one or more rules in the string.
    const rrules = medication.recurrency
        .split('RRULE:')
        .filter(r => r.trim() !== '') // Remove empty strings that result from splitting
        .map(r => 'RRULE:' + r.trim()); // Add back the "RRULE:" prefix and trim whitespace

    if (rrules.length === 0) {
        return [];
    }
    
    const parsedRRuleObjects = rrules.map(r => parseRRuleToObject(r));

    // Determine the strategy based on the frequency of the first rule.
    // Assumes all rules for a single medication share the same frequency (e.g., all DAILY or all WEEKLY).
    const strategy = parsedRRuleObjects[0].FREQ === 'DAILY' ? 'group' : 'separate';
    log.info(`Estrategia de creación de recordatorios de medicamento seleccionada: ${strategy}`, { medicationName: medication.medication });
    
    // Create a template for the request to avoid repetition.
    const baseRequestTemplate = {
        requestTime: new Date().toISOString(),
        trigger: {
            type: "SCHEDULED_ABSOLUTE",
            timeZoneId: timeZoneId,
            recurrence: {
                startDateTime: format(utcToZonedTime(medication.date_start, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss"),
                endDateTime: medication.date_end ? format(utcToZonedTime(medication.date_end, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss") : undefined,
                // recurrenceRules will be populated based on the strategy.
            }
        },
        alertInfo: {
            spokenInfo: {
                content: [{
                    locale: "es-ES",
                    text: `${medication.medication} -${senior}-`,
                    ssml: buildSsml(senior, medication.medication)
                }]
            },
        },
        pushNotification: { status: "ENABLED" },
    };

    if (strategy === 'group') {
        // --- GROUP (DAILY) LOGIC: All RRULEs go into a single request. ---
        const allFinalRules = [];
        for (const rruleObject of parsedRRuleObjects) {
            // Standardize time values
            if (rruleObject.BYHOUR !== undefined) rruleObject.BYHOUR = String(rruleObject.BYHOUR).padStart(2, '0');
            if (rruleObject.BYMINUTE !== undefined) rruleObject.BYMINUTE = String(rruleObject.BYMINUTE).padStart(2, '0');
            if (rruleObject.BYSECOND !== undefined) rruleObject.BYSECOND = String(rruleObject.BYSECOND).padStart(2, '0');
            allFinalRules.push(objectToRRule(rruleObject));
        }

        if (allFinalRules.length > 0) {
            const finalRequest = JSON.parse(JSON.stringify(baseRequestTemplate)); // Deep copy
            finalRequest.trigger.recurrence.recurrenceRules = allFinalRules;
            reminderRequests.push(finalRequest);
        }

    } else {
        // --- SEPARATE (WEEKLY/OTHER) LOGIC: Each RRULE gets its own request. ---
        for (const rruleObject of parsedRRuleObjects) {
            const rulesForThisRequest = [];
            
            // Standardize time values
            if (rruleObject.BYHOUR !== undefined) rruleObject.BYHOUR = String(rruleObject.BYHOUR).padStart(2, '0');
            if (rruleObject.BYMINUTE !== undefined) rruleObject.BYMINUTE = String(rruleObject.BYMINUTE).padStart(2, '0');
            if (rruleObject.BYSECOND !== undefined) rruleObject.BYSECOND = String(rruleObject.BYSECOND).padStart(2, '0');

            if (rruleObject.FREQ === 'WEEKLY' && Array.isArray(rruleObject.BYDAY) && rruleObject.BYDAY.length > 1) {
                // Expand days into separate rules for this request
                const days = rruleObject.BYDAY;
                const baseRule = { ...rruleObject };
                delete baseRule.BYDAY;
                for (const day of days) {
                    rulesForThisRequest.push(objectToRRule({ ...baseRule, BYDAY: day }));
                }
            } else {
                rulesForThisRequest.push(objectToRRule(rruleObject));
            }

            if (rulesForThisRequest.length > 0) {
                const finalRequest = JSON.parse(JSON.stringify(baseRequestTemplate)); // Deep copy
                finalRequest.trigger.recurrence.recurrenceRules = rulesForThisRequest;
                reminderRequests.push(finalRequest);
            }
        }
    }
    
    log.info(`Finalizado buildMedicationReminderRequests. ${reminderRequests.length} peticiones creadas.`, { senior, medicationName: medication.medication });
    return reminderRequests;
}

/**
 * Main orchestrator function.
 * Builds reminder requests based on the provided type.
 */
function buildReminderRequests(item, type, senior, timeZoneId) {
    log.info('Iniciando buildReminderRequests (orquestador)', { type, senior, itemId: item.id || item.medication });
    
    // Handle inconsistent 'type' parameter (string or array) for robustness
    const isMedication = (Array.isArray(type) && type[0] === 'medicamentos') || type === 'medicamentos';

    if (isMedication) {
        return buildMedicationReminderRequests(item, senior, timeZoneId);
    }
    return buildStandardReminderRequests(item, senior, timeZoneId);
}

module.exports = {
    buildReminderRequests
}; 