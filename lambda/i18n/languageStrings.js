const languageStrings = {
  'es': {
    translation: {
      // --- Mensajes Generales ---
      SKILL_NAME: 'Lucia te cuida',
      WELCOME_MSG: '¡Bienvenido a "Lucia Te Cuida"! Puedes configurar recordatorios y medicamentos para tus adultos mayores o realizar un triaje médico. ¿Cómo puedo asistirte hoy?',
      WELCOME_BACK_MSG: '¡Hola nuevamente %s! ¿Deseas configurar los recordatorios y medicamentos de tus adultos mayores o realizar un triaje médico?',
      GOODBYE_MSG: '¡Hasta luego! No olvides cuidar de tu salud.',
      HELP_MSG: 'Con la habilidad \'Lucia Te Cuida\', puedes programar recordatorios para medicamentos, citas médicas y cumpleaños. También puedes realizar un triaje médico. ¿Hay algo específico en lo que pueda ayudarte?',
      HELP_REPROMPT: 'Puedes decir "recuérdame mi medicación" o "configura un recordatorio".',
      FALLBACK_MSG: 'Lo siento, no sé sobre eso. Por favor, inténtalo de nuevo. Para comenzar, puedes decir "configurar un recordatorio" o "recuérdale a Maria sus medicamentos".',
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
