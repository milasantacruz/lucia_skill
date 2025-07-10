const { format, isBefore, addDays, setHours, setMinutes, setSeconds } = require("date-fns");
const { utcToZonedTime } = require("date-fns-tz");
const Speech = require('ssml-builder');
const { normalizeString } = require("./utils");

function buildSsml(senior, reminderText) {
    const builder = new Speech();
    console.log("senior:::", senior);
    console.log("reminderText:::", reminderText);
    const normalizedSenior = normalizeString(senior);
    const normalizedReminderText = normalizeString(reminderText);

    builder
        .say(`${normalizedSenior} tiene un recordatorio con el título:`)
        .pause("1s")
        .say(normalizedReminderText);

    return builder.ssml();
}

function parseRRuleToObject(rruleString) {
    if (typeof rruleString !== "string" || rruleString.trim() === "") {
        console.error("rruleString es undefined, no es una cadena, o es una cadena vacía.");
        return {};
    }

    let rrule = rruleString.includes("RRULE:") ? rruleString.replace("RRULE:", "") : rruleString;
    const parts = rrule.split(";");
    const rruleObject = {};
    console.log("parts:::", parts);
    parts.forEach((part) => {
        const [key, value] = part.split("=");
        if (value !== undefined) {
            if (value.includes(",")) {
                rruleObject[key] = value.split(",");
            } else if (!isNaN(value)) {
                rruleObject[key] = Number(value);
            } else {
                if (key === 'BYDAY') {
                    rruleObject[key] = [value];
                } else {
                    rruleObject[key] = value;
                }
            }
        } else {
            console.warn(`El valor para la clave "${key}" es undefined.`);
        }
    });

    return rruleObject;
}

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


function buildReminderRequest(reminder, senior, timeZoneId, currentReminderType) {
    var reminderText ="";
    if(currentReminderType && currentReminderType[0] === "medicamentos"){
        console.log("xreminder::medicamentos");
        reminderText = reminder.title;
    }else{
        console.log("xreminder::no recordatorios");
        reminderText = reminder.description;
    }
    console.log("xcurrentReminderType:::", currentReminderType);
    console.log("xreminderText:::", reminder.title);
    const ssml = buildSsml(senior, reminderText);

    const hoursString = reminder.hours.replace(/\\"/g, '"');
    const timeArray = JSON.parse(hoursString);

    const recurrence = reminder.recurrence;
    const rruleArray = JSON.parse(recurrence.replace(/\\"/g, '"'));
    const cleanedRruleArray = rruleArray.map((rule) => rule.replace("RRULE:", ""));
    const isRecurring = cleanedRruleArray.length > 0 && cleanedRruleArray[0].trim() !== "";

    if (!isRecurring) {
        const now = utcToZonedTime(new Date(), timeZoneId);
        let scheduledDateTime;

        if (timeArray.length > 0) {
            const [hour, minute, second] = timeArray[0].split(':');
            scheduledDateTime = setSeconds(setMinutes(setHours(now, hour), minute), second);
        } else {
            scheduledDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
        }
        
        // If the scheduled time is in the past, do not create the reminder.
        if (isBefore(scheduledDateTime, now)) {
            console.log(`Recordatorio absoluto para '${reminderText}' ignorado por estar en el pasado.`);
            return null; 
        }
        
        const scheduledTimeF = format(scheduledDateTime, "yyyy-MM-dd'T'HH:mm:ss");

        return {
            requestTime: new Date().toISOString(),
            trigger: {
                type: "SCHEDULED_ABSOLUTE",
                scheduledTime: scheduledTimeF, // Use the adjusted, future-proof time
                timeZoneId: timeZoneId,
            },
            alertInfo: {
                spokenInfo: { content: [{ locale: "es-ES", text: `${reminderText} -${senior}-`, ssml: ssml }] },
            },
            pushNotification: { status: "ENABLED" },
        };
    }

    // --- LOGIC FOR RECURRING REMINDERS (unchanged from original) ---
    const startDateTime = utcToZonedTime(reminder.start_date, timeZoneId);
    const startDateTimeF = format(startDateTime, "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
    
    const rRuleObject = parseRRuleToObject(cleanedRruleArray[0]);
    let finalRrules = [];
    let baseRequest = {
        requestTime: new Date().toISOString(),
        trigger: {
            type: "SCHEDULED_ABSOLUTE",
            timeZoneId: timeZoneId,
            recurrence: {
                recurrenceRules: finalRrules,
            },
        },
        alertInfo: {
            spokenInfo: { content: [{ locale: "es-ES", text: `${reminderText} -${senior}-`, ssml: ssml }] },
        },
        pushNotification: { status: "ENABLED" },
    };

    switch (rRuleObject.FREQ) {
        case "DAILY":
            for (const timeElement of timeArray) {
                const currentRule = { ...rRuleObject };
                const [hour, minute, second] = timeElement.split(":");
                currentRule.BYHOUR = hour;
                currentRule.BYMINUTE = minute;
                currentRule.BYSECOND = second;
                currentRule.INTERVAL = 1;
                delete currentRule.UNTIL;
                delete currentRule.COUNT;
                delete currentRule.BYSETPOS;
                finalRrules.push(objectToRRule(currentRule));
            }
            break;
        case "WEEKLY":
            for (const dayElement of rRuleObject.BYDAY) {
                const currentRule = { ...rRuleObject };
                currentRule.BYDAY = dayElement;
                if (timeArray.length > 0) {
                    const [hour, minute] = timeArray[0].split(":");
                    currentRule.BYHOUR = hour;
                    currentRule.BYMINUTE = minute;
                    currentRule.INTERVAL = 1;
                }
                delete currentRule.UNTIL;
                delete currentRule.COUNT;
                delete currentRule.BYSETPOS;
                finalRrules.push(objectToRRule(currentRule));
            }
            break;
        case "MONTHLY":
        case "YEARLY":
            const currentRule = { ...rRuleObject };
            if (timeArray.length > 0) {
                const [hour, minute] = timeArray[0].split(":");
                currentRule.BYHOUR = hour;
                currentRule.BYMINUTE = minute;
            }
            currentRule.INTERVAL = 1;
            delete currentRule.UNTIL;
            delete currentRule.COUNT;
            delete currentRule.BYSETPOS;
            finalRrules.push(objectToRRule(currentRule));
            break;
        default:
            baseRequest.trigger.recurrence.startDateTime = format(new Date(), "yyyy-MM-dd'T'HH:mm:ss", { timeZone: timeZoneId });
            baseRequest.trigger.recurrence.recurrenceRules = cleanedRruleArray;
            break;
    }
    
    return baseRequest;
}


module.exports = {
    buildReminderRequest
}; 