const { buildReminderRequests } = require('../../lib/reminder_builder');
const log = require('../../lib/log');

// Mock the log module to prevent console output during tests
jest.mock('../../lib/log', () => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
}));

describe('buildReminderRequests', () => {
    const senior = "Teresa";
    const timeZoneId = "Europe/Madrid";

    // Use fake timers to control the "current" time in tests
    beforeAll(() => {
        jest.useFakeTimers();
    });

    afterAll(() => {
        jest.useRealTimers();
    });

    // Reset mocks before each test
    beforeEach(() => {
        log.info.mockClear();
        log.warn.mockClear();
    });

    describe('Standard Reminders', () => {

        it('should create a single recurring request with multiple RRULEs for multiple hours', () => {
            // Arrange: Set the "current" time for the test
            jest.setSystemTime(new Date('2024-08-26T12:00:00Z'));

            const reminder = {
                id: 194,
                description: "control medico",
                hours: "[\"14:16:00\", \"23:48:00\"]",
                start_date: "2025-06-04",
                end_date: "2074-09-02",
                recurrence: "[\"RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE\"]"
            };

            // Act
            const result = buildReminderRequests(reminder, 'standard', senior, timeZoneId);

            // Assert
            expect(result).toHaveLength(1); // Should create only one request object

            const request = result[0];
            expect(request.trigger.type).toBe('SCHEDULED_ABSOLUTE');
            expect(request.trigger.recurrence).toBeDefined();

            const rules = request.trigger.recurrence.recurrenceRules;
            expect(rules).toHaveLength(2); // Should have two rules, one for each hour
            expect(rules).toContain('FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE;BYHOUR=14;BYMINUTE=16;BYSECOND=00');
            expect(rules).toContain('FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE;BYHOUR=23;BYMINUTE=48;BYSECOND=00');

            // More robust check for dates, ignoring time part which can be affected by timezone in test environment
            expect(request.trigger.recurrence.startDateTime).toContain('2025-06-04');
            expect(request.trigger.recurrence.endDateTime).toContain('2074-09-02');
        });

        it('should create a single absolute request for a non-recurring reminder in the future', () => {
            // Arrange
            jest.setSystemTime(new Date('2024-08-26T12:00:00Z'));
            const reminder = {
                id: 195,
                description: "Cita con el nutricionista",
                hours: "[\"14:20:00\"]",
                start_date: "2025-06-04",
                end_date: null,
                recurrence: "[]"
            };

            // Act
            const result = buildReminderRequests(reminder, 'standard', senior, timeZoneId);

            // Assert
            expect(result).toHaveLength(1);
            const request = result[0];

            expect(request.trigger.type).toBe('SCHEDULED_ABSOLUTE');
            expect(request.trigger.recurrence).toBeUndefined(); // It should not be recurring
            expect(request.trigger.scheduledTime).toBe('2025-06-04T14:20:00');
        });

        it('should return an empty array for a non-recurring reminder in the past', () => {
            // Arrange
            // Set the "current" time to be AFTER the reminder's start_date
            jest.setSystemTime(new Date('2026-01-01T12:00:00Z'));
            const reminder = {
                id: 196,
                description: "Cita medica pasada",
                hours: "[\"10:00:00\"]",
                start_date: "2025-12-20", // This date is in the past relative to the system time
                end_date: null,
                recurrence: "[]"
            };

            // Act
            const result = buildReminderRequests(reminder, 'standard', senior, timeZoneId);

            // Assert
            expect(result).toHaveLength(0); // Should not create any requests
            expect(log.info).toHaveBeenCalledWith(expect.stringContaining('ignorado por estar en el pasado'), expect.anything());
        });

    });

    describe('Medication Reminders', () => {
        // Future tests for medication reminders can be added here
    });

});
