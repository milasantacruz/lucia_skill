const languageStrings = {
  'es': {
    translation: {
      // --- Mensajes Generales ---
      SKILL_NAME: 'Lucia te cuida',
      WELCOME_MSG: '¡Bienvenido a "Lucia Te Cuida"! Puedo sincronizar los recordatorios de Lucia con Alexa para que recibas notificaciones de medicación y citas médicas de tus adultos mayores. También puedo realizar evaluaciones de salud. ¿Cómo puedo asistirte hoy?',
      WELCOME_BACK_MSG: '¡Hola nuevamente %s! ¿Deseas sincronizar los recordatorios de citas medicas y medicamentos de tus adultos mayores o realizar un triaje médico?',
      GOODBYE_MSG: '¡Hasta luego! No olvides cuidar de tu salud.',
      HELP_MSG: 'Puedo ayudarte con tres cosas principales: sincronizar recordatorios de medicamentos para tus adultos mayores, revisar sus citas médicas, o realizar una evaluación médica inicial. ¿Qué te gustaría hacer?',
      HELP_REPROMPT: 'Puedes decir "configurar medicamentos para María", "revisar recordatorios de Juan" o "hacer un triage médico". ¿Cuál prefieres?',
      FALLBACK_MSG: 'No entendí eso. Te puedo ayudar con recordatorios de medicamentos, citas médicas o evaluaciones de salud. Di "ayuda" para ver todas las opciones, o intenta decir "configurar medicamentos" o "hacer triage médico".',
      ERROR_MSG: 'Lo siento, ha ocurrido un error. Por favor, inténtalo de nuevo.',
      REFLECTOR_MSG: 'Acabas de activar %s.',
      GENERIC_REPROMPT_MSG: '¿Hay algo más en lo que pueda ayudarte?',

      // --- Gestión de Cuentas y Permisos ---
      ACCOUNT_LINK_REQUIRED_MSG: 'Para usar esta habilidad, primero debes vincular tu cuenta de Amazon con la aplicación de Lucia. Te he enviado una notificación a tu dispositivo con un enlace para vincular tu cuenta.',
      ACCOUNT_LINK_REQUIRED_GENERIC_MSG: 'Por favor vincula tu cuenta desde la app de Alexa para usar esta funcionalidad.',
      REMINDER_PERMISSIONS_REQUIRED_MSG: 'Por favor, habilite los permisos de Recordatorio en la aplicación Amazon Alexa.',
      GET_USER_DATA_ERROR_MSG: 'Lo siento, hubo un problema al obtener tus datos de usuario. Por favor, inténtalo de nuevo más tarde.',
      GET_PROFILE_ERROR_MSG: 'Se produjo un error al obtener la información de su perfil.',
      USER_PROFILE_INFO_MSG: 'Tu nombre de perfil es %s y tu email %s.',

      // --- Flujo Principal de Recordatorios y Medicamentos ---
      CONFIRM_REMINDERS_SUCCESS_MSG: '¡Genial! He configurado los recordatorios. %s',
      CONFIRM_MEDS_SUCCESS_MSG: '¡Perfecto! He configurado los medicamentos. %s',
      CONFIRM_NOTHING_TO_CONFIGURE_MSG: 'Lo siento, no he encontrado qué configurar. Por favor, inténtalo de nuevo.',
      CONFIRM_ERROR_MSG: 'Lo siento, hubo un problema al configurar los elementos. Por favor, inténtalo de nuevo más tarde.',
      NEGATE_REMINDERS_MSG: '%s tiene recordatorios de %s, dime, cual de estas categorias deseas configurar',
      CONFIRM_SENIOR_NAMES_MSG: 'Deseas configurar los recordatorios para %s Ó %s.',
      SENIOR_NOT_FOUND_MSG: 'Tu lista de Adultos Mayores no contiene a %s. Por favor, regístralo desde la aplicación de Lucia.',
      GET_REMINDERS_ERROR_MSG: 'Lo sentimos, hubo un error al recuperar tus recordatorios. Por favor inténtalo de nuevo más tarde..'
    }
  }
}

module.exports = languageStrings;
