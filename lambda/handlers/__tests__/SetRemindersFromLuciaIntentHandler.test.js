// Mock de los módulos externos para aislar el handler
jest.mock('../../reminders_helpers');
jest.mock('../../medications_helpers');
jest.mock('../../lib/utils');

const SetRemindersFromLuciaIntentHandler = require('../SetRemindersFromLuciaIntentHandler');
const { processReminders, handleGetRemindersError } = require('../../reminders_helpers');
const { processMedications } = require('../../medications_helpers');
const { isAccountLinked, isNameSimilar } = require('../../lib/utils');
const i18n = require('i18next');
const languageStrings = require('../../i18n/languageStrings');

// Inicializar i18next para que las pruebas puedan usar las traducciones
i18n.init({
  lng: 'es',
  resources: languageStrings,
});

const t = (...args) => i18n.t(...args);

describe('SetRemindersFromLuciaIntentHandler', () => {
  let handlerInputMock;

  // Se ejecuta antes de cada prueba para resetear el mock
  beforeEach(() => {
    // Mock base para un caso de éxito
    handlerInputMock = {
      requestEnvelope: {
        request: {
          type: 'IntentRequest',
          intent: {
            name: 'SetReminderIntent',
            slots: {
              seniorName: { value: 'abuela' },
              reminder_type: { value: 'medicamentos' },
            },
          },
        },
        context: {
          System: {
            user: {
              permissions: { consentToken: 'test-consent-token' },
            },
          },
        },
        session: {
            user: { accessToken: 'test-access-token' }
        }
      },
      attributesManager: {
        getSessionAttributes: jest.fn().mockReturnValue({
          patients: [{ firstname: 'abuela' }, { firstname: 'abuelo' }],
        }),
        setSessionAttributes: jest.fn(),
        getRequestAttributes: jest.fn().mockReturnValue({ t }),
      },
      responseBuilder: {
        speak: jest.fn().mockReturnThis(),
        reprompt: jest.fn().mockReturnThis(),
        withAskForPermissionsConsentCard: jest.fn().mockReturnThis(),
        withLinkAccountCard: jest.fn().mockReturnThis(),
        withShouldEndSession: jest.fn().mockReturnThis(),
        getResponse: jest.fn().mockReturnValue({}),
      },
    };

    // Configuración por defecto de los mocks de los helpers
    isAccountLinked.mockReturnValue(true);
    isNameSimilar.mockReturnValue(true);
    processMedications.mockResolvedValue('Medicamentos procesados.');
    processReminders.mockResolvedValue('Recordatorios procesados.');
  });

  // Limpiar todos los mocks después de cada prueba
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debería pedir permisos si no hay consentToken', async () => {
    // Arrange: Modificar el mock para este caso
    handlerInputMock.requestEnvelope.context.System.user.permissions.consentToken = null;
    const expectedSpeech = t('REMINDER_PERMISSIONS_REQUIRED_MSG');

    // Act: Ejecutar el handler
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);

    // Assert: Verificar las llamadas
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
    expect(handlerInputMock.responseBuilder.withAskForPermissionsConsentCard).toHaveBeenCalledWith(['alexa::alerts:reminders:skill:readwrite']);
  });

  it('debería pedir vincular la cuenta si isAccountLinked es false', async () => {
    // Arrange: Modificar el mock para este caso
    isAccountLinked.mockReturnValue(false);
    const expectedSpeech = t('ACCOUNT_LINK_REQUIRED_MSG');

    // Act: Ejecutar el handler
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);

    // Assert: Verificar las llamadas
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
    expect(handlerInputMock.responseBuilder.withLinkAccountCard).toHaveBeenCalled();
  });

  it('debería procesar medicamentos si el nombre del adulto mayor es válido', async () => {
    // Arrange
    const expectedSpeech = 'Medicamentos procesados.'; // Valor que retorna nuestro mock

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);
    
    // Assert
    expect(processMedications).toHaveBeenCalledWith(expect.any(Object), 'abuela');
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
    expect(handlerInputMock.responseBuilder.reprompt).toHaveBeenCalledWith(t('GENERIC_REPROMPT_MSG'));
  });

  it('debería procesar recordatorios si el tipo es recordatorio', async () => {
    // Arrange
    handlerInputMock.requestEnvelope.request.intent.slots.reminder_type.value = 'citas'; // Cualquier cosa que no sea 'medicamentos'
    const expectedSpeech = 'Recordatorios procesados.'; // Valor que retorna nuestro mock

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);
    
    // Assert
    expect(processReminders).toHaveBeenCalledWith(expect.any(Object), 'abuela');
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería decir que el adulto mayor no fue encontrado si isNameSimilar es false', async () => {
    // Arrange
    isNameSimilar.mockReturnValue(false);
    const seniorName = 'vecino';
    handlerInputMock.requestEnvelope.request.intent.slots.seniorName.value = seniorName;
    const expectedSpeech = t('SENIOR_NOT_FOUND_MSG', seniorName);

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);

    // Assert
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería pedir aclaración si el nombre del adulto mayor es genérico', async () => {
    // Arrange
    const genericName = 'abuelos';
    handlerInputMock.requestEnvelope.request.intent.slots.seniorName.value = genericName;
    isNameSimilar.mockReturnValue(false); // Simulamos que el nombre no coincide directamente
    const expectedSpeech = t('CONFIRM_SENIOR_NAMES_MSG', 'abuela', 'abuelo');

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);

    // Assert
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería pedir aclaración si no se proporciona un nombre y hay varios adultos mayores', async () => {
    // Arrange
    handlerInputMock.requestEnvelope.request.intent.slots.seniorName.value = null; // No se proporciona nombre
    const expectedSpeech = t('CONFIRM_SENIOR_NAMES_MSG', 'abuela', 'abuelo');

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);
    
    // Assert
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería proceder con el único adulto mayor si no se proporciona nombre y solo hay uno', async () => {
    // Arrange
    handlerInputMock.requestEnvelope.request.intent.slots.seniorName.value = null; // No se proporciona nombre
    handlerInputMock.attributesManager.getSessionAttributes.mockReturnValue({
        patients: [{ firstname: 'abuela' }], // Solo un adulto mayor
    });
    const expectedSpeech = 'Medicamentos procesados.'; // Valor del mock

    // Act
    await SetRemindersFromLuciaIntentHandler.handle(handlerInputMock);
    
    // Assert
    expect(processMedications).toHaveBeenCalledWith(expect.any(Object), 'abuela');
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });
}); 