// Mock de los módulos externos
jest.mock('../../reminders_helpers');
jest.mock('../../medications_helpers');

const ConfirmIntentHandler = require('../ConfirmIntentHandler');
const { createReminder } = require('../../reminders_helpers');
const { createMedication } = require('../../medications_helpers');
const i18n = require('i18next');
const languageStrings = require('../../i18n/languageStrings');

// Inicializar i18next
i18n.init({
  lng: 'es',
  resources: languageStrings,
});
const t = (...args) => i18n.t(...args);

describe('ConfirmIntentHandler', () => {
  let handlerInputMock;

  beforeEach(() => {
    handlerInputMock = {
      requestEnvelope: {
        request: {
          type: 'IntentRequest',
          intent: { name: 'AMAZON.YesIntent' },
        },
        context: { System: { device: { deviceId: 'test-device-id' } } }
      },
      attributesManager: {
        getSessionAttributes: jest.fn().mockReturnValue({}),
        getRequestAttributes: jest.fn().mockReturnValue({ t }),
      },
      responseBuilder: {
        speak: jest.fn().mockReturnThis(),
        getResponse: jest.fn().mockReturnValue({}),
      },
      serviceClientFactory: {
        getUpsServiceClient: jest.fn(() => ({
          getSystemTimeZone: jest.fn().mockResolvedValue('America/New_York'),
        })),
        getReminderManagementServiceClient: jest.fn(),
      },
    };

    // Configuración por defecto de los mocks
    createReminder.mockResolvedValue('Recordatorio de prueba creado.');
    createMedication.mockResolvedValue('Medicación de prueba creada.');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debería poder manejar una solicitud de AMAZON.YesIntent', () => {
    expect(ConfirmIntentHandler.canHandle(handlerInputMock)).toBe(true);
  });

  it('debería configurar recordatorios si currentService es "recordatorios"', async () => {
    // Arrange
    const reminders = [{ item: 'cita' }];
    handlerInputMock.attributesManager.getSessionAttributes.mockReturnValue({
      currentService: 'recordatorios',
      reminders,
    });
    const expectedSpeech = t('CONFIRM_REMINDERS_SUCCESS_MSG', 'Recordatorio de prueba creado.');

    // Act
    await ConfirmIntentHandler.handle(handlerInputMock);

    // Assert
    expect(createReminder).toHaveBeenCalledTimes(1);
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería configurar medicamentos si currentService es "medicamentos"', async () => {
    // Arrange
    const medicamentos = [{ item: 'aspirina' }];
    handlerInputMock.attributesManager.getSessionAttributes.mockReturnValue({
      currentService: 'medicamentos',
      medicamentos,
    });
    const expectedSpeech = t('CONFIRM_MEDS_SUCCESS_MSG', 'Medicación de prueba creada.');

    // Act
    await ConfirmIntentHandler.handle(handlerInputMock);

    // Assert
    expect(createMedication).toHaveBeenCalledTimes(1);
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería devolver un mensaje de "nada que configurar" si no hay servicio o datos', async () => {
    // Arrange
    const expectedSpeech = t('CONFIRM_NOTHING_TO_CONFIGURE_MSG');

    // Act
    await ConfirmIntentHandler.handle(handlerInputMock);

    // Assert
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });

  it('debería manejar un error si la configuración falla', async () => {
    // Arrange
    const reminders = [{ item: 'cita' }];
    handlerInputMock.attributesManager.getSessionAttributes.mockReturnValue({
      currentService: 'recordatorios',
      reminders,
    });
    createReminder.mockRejectedValue(new Error('API Error'));
    const expectedSpeech = t('CONFIRM_ERROR_MSG');

    // Act
    await ConfirmIntentHandler.handle(handlerInputMock);

    // Assert
    expect(handlerInputMock.responseBuilder.speak).toHaveBeenCalledWith(expectedSpeech);
  });
}); 