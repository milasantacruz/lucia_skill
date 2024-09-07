const InProgressGetMyCoinValueHandler = {
    canHandle(handlerInput) {
      const request = handlerInput.requestEnvelope.request;
      return (
        request.type === "IntentRequest" &&
        request.intent.name === "GetMyCoinValueIntent" &&
        request.dialogState !== "COMPLETED"
      );
    },
    handle(handlerInput) {
      const currentIntent = handlerInput.requestEnvelope.request.intent;
      const filledSlots = currentIntent.intent.slots;
      const slotValues = getSlotValues(filledSlots);
      if (
        (slotValues.moneda.isValidated == false ||
          slotValues.moneda.resolved === "?") &&
        slotValues.moneda.isAsked == true
      ) {
        return handlerInput.responseBuilder
          .speak(
            "Lo siento no dispongo de esa moneda, ¿Cuál es la criptomoneda para la que quieres hacer el cálculo?"
          )
          .reprompt(
            "Para poder hacer el cálculo, tienes que decir el nombre de la criptomoneda"
          )
          .addElicitSlotDirective("moneda")
          .getResponse();
      } else if (
        (slotValues.cantidad.isValidated == false ||
          slotValues.cantidad.resolved === "?") &&
        slotValues.cantidad.isAsked == true
      ) {
        return handlerInput.responseBuilder
          .speak(
            "No he entendido esa cantidad, ¿Puedes decir la cantidad para la que quieres calcular la inversión?"
          )
          .reprompt(
            "Para poder hacer el cálculo, tienes que decir la cantidad que tienes de la criptomoneda"
          )
          .addElicitSlotDirective("cantidad")
          .getResponse();
      } else {
        return handlerInput.responseBuilder
          .addDelegateDirective(currentIntent)
          .getResponse();
      }
    },
  };
  
  function getSlotValues(filledSlots) {
    const slotValues = {};
    Object.keys(filledSlots).forEach((item) => {
      const name = filledSlots[item].name;
      if (
        filledSlots[item] &&
        filledSlots[item].resolutions &&
        filledSlots[item].resolutions.resolutionsPerAuthority[0] &&
        filledSlots[item].resolutions.resolutionsPerAuthority[0].status &&
        filledSlots[item].resolutions.resolutionsPerAuthority[0].status.code
      ) {
        switch (
          filledSlots[item].resolutions.resolutionsPerAuthority[0].status.code
        ) {
          case "ER_SUCCESS_MATCH":
            slotValues[name] = {
              synonym: filledSlots[item].value,
              resolved:
                filledSlots[item].resolutions.resolutionsPerAuthority[0].values[0]
                  .value.name,
              isValidated: true,
              isAsked: true,
            };
            break;
          case "ER_SUCCESS_NO_MATCH":
            slotValues[name] = {
              synonym: filledSlots[item].value,
              resolved: filledSlots[item].value,
              isValidated: false,
              isAsked: true,
            };
            break;
          default:
            break;
        }
      } else {
        slotValues[name] = {
          synonym: filledSlots[item].value,
          resolved: filledSlots[item].value,
          isValidated: false,
          isAsked: false,
        };
      }
    }, this);
    return slotValues;
  }