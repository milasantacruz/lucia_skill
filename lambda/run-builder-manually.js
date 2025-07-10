const fs = require('fs');
const path = require('path');
const { buildReminderRequests } = require('./lib/reminder_builder');

// --- CONFIGURACIÓN ---
// Puedes cambiar estos valores por defecto si lo necesitas
const DEFAULT_SENIOR_NAME = "Usuario de Prueba";
const DEFAULT_TIMEZONE = "Europe/Madrid";
const DEFAULT_TYPE = 'standard'; // o 'medicamentos'
// --------------------

function run() {
    const input = process.argv[2];

    if (!input) {
        console.error("\\nERROR: No has proporcionado ninguna entrada.");
        console.error("Uso:");
        console.error("  1. Por archivo: node run-builder-manually.js <ruta_al_archivo.json>");
        console.error("  2. Por string:  node run-builder-manually.js '<el_json_del_recordatorio_aqui>'");
        console.error("\\nSe recomienda usar un archivo para evitar problemas con comillas y caracteres de escape.\\n");
        process.exit(1);
    }

    let reminderJsonString;

    // Detect if input is a file path or a JSON string
    if (input.endsWith('.json') && fs.existsSync(input)) {
        try {
            const filePath = path.resolve(input);
            console.log(`\\nLeyendo recordatorio desde el archivo: ${filePath}`);
            reminderJsonString = fs.readFileSync(filePath, 'utf8');
        } catch (error) {
            console.error(`\\nERROR: No se pudo leer el archivo en la ruta: ${input}`);
            console.error(error.message);
            process.exit(1);
        }
    } else if (input.startsWith('{')) {
        console.warn("\\nADVERTENCIA: Estás pasando el JSON como un string. Esto puede dar errores por las comillas.");
        console.warn("Se recomienda usar un archivo .json para más fiabilidad.");
        reminderJsonString = input;
    } else {
        console.error(`\\nERROR: La entrada no es un archivo .json válido ('${input}') ni un string JSON que comience con '{'.`);
        process.exit(1);
    }
    
    try {
        const reminder = JSON.parse(reminderJsonString);

        console.log(`\\nProcesando recordatorio con ID: ${reminder.id || 'N/A'}...`);

        const requests = buildReminderRequests(reminder, DEFAULT_TYPE, DEFAULT_SENIOR_NAME, DEFAULT_TIMEZONE);

        console.log("\\n--- Solicitud(es) generada(s) para la API de Alexa ---");
        if (requests.length > 0) {
            console.log(JSON.stringify(requests, null, 2));
        } else {
            console.log("[] (No se generó ninguna solicitud. Probablemente el recordatorio está en el pasado).");
        }
        console.log("----------------------------------------------------\\n");

    } catch (error) {
        if (error instanceof SyntaxError) {
            console.error("\\nERROR: El contenido del input no es un JSON válido.");
            console.error("Detalle:", error.message);
            console.error("Por favor, revisa la estructura de tu JSON.\\n");
        } else {
            console.error("\\nHa ocurrido un error inesperado:", error);
        }
        process.exit(1);
    }
}

run(); 