import type { OperationRow, OperationScreen } from './operations-view';

export const operationSamples: Record<OperationScreen, OperationRow[]> = {
  native: [
    { id: 'home.today.steady', cells: ['home.today.steady', 'A steady day for finishing and follow-ups.', 'ಮುಗಿಸುವ ಕೆಲಸಕ್ಕೆ ಸ್ಥಿರ ದಿನ.', 'Home', 'Review'] },
    { id: 'consent.required', cells: ['consent.required', 'Use my birth details to calculate my readings', 'ನನ್ನ ಜನ್ಮ ವಿವರವನ್ನು ಬಳಸಿ', 'Consent', 'Review'] },
    { id: 'tone.supportive', cells: ['tone.supportive', 'Supportive', 'ಸಹಾಯಕ', 'All', 'Approved'] },
  ],
  remedies: [
    { id: 'RM-M1', cells: ['RM-M1', 'Offer water to a plant in the morning', 'Free · optional · no claims', 'Live'] },
    { id: 'RM-T4', cells: ['RM-T4', 'Wear a red stone on Tuesday', 'Gem · blocked by policy', 'Blocked'] },
    { id: 'RM-S2', cells: ['RM-S2', 'Light a lamp at sunset', 'Free · optional', 'Waiting'] },
  ],
  notifications: [
    { id: 'morning', cells: ['Morning summary', 'Today may suit {goodFor}. Best time {window}.', 'EN · KN · HI', 'On'] },
    { id: 'reminder', cells: ['Good-time reminder', 'Your chosen time starts at {time}.', 'EN · KN · HI', 'On'] },
    { id: 'festival', cells: ['Festival', '{festival} is tomorrow.', 'EN · KN', 'HI missing'] },
  ],
  payments: [
    { id: 'test-premium', cells: ['9:10 AM', 'Asha', 'Premium yearly (sample)', '₹1,499 test', 'Paid'] },
    { id: 'test-report', cells: ['8:44 AM', 'Dev', 'Year 2027 report (sample)', '₹499 test', 'Paid'] },
  ],
  requests: [
    { id: 'test-export', cells: ['Sun 6 Dec', 'Kabir', 'Export', 'Mon 7 Dec', 'Preparing'] },
    { id: 'test-delete', cells: ['Fri 4 Dec', 'Meera', 'Delete', 'Sun 3 Jan', 'Done'] },
  ],
  staff: [
    { id: 'test-owner', cells: ['Staff · owner', 'Owner', 'On', 'Today'] },
    { id: 'test-reviewer', cells: ['Staff · reviewer', 'KB reviewer', 'On', 'Today'] },
    { id: 'test-tester', cells: ['Staff · tester', 'Tester', 'On', 'Sun 6 Dec'] },
  ],
};
