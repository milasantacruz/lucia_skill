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
            rruleObject[key] = !isNaN(value) ? Number(value) : value;
        }
    });

    return rruleObject;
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
        log.info('Generando recordatorio recurrente con múltiples horas.', { numRules: baseRecurrenceRules.length, numHours: hours.length });
        const finalRecurrenceRules = [];
        for (const baseRule of baseRecurrenceRules) {
            // The API expects RRULEs without the "RRULE:" prefix in the array.
            const cleanRule = baseRule.startsWith("RRULE:") ? baseRule.substring(6) : baseRule;
            for (const time of hours) {
                const [hour, minute, second] = time.split(':');
                const timeRulePart = `BYHOUR=${hour};BYMINUTE=${minute};BYSECOND=${second}`;
                const finalRule = `${cleanRule};${timeRulePart}`;
                finalRecurrenceRules.push(finalRule);
            }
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