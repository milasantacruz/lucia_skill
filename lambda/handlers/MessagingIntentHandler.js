const MessageReceived_Handler = {
    canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope;
    return request.type === 'Messaging.MessageReceived'
 },
 
 async handle(handlerInput) {
    console.log(`MESSAGING HANDLER: ${handlerInput.requestEnvelope.request.message}`);
     const { requestEnvelope, serviceClientFactory } = handlerInput;
     const client = serviceClientFactory.getReminderManagementServiceClient();
     const { operation, alertToken } = requestEnvelope.request.message;
 
     let reminder;
     console.log(`[INFO] case: ${operation}`);
 
     try {
       switch (operation) {
         case 'GET':
 
         if (alertToken === '') {
            // If no alertToken is present, we return all the reminders.
            const reminders = await client.getReminders();
            console.log(`[INFO] reminders: ${JSON.stringify(reminders)}`);
         }
 
         else {
            // If the alertToken is present, we return the specific reminder.
            reminder = await client.getReminder(alertToken)
            console.log(`[INFO] reminder: ${JSON.stringify(reminder)}`);
         }
 
         break;
 
     case 'DELETE':
 
         const res = await client.deleteReminder(alertToken);
         console.log(`[INFO] delete response: ${JSON.stringify(res)}`);
 
         break;
 
     case 'UPDATE':
 
         // Before updating the reminder, we need to retrieve it from the service.
         reminder = await client.getReminder(alertToken);
         console.log(`[INFO] reminder: ${JSON.stringify(reminder)}`);
 
         // Change the text content of the reminder.
         reminder.alertInfo.spokenInfo.content[0].text = "This is the new reminder message";
 
         // Send the reminder update.
         const reminderResponse = await client.updateReminder(alertToken, reminder);
         console.log(`[INFO] reminderResponse: ${JSON.stringify(reminderResponse)}`);
 
         break;
       }
 
     }
 
     catch (error) {
       console.log(error)
     }
   }
 }

 module.exports = MessageReceived_Handler;
 