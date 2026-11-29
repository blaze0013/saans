import { describe, expect, it } from 'vitest';
import {
  extractAllowedNumbersFromContext,
  validateAskResponse,
  validatePlanResponse,
} from './geminiValidator.js';

describe('Gemini output validator', () => {
  const sampleContext = {
    profile: {
      members: [{ name: 'Aarav (8)', ageGroup: 'child', asthma: true }],
      home: { rooms: 3 },
    },
    currentAir: { pm25: 169, pm10: 170, usAqi: 249 },
    bestWindow: { avgPm25: 65.2, avgAqi: 230 },
    worstWindow: { avgPm25: 232.6, avgAqi: 225 },
    recommendations: [
      {
        id: 'run-hepa-purifier',
        doseBeforeUg: 3441.24,
        doseAfterUg: 2281.6,
        savedUg: 1159.64,
        savedPercent: 33.7,
      },
    ],
  };

  const allowedIds = ['run-hepa-purifier'];
  const allowedNums = extractAllowedNumbersFromContext(sampleContext);

  it('accepts valid structured JSON using placeholders and known engineActionIds', () => {
    const plan = {
      todayPlan: [
        {
          time: '8:00 PM',
          member: 'Aarav (8)',
          action: 'Turn on the HEPA purifier in the living room to cut exposure by {{savedPercent}}%.',
          why: 'Clean air helps your lungs rest easily while you sleep tonight.',
          engineActionId: 'run-hepa-purifier',
        },
      ],
      sustainableAlternatives: ['Use electric heating or induction instead of burning wood.'],
      familyTalkingPoint: 'Running filtration indoors saves {{savedUg}} µg for our family today.',
    };

    const res = validatePlanResponse(plan, allowedIds, allowedNums);
    expect(res.valid).toBe(true);
  });

  it('rejects unknown engineActionId', () => {
    const plan = {
      todayPlan: [
        {
          time: '8:00 PM',
          member: 'Meera',
          action: 'Do something unverified.',
          why: 'Helpful.',
          engineActionId: 'invented-action-id',
        },
      ],
      sustainableAlternatives: ['Take the bus.'],
      familyTalkingPoint: 'Stay safe.',
    };

    const res = validatePlanResponse(plan, allowedIds, allowedNums);
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('invented-action-id');
  });

  it('rejects ungrounded numeric claims not in engine output', () => {
    const plan = {
      todayPlan: [
        {
          time: '8:00 PM',
          member: 'Meera',
          action: 'Run the purifier to cut PM2.5 by 87% tonight.',
          why: 'Reduces exposure by 999 µg.',
          engineActionId: 'run-hepa-purifier',
        },
      ],
      sustainableAlternatives: ['Switch to bus.'],
      familyTalkingPoint: 'Every step helps.',
    };

    const res = validatePlanResponse(plan, allowedIds, allowedNums);
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('87');
  });

  it('validates Ask Saans answers against grounded numbers', () => {
    expect(validateAskResponse('Today PM2.5 is 169 µg/m³. Consult a doctor for cough.', allowedNums).valid).toBe(true);
    expect(validateAskResponse('Your lungs absorb 5432 µg today.', allowedNums).valid).toBe(false);
  });
});
