public with sharing class CaseTimeTrackerController {

    /**
     * Adds the given number of seconds to the Case's cumulative time and returns the new total.
     * @param caseId       The Id of the Case record to update.
     * @param additionalSeconds  The number of seconds to add to the existing total.
     * @return             The updated total seconds stored on the Case.
     */
    @AuraEnabled
    public static Decimal updateTimeSpent(Id caseId, Integer additionalSeconds) {
        if (caseId == null) {
            throw new AuraHandledException('A valid Case Id is required.');
        }
        if (additionalSeconds == null || additionalSeconds < 0) {
            throw new AuraHandledException('Additional seconds must be a non-negative integer.');
        }

        Case existingCase = [
            SELECT Id, Time_Spent_Seconds__c, Start_Time__c
            FROM Case
            WHERE Id = :caseId
            LIMIT 1
        ];

        Decimal current = existingCase.Time_Spent_Seconds__c != null ? existingCase.Time_Spent_Seconds__c : 0;
        existingCase.Time_Spent_Seconds__c = current + additionalSeconds;
        existingCase.Start_Time__c = null;

        update existingCase;

        return existingCase.Time_Spent_Seconds__c;
    }

    @AuraEnabled
    public static void resetStartTime(Id caseId) {
        if (caseId == null) {
            throw new AuraHandledException('A valid Case Id is required.');
        }

        Case existingCase = new Case(Id = caseId);
        existingCase.Start_Time__c = Datetime.now();

        update existingCase;
    }
}