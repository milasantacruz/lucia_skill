const AyudaIntentHandler = require('../AyudaIntentHandler');
const i18n = require('i18next');
const languageStrings = require('../../i18n/languageStrings');

// Inicializar i18next para las pruebas
i18n.init({
  lng: 'es',
  resources: languageStrings
});

describe('AyudaIntentHandler', () => {
  // Mock del handlerInput para las pruebas
  const handlerInputMock = {
    requestEnvelope: {
      request: {
        type: 'IntentRequest',
        intent: {
          name: 'ayudaIntent',
        },
      },
      context: {
        System: {
          user: {
            permissions: {
              consentToken: 'test-consent-token',
            },
          },
        },
      },
    },
    responseBuilder: {
      speak(speechText) {
        this.speechText = speechText;
        return this;
      },
      reprompt(repromptText) {
        this.repromptText = repromptText;
        return this;
      },
      getResponse() {
        return {
          outputSpeech: {
            type: 'SSML',
            ssml: this.speechText,
          },
          reprompt: {
            outputSpeech: {
              type: 'SSML',
              ssml: this.repromptText,
            },
          },
        };
      },
    },
    attributesManager: {
        getRequestAttributes() {
            return {
                t: (key, ...args) => i18n.t(key, ...args)
            }
        }
    }
  };

  // Limpiar los mocks después de cada prueba
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debería poder manejar una solicitud de AyudaIntent', () => {
    expect(AyudaIntentHandler.canHandle(handlerInputMock)).toBe(true);
  });

  it('debería responder con el mensaje de ayuda correcto', () => {
    const response = AyudaIntentHandler.handle(handlerInputMock);
    const speechText = response.outputSpeech.ssml;

    // Obtenemos los textos esperados directamente desde las traducciones
    const expectedSpeech = i18n.t('HELP_MSG');
    const expectedReprompt = i18n.t('HELP_REPROMPT');

    expect(speechText).toBe(expectedSpeech);
    expect(response.reprompt.outputSpeech.ssml).toBe(expectedReprompt);
  });

  it('no debería manejar una solicitud que no sea AyudaIntent', () => {
    const otherInputMock = {
      ...handlerInputMock,
      requestEnvelope: {
        ...handlerInputMock.requestEnvelope,
        request: {
          type: 'IntentRequest',
          intent: {
            name: 'OtroIntent',
          },
        },
      },
    };
    expect(AyudaIntentHandler.canHandle(otherInputMock)).toBe(false);
  });
}); 