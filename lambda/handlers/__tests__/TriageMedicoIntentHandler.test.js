// Mock de los módulos externos para aislar el handler
jest.mock('../../lib/utils');
jest.mock('../../lib/api_client', () => ({
  getTriage: jest.fn()
}));

const TriageMedicoIntentHandler = require('../TriageMedicoIntentHandler');
const { isAccountLinked } = require('../../lib/utils');
const { getTriage } = require('../../lib/api_client');
const i18n = require('i18next');
const languageStrings = require('../../i18n/languageStrings');

// Inicializar i18next para que las pruebas puedan usar las traducciones
i18n.init({
  lng: 'es',
  resources: languageStrings,
});

const t = (...args) => i18n.t(...args);

describe('TriageMedicoIntentHandler', () => {
  let handlerInputMock;

  beforeEach(() => {
    // Reset mocks before each test
    jest.clearAllMocks();
    
    // Mock base para un caso de éxito
    handlerInputMock = {
      requestEnvelope: {
        request: {
          type: 'IntentRequest',
          intent: { name: 'TriageMedicoIntent' },
        },
        context: {
          System: {
            user: {
              accessToken: 'test-access-token'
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
        withShouldEndSession(shouldEnd) {
          this.shouldEndSession = shouldEnd;
          return this;
        },
        withLinkAccountCard() {
          this.linkAccountCard = true;
          return this;
        },
        getResponse() {
          return {
            outputSpeech: { ssml: this.speechText },
            reprompt: { outputSpeech: { ssml: this.repromptText } },
            shouldEndSession: this.shouldEndSession,
            card: this.linkAccountCard ? { type: 'LinkAccount' } : undefined,
          };
        },
      },
      attributesManager: {
        getSessionAttributes() {
          return this.sessionAttributes || {};
        },
        setSessionAttributes(attributes) {
          this.sessionAttributes = attributes;
        },
        getRequestAttributes() {
          return { t };
        },
      },
    };
  });

  describe('canHandle', () => {
    it('should return true for TriageMedicoIntent', () => {
      const result = TriageMedicoIntentHandler.canHandle(handlerInputMock);
      expect(result).toBe(true);
    });

    it('should return false for other intents', () => {
      handlerInputMock.requestEnvelope.request.intent.name = 'OtherIntent';
      const result = TriageMedicoIntentHandler.canHandle(handlerInputMock);
      expect(result).toBe(false);
    });
  });

  describe('handle', () => {
    it('should return account linking card when user is not linked', async () => {
      isAccountLinked.mockReturnValue(false);

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.card.type).toBe('LinkAccount');
      expect(isAccountLinked).toHaveBeenCalledWith(handlerInputMock);
    });

    it('should return error when access token is empty', async () => {
      isAccountLinked.mockReturnValue(true);
      handlerInputMock.requestEnvelope.context.System.user.accessToken = '';

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.outputSpeech.ssml).toContain('sesión ha expirado');
      expect(result.card.type).toBe('LinkAccount');
    });

    it('should make successful API call and return response', async () => {
      isAccountLinked.mockReturnValue(true);
      
      const mockTriageResponse = {
        session_id: 'test-session-123',
        output_text: 'Buenos días. ¿En qué puedo ayudarle?'
      };
      
      getTriage.mockResolvedValue(mockTriageResponse);

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(getTriage).toHaveBeenCalledWith(
        'test-access-token',
        '',
        'Buenos días, necesito una evaluación médica'
      );

      expect(result.outputSpeech.ssml).toContain('Buenos días. ¿En qué puedo ayudarle?');
      expect(result.shouldEndSession).toBe(false);
      
      // Verify session attributes were set
      const sessionAttrs = handlerInputMock.attributesManager.sessionAttributes;
      expect(sessionAttrs.triageSessionId).toBe('test-session-123');
      expect(sessionAttrs.triageState).toBe('conversacion_activa');
      expect(sessionAttrs.tokenUsuario).toBe('test-access-token');
    });

    it('should handle API error gracefully', async () => {
      isAccountLinked.mockReturnValue(true);
      getTriage.mockRejectedValue(new Error('Network error'));

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.outputSpeech.ssml).toContain('no pude conectar con el servicio médico');
    });

    it('should handle 401 error with account linking', async () => {
      isAccountLinked.mockReturnValue(true);
      const error = new Error('Unauthorized');
      error.response = { status: 401 };
      getTriage.mockRejectedValue(error);

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.outputSpeech.ssml).toContain('sesión ha expirado');
      expect(result.card.type).toBe('LinkAccount');
    });

    it('should handle malformed API response', async () => {
      isAccountLinked.mockReturnValue(true);
      getTriage.mockResolvedValue({ incomplete: 'response' });

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.outputSpeech.ssml).toContain('No pude procesar tu solicitud médica');
    });

    it('should truncate long responses', async () => {
      isAccountLinked.mockReturnValue(true);
      
      const longText = 'a'.repeat(8500); // Text longer than 8000 chars
      const mockTriageResponse = {
        session_id: 'test-session-123',
        output_text: longText
      };
      
      getTriage.mockResolvedValue(mockTriageResponse);

      const result = await TriageMedicoIntentHandler.handle(handlerInputMock);

      expect(result.outputSpeech.ssml).toContain('Por favor, continúa contándome cómo te sientes');
      expect(result.outputSpeech.ssml.length).toBeLessThan(8100);
    });
  });
});