const medicamentos = [
    {
        titulo: "Paracetamol",
        fecha: "2023-08-05",
        horas: ["08:00", "14:00", "20:00"]
    },
    {
        titulo: "Ibuprofeno",
        fecha: "2023-08-02",
        horas: ["09:00", "15:00", "21:00"]
    },
    {
        titulo: "Amoxicilina",
        fecha: "2023-08-06",
        horas: ["07:00", "13:00", "19:00"]
    },
    {
        titulo: "Loratadina",
        fecha: "2023-08-07",
        horas: ["10:00", "16:00", "22:00"]
    },
    {
        titulo: "Metformina",
        fecha: "2023-08-05",
        horas: ["06:00", "12:00", "18:00"]
    },
    {
        titulo: "Omeprazol",
        fecha: "2023-08-06",
        horas: ["08:30", "14:30", "20:30"]
    },
    {
        titulo: "Aspirina",
        fecha: "2023-08-07",
        horas: ["07:30", "13:30", "19:30"]
    },
    {
        titulo: "Simvastatina",
        fecha: "2023-08-08",
        horas: ["09:30", "15:30", "21:30"]
    },
    {
        titulo: "Levotiroxina",
        fecha: "2023-08-09",
        horas: ["06:30", "12:30", "18:30"]
    },
    {
        titulo: "Amlodipino",
        fecha: "2023-08-10",
        horas: ["08:15", "14:15", "20:15"]
    },
    {
        titulo: "Losartán",
        fecha: "2023-08-11",
        horas: ["07:15", "13:15", "19:15"]
    },
    {
        titulo: "Atorvastatina",
        fecha: "2023-08-12",
        horas: ["09:15", "15:15", "21:15"]
    }
];

const RecordarMedicamentosIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest'
            && handlerInput.requestEnvelope.request.intent.name === 'RecordarMedicamentosIntent';
    },
    handle(handlerInput) {
        const tiempoSlot = handlerInput.requestEnvelope.request.intent.slots.tiempo.value;
        let speechText = 'No tengo información sobre medicamentos para el período solicitado.';

        // Obtener la fecha actual
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Filtrar medicamentos por fecha según el slot "Tiempo"
        let medicamentosFiltrados = [];
        if (tiempoSlot === 'hoy') {
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == HOY:medDate", medDate.getTime());
                console.log("SLOTYPE == HOY:today", today.getTime());
                return medDate.getTime() === today.getTime();
            });
        } else if (tiempoSlot === 'mañana') {
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == ma;ana", medDate);
                return medDate.getTime() === tomorrow.getTime();
            });
        } else if (tiempoSlot === 'semana') {
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() + 7);
            medicamentosFiltrados = medicamentos.filter(med => {
                const medDate = new Date(med.fecha);
                medDate.setHours(0, 0, 0, 0);
                console.log("SLOTYPE == semana", medDate);
                return medDate >= today && medDate <= endOfWeek;
            });
        }

        if (medicamentosFiltrados.length > 0) {
            speechText = 'Aquí tienes tus medicamentos para ' + tiempoSlot + ': ';
            medicamentosFiltrados.forEach(med => {
                speechText += `${med.titulo} a las ${med.horas.join(', ')}. `;
            });
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};


module.exports = RecordarMedicamentosIntentHandler;