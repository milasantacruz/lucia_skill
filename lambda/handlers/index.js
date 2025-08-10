module.exports = [
    require('./ConfirmIntentHandler'),
    require('./NegateIntentHandler'),
    require('./AyudaIntentHandler'),
    require('./LaunchRequestHandler'),
    require('./RequestInfoHandler'),
    require('./SetRemindersFromLuciaIntentHandler'),
    require('./TriageMedicoIntentHandler'),
    require('./TriageConversacionIntentHandler'),
    require('./EsperarTriageIntentHandler'),
    require('./TerminarTriageIntentHandler'),
    require('./MessagingIntentHandler'),
    require('./HelpIntentHandler'),
    require('./CancelAndStopIntentHandler'),
    require('./FallbackIntentHandler'),
    require('./SessionEndedRequestHandler'),
    require('./IntentReflectorHandler')
];