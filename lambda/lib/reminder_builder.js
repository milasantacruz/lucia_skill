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
                rruleObject[key] = !isNaN(value) ? Number(value) : value;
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
 * Expands base recurrence rules into a final, granular set of RRULEs
 * based on the specified hours and day/week logic.
 */
function expandRecurrenceRules(baseRules, hours) {
    const finalRules = [];
    if (!baseRules || baseRules.length === 0) return finalRules;

    for (const baseRuleString of baseRules) {
        const rruleObject = parseRRuleToObject(baseRuleString);

        // Clean up properties as per legacy business logic
        delete rruleObject.UNTIL;
        delete rruleObject.COUNT;
        delete rruleObject.BYSETPOS;

        switch (rruleObject.FREQ) {
            case 'WEEKLY':
                log.debug('Expanding WEEKLY rule', { originalRule: rruleObject });
                const days = Array.isArray(rruleObject.BYDAY) ? rruleObject.BYDAY : [rruleObject.BYDAY];
                for (const day of days) {
                    for (const time of hours) {
                        const [hour, minute, second] = time.split(':');
                        const newRule = { ...rruleObject, BYDAY: day, BYHOUR: hour, BYMINUTE: minute, BYSECOND: second };
                        finalRules.push(objectToRRule(newRule));
                    }
                }
                break;
            
            case 'DAILY':
            default: // Handles DAILY and other frequencies similarly
                log.debug('Expanding DAILY/other rule', { originalRule: rruleObject });
                for (const time of hours) {
                    const [hour, minute, second] = time.split(':');
                    const newRule = { ...rruleObject, BYHOUR: hour, BYMINUTE: minute, BYSECOND: second };
                    finalRules.push(objectToRRule(newRule));
                }
                break;
        }
    }
    log.info(`Reglas de recurrencia expandidas.`, { count: finalRules.length, finalRules });
    return finalRules;
}


/**
 * Builds reminder requests for standard reminders (non-medication).
 * Can create multiple reminders if multiple hours are provided.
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
        log.info('Generando recordatorio recurrente.', { numRules: baseRecurrenceRules.length, numHours: hours.length });
        
        const finalRecurrenceRules = expandRecurrenceRules(baseRecurrenceRules, hours);

        if (finalRecurrenceRules.length === 0) {
            log.warn('No se generaron reglas de recurrencia finales. No se creará el recordatorio.', { reminderId: reminder.id });
            return [];
        }

        const reminderRequest = {
            ...baseRequestConfig,
            trigger: {
                type: "SCHEDULED_ABSOLUTE",
                timeZoneId: timeZoneId,
                recurrence: {
                    startDateTime: format(utcToZonedTime(reminder.start_date, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss"),
                    endDateTime: reminder.end_date ? format(utcToZonedTime(reminder.end_date, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss") : undefined,
                    recurrenceRules: finalRecurrenceRules
                }
            }
        };
        log.info(`Finalizado buildStandardReminderRequests. 1 petición recurrente creada con ${finalRecurrenceRules.length} reglas.`, { senior, reminderId: reminder.id });
        return [reminderRequest];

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
    const reminderRequests = [];
    const rrules = medication.recurrency.split(';').filter(rule => rule.trim().startsWith('RRULE:'));

    for (const rruleString of rrules) {
        log.debug('Procesando RRULE para medicamento', { rruleString });
        const rruleObject = parseRRuleToObject(rruleString);

        // A medication reminder is always recurring
        const baseRequest = {
            requestTime: new Date().toISOString(),
            trigger: {
                type: "SCHEDULED_ABSOLUTE",
                timeZoneId: timeZoneId,
                recurrence: {
                    startDateTime: format(utcToZonedTime(medication.date_start, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss"),
                    endDateTime: medication.date_end ? format(utcToZonedTime(medication.date_end, timeZoneId), "yyyy-MM-dd'T'HH:mm:ss") : undefined,
                    recurrenceRules: [rruleString.trim()] // API expects an array of RRULE strings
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
        reminderRequests.push(baseRequest);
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
    if (type === 'medicamentos') {
        return buildMedicationReminderRequests(item, senior, timeZoneId);
    }
    return buildStandardReminderRequests(item, senior, timeZoneId);
}

module.exports = {
    buildReminderRequests
}; 