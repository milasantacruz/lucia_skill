var log = require('../lib/log');

var TriageContextInterceptor = {
    process: function(handlerInput) {
        try {
            var requestEnvelope = handlerInput.requestEnvelope;
            var attributesManager = handlerInput.attributesManager;
            
            if (!requestEnvelope || requestEnvelope.request.type !== 'IntentRequest') {
                return;
            }
            
            var sessionAttributes = attributesManager.getSessionAttributes();
            
            if (!sessionAttributes || !sessionAttributes.triageState || sessionAttributes.triageState !== 'conversacion_activa') {
                return; 
            }
            
            console.log('TriageContextInterceptor: Triage active. Intercepting request...');
            
            var originalIntentName = requestEnvelope.request.intent.name;
            
            var exemptIntents = [
                'AMAZON.StopIntent',
                'AMAZON.CancelIntent', 
                'AMAZON.HelpIntent',
                'TerminarTriageIntent',
                'EsperarTriageIntent',
                'TriageConversacionIntent'
            ];
            
            if (exemptIntents.indexOf(originalIntentName) > -1) {
                console.log('TriageContextInterceptor: Exempt intent, not redirecting: ' + originalIntentName);
                return;
            }
            
            console.log('TriageContextInterceptor: Redirecting intent from ' + originalIntentName + ' to TriageConversacionIntent');
            
            var extractedText = '';
            var slots = (requestEnvelope.request.intent && requestEnvelope.request.intent.slots) || {};
        
            var slotValues = [];
            for (var key in slots) {
                if (Object.prototype.hasOwnProperty.call(slots, key) && slots[key] && slots[key].value) {
                    slotValues.push(slots[key].value);
                }
            }

            if (slotValues.length > 0) {
                extractedText = slotValues.join(' ');
            }
            
            if (!extractedText || extractedText.trim() === '') {
                extractedText = 'no response captured';
                console.log('TriageContextInterceptor: Could not extract text from slots.');
            }
            
            console.log('TriageContextInterceptor: Extracted text is "' + extractedText + '"');
            
            requestEnvelope.request.intent = {
                name: 'TriageConversacionIntent',
                confirmationStatus: 'NONE',
                slots: {
                    respuesta_usuario: {
                        name: 'respuesta_usuario',
                        value: extractedText,
                        confirmationStatus: 'NONE'
                    }
                }
            };
            
            console.log('TriageContextInterceptor: Redirect complete.');

        } catch (e) {
            console.log('!!! CRITICAL ERROR IN TriageContextInterceptor !!!');
            console.log(e);
        }
    }
};

module.exports = TriageContextInterceptor;
