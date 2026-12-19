import { LightningElement, api, wire, track } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import updateTimeSpent from '@salesforce/apex/CaseTimeTrackerController.updateTimeSpent';
import TIME_SPENT_FIELD from '@salesforce/schema/Case.Time_Spent_Seconds__c';

const FIELDS = [TIME_SPENT_FIELD];

export default class CaseTimeTracker extends LightningElement {
    @api recordId;

    @track isRunning = false;
    @track sessionSeconds = 0;
    @track isSaving = false;

    startTime = 0;
    totalTimeSpentSeconds = 0;

    /** Seconds already saved to the record (loaded via wire). */
    savedSeconds = 0;

    /** Reference to the setInterval handle. */
    _timerInterval = null;

    // ─── Wire ────────────────────────────────────────────────────────────────

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredRecord({ error, data }) {
        if (data) {
            this.savedSeconds = getFieldValue(data, TIME_SPENT_FIELD) || 0;
        } else if (error) {
            console.error('[CaseTimeTracker] Error loading Case record:', error);
        }
    }

    // ─── Computed properties ─────────────────────────────────────────────────

    get sessionTime() {
        return this._formatTime(this.sessionSeconds);
    }

    get totalTime() {
        return this._formatTime(this.savedSeconds + this.sessionSeconds);
    }

    get buttonLabel() {
        return this.isRunning ? 'Stop' : 'Start';
    }

    get buttonVariant() {
        return this.isRunning ? 'destructive' : 'success';
    }

    get buttonIcon() {
        return this.isRunning ? 'utility:stop' : 'utility:play';
    }

    /** Show Save only when the timer is stopped and there is unsaved session time. */
    get showSaveButton() {
        return !this.isRunning && this.sessionSeconds > 0;
    }

    // ─── Event handlers ──────────────────────────────────────────────────────

    handleToggleTimer() {
        if (this.isRunning) {
            this._stopTimer();
        } else {
            this._startTimer();
        }
    }

    async handleSaveTime() {
        if (this.sessionSeconds === 0) return;

        this.isSaving = true;
        try {
            const newTotal = await updateTimeSpent({
                caseId: this.recordId,
                additionalSeconds: this.sessionSeconds
            });
            this.savedSeconds = newTotal;
            this.sessionSeconds = 0;
            this.totalTimeSpentSeconds = 0;
            this._showToast('Success', 'Time saved successfully.', 'success');
        } catch (error) {
            this._showToast(
                'Error saving time',
                error?.body?.message || 'An unexpected error occurred.',
                'error'
            );
        } finally {
            this.isSaving = false;
        }
    }

    // ─── Lifecycle ───────────────────────────────────────────────────────────

    disconnectedCallback() {
        this._stopTimer();
    }

    // ─── Private helpers ─────────────────────────────────────────────────────

    _startTimer() {
        if (this.totalTimeSpentSeconds !== 0) {
            this.startTime = Date.now() - this.totalTimeSpentSeconds * 1000;
        } else {
            this.startTime = Date.now();
        }
        
        this.isRunning = true;

        this._timerInterval = setInterval(() => {
              this.sessionSeconds = Math.floor((Date.now() - this.startTime) / 1000);
            //this.sessionSeconds += 1;
        }, 1000);
    }

    _stopTimer() {
        this.isRunning = false;
        if (this._timerInterval) {
            clearInterval(this._timerInterval);
            this._timerInterval = null;
        }

        this.totalTimeSpentSeconds += this.sessionSeconds;
    }

    /**
     * Formats a raw seconds value into HH:MM:SS.
     * @param {number} totalSeconds
     * @returns {string} Formatted time string.
     */
    _formatTime(totalSeconds) {
        const sec = Math.max(0, Math.floor(totalSeconds));
        const hours   = Math.floor(sec / 3600);
        const minutes = Math.floor((sec % 3600) / 60);
        const seconds = sec % 60;
        return [hours, minutes, seconds]
            .map(v => String(v).padStart(2, '0'))
            .join(':');
    }

    _showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}