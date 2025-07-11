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
        const reminderData = JSON.parse(reminderJsonString);

        // Determine reminder type and ID based on available properties
        let itemType;
        let itemId;
        let reminderText;

        if (reminderData.medication) {
            itemType = 'medicamentos';
            itemId = reminderData.medication;
            reminderText = reminderData.medication;
        } else if (reminderData.description) {
            itemType = 'standard';
            itemId = reminderData.id || 'N/A';
            reminderText = reminderData.description;
        } else {
            console.error('El archivo JSON no contiene ni "medication" ni "description". No se puede determinar el tipo de recordatorio.');
            process.exit(1);
        }

        console.log(`\nProcesando recordatorio con ID: ${itemId}...`);

        // Use a mock senior name for testing purposes
        const seniorName = "Usuario de Prueba";
        const timeZoneId = "Europe/Madrid";

        // Call the builder function
        const requests = buildReminderRequests(reminderData, itemType, seniorName, timeZoneId);

        if (requests && requests.length > 0) {
            console.log(`\nSe generaron ${requests.length} peticiones de recordatorio:`);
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