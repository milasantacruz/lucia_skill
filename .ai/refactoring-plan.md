# Plan de Refactorización y Optimización del Flujo Principal

Este documento describe el plan para refactorizar el flujo principal de la Skill (configuración de recordatorios y medicamentos) con el objetivo de aplicar los principios SOLID, mejorar la eficiencia y reducir la complejidad del código.

## Diagnóstico del Estado Actual

El análisis de los archivos `SetRemindersFromLuciaIntentHandler`, `ConfirmIntentHandler`, `reminders_helpers.js` y `medications_helpers.js` revela los siguientes puntos de fricción:

*   **Violación del Principio de Responsabilidad Única (SRP):**
    *   Los archivos `helpers` tienen demasiadas responsabilidades: realizan llamadas a APIs, parsean datos, gestionan el flujo de la conversación y construyen respuestas de voz.
    *   Los `Handlers` contienen lógica de negocio compleja en lugar de delegarla.
*   **Alto Acoplamiento y Baja Cohesión:**
    *   Los componentes tienen una fuerte dependencia entre ellos (ej: `reminders_helpers` conoce la existencia de `medications_helpers`).
    *   El flujo depende de un manejo de estado frágil a través de atributos de sesión que se pasan entre diferentes `Intents`.
*   **Código Duplicado (Violación de DRY):**
    *   La lógica para las llamadas a la API (con `axios`) y el manejo de errores está duplicada en ambos archivos `helpers`.
    *   El `ConfirmIntentHandler` repite la lógica para crear recordatorios y medicamentos.
*   **Complejidad Ciclomática Alta:**
    *   Funciones como `createReminder` son muy largas y complejas, manejando múltiples tareas (validación, parsing, construcción de objetos, llamadas a API, etc.).
*   **Valores Hardcodeados:**
    *   Las URLs de las APIs y la zona horaria (`timeZoneId`) están fijas en el código, lo que dificulta su mantenimiento y limita la escalabilidad.

## Plan de Refactorización

Se proponen las siguientes fases para abordar los problemas identificados.

### Fase 1: Abstracción y Unificación de la Capa de Datos

El objetivo es centralizar el acceso a los datos y las utilidades genéricas, eliminando la duplicación de código.

*   **1.1. Crear un Cliente de API Centralizado (`api_client.js`):**
    *   **Acción:** Crear un nuevo archivo `lambda/lib/api_client.js`.
    *   **Propósito:** Centralizar todas las llamadas a la API de Lucia. Este módulo será el único responsable de interactuar con el backend (URLs, headers, `axios`). Exportará funciones como `getReminders(token, seniorId)` y `getMedicamentos(token, seniorId)`.

*   **1.2. Unificar Funciones de Utilidad (`utils.js`):**
    *   **Acción:** Mover funciones genéricas como `normalizeString`, `isNameSimilar` y `isAccountLinked` al archivo `lambda/lib/utils.js`.
    *   **Propósito:** Consolidar utilidades transversales en un solo lugar para evitar duplicación y mejorar la organización.

### Fase 2: Aislar la Lógica de Negocio Compleja

Esta fase se centra en aislar la parte más compleja del flujo: la construcción de los recordatorios de Alexa.

*   **2.1. Crear un Constructor de Recordatorios (`reminder_builder.js`):**
    *   **Acción:** Crear un nuevo archivo `lambda/lib/reminder_builder.js`.
    *   **Propósito:** Extraer la lógica que genera el objeto `reminderRequest`. Su única responsabilidad será recibir los datos del recordatorio (título, frecuencia, horas, etc.) y la zona horaria del usuario, y devolver el objeto JSON complejo que requiere la API de Alexa. El `switch` gigante para las distintas frecuencias (`DAILY`, `WEEKLY`, etc.) vivirá aquí.

### Fase 3: Simplificar los Helpers y los Handlers

Con las capas de datos y de construcción aisladas, podemos simplificar los componentes de alto nivel.

*   **3.1. Refactorizar los Archivos `helpers`:**
    *   **Acción:** Modificar `reminders_helpers.js` y `medications_helpers.js`.
    *   **Propósito:** Estos archivos ya no contendrán llamadas a `axios` ni lógica de construcción de recordatorios. En su lugar, utilizarán el `api_client.js` para obtener los datos y el `reminder_builder.js` para preparar las solicitudes a la API de Alexa. Su responsabilidad se enfocará en orquestar el flujo y preparar las respuestas de voz (`speechText`).

*   **3.2. Refactorizar los `Handlers`:**
    *   **Acción:** Simplificar `SetRemindersFromLuciaIntentHandler` y `ConfirmIntentHandler`.
    *   **Propósito:** Convertir los handlers en "controladores" delgados. Su única función será recibir la solicitud del usuario, llamar a la función correspondiente en el `helper` apropiado y construir la respuesta final usando la información que el helper le devuelva. 