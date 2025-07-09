# Plan de Implementación de Mejoras para la Skill "Lucia Te Cuida"

Este documento detalla los pasos recomendados para refactorizar y mejorar la estructura del proyecto de la Skill de Alexa. El objetivo es aumentar la mantenibilidad, escalabilidad y eficiencia del código, siguiendo las mejores prácticas de desarrollo.

## Fase 1: Optimización de Dependencias y Estructura Base

El objetivo de esta fase es limpiar el proyecto, sentando una base sólida para futuras mejoras.

### Tarea 1.1: Eliminar la dependencia `aws-sdk`

*   **Qué hacer:** Eliminar el paquete `aws-sdk` de las dependencias del proyecto en `lambda/package.json`.
*   **Por qué hacerlo:** El entorno de ejecución de AWS Lambda ya provee el SDK de AWS de forma nativa. Incluirlo en el paquete de despliegue aumenta su tamaño innecesariamente, lo que puede incrementar los tiempos de arranque en frío (*cold starts*) de la función Lambda. Al eliminarlo, optimizamos el tamaño del paquete sin perder funcionalidad.
*   **Cómo hacerlo:**
    1.  Abrir el archivo `lambda/package.json`.
    2.  Eliminar la línea `"aws-sdk": "^2.1659.0",` de la sección `dependencies`.
    3.  Desde una terminal en el directorio `lambda/`, ejecutar el comando `npm install` para actualizar el archivo `package-lock.json` y eliminar el paquete de `node_modules`.

## Fase 2: Refactorización de Manejadores (Handlers)

Esta fase se centra en aplicar el Principio de Responsabilidad Única (SRP), haciendo el código más modular y fácil de gestionar.

### Tarea 2.1: Mover `LaunchRequestHandler` a su propio archivo

*   **Qué hacer:** Extraer el objeto `LaunchRequestHandler` del archivo `lambda/index.js` a un nuevo archivo `lambda/handlers/LaunchRequestHandler.js`.
*   **Por qué hacerlo:** El archivo `index.js` debe ser el punto de entrada que ensambla la Skill, no debe contener la lógica de cada manejador. Separar los handlers en archivos individuales mejora la legibilidad y el mantenimiento.
*   **Cómo hacerlo:**
    1.  Crear un nuevo archivo: `lambda/handlers/LaunchRequestHandler.js`.
    2.  Cortar el objeto `LaunchRequestHandler` completo de `lambda/index.js` y pegarlo en el nuevo archivo.
    3.  Añadir las importaciones necesarias en la parte superior del nuevo archivo (ej: `const Alexa = require('ask-sdk-core');` y las funciones helper que utiliza).
    4.  Exportar el handler al final del archivo: `module.exports = LaunchRequestHandler;`.
    5.  En `lambda/index.js`, reemplazar el código del handler por una importación: `const LaunchRequestHandler = require('./handlers/LaunchRequestHandler.js');`.

### Tarea 2.2: Refactorizar los Handlers restantes de `index.js`

*   **Qué hacer:** Repetir el proceso anterior para los siguientes handlers definidos en `index.js`:
    *   `HelpIntentHandler`
    *   `CancelAndStopIntentHandler`
    *   `FallbackIntentHandler`
    *   `SessionEndedRequestHandler`
    *   `IntentReflectorHandler`
*   **Por qué hacerlo:** Por la misma razón que el `LaunchRequestHandler`. Esto dejará el `index.js` significativamente más limpio y centralizará la lógica de negocio en su lugar correspondiente.
*   **Cómo hacerlo:**
    1.  Para cada handler, crear un archivo correspondiente en `lambda/handlers/` (ej: `HelpIntentHandler.js`).
    2.  Mover el código del handler al nuevo archivo.
    3.  Añadir las importaciones que necesite (como `Alexa`).
    4.  Exportar el handler usando `module.exports`.
    5.  Importar el nuevo archivo en `lambda/index.js`.

## Fase 3: Centralización del Registro de Componentes

El objetivo es simplificar la forma en que se añaden nuevos handlers e interceptores a la Skill, reduciendo la posibilidad de errores manuales.

### Tarea 3.1: Crear un punto de entrada único para Handlers

*   **Qué hacer:** Crear un archivo `lambda/handlers/index.js` que importe todos los handlers y los exporte en un único array.
*   **Por qué hacerlo:** Cuando se crea un nuevo handler, solo habrá que añadirlo en `lambda/handlers/index.js` en lugar de modificar el `index.js` principal. Esto reduce el riesgo de olvidar registrar un handler y centraliza su gestión.
*   **Cómo hacerlo:**
    1.  Crear el archivo `lambda/handlers/index.js`.
    2.  Dentro de este archivo, importar todos los handlers y exportarlos en un array:
        ```javascript
        module.exports = [
          require('./LaunchRequestHandler'),
          require('./AyudaIntentHandler'),
          // ... importar y añadir todos los demás handlers aquí
        ];
        ```
    3.  En el `lambda/index.js` principal, eliminar todas las importaciones individuales de handlers y reemplazarlas por una sola: `const allHandlers = require('./handlers');`.
    4.  En la construcción de la Skill, usar el operador de propagación (spread operator) para registrar los handlers: `.addRequestHandlers(...allHandlers)`. 