/**
 * Strips known technical/duration tokens so they are not treated as exposure/AQI numeric claims.
 */
function stripSafeTokens(text) {
  return String(text || '')
    .replace(/\bPM2\.5\b/gi, 'PM_TWO_FIVE')
    .replace(/\bPM10\b/gi, 'PM_TEN')
    .replace(/\bN95\b/gi, 'N_NINETY_FIVE')
    .replace(/\bFFP2\b/gi, 'FFP_TWO')
    .replace(/\bMERV[-\s]?13\b/gi, 'MERV_THIRTEEN')
    .replace(/\b(2|24|48)[-\s]?(hr|hrs|hour|hours)\b/gi, 'DURATION')
    .replace(/\b\d{1,2}:\d{2}\s?(AM|PM)?\b/gi, 'CLOCK_TIME')
    .replace(/\{\{[a-zA-Z0-9_]+\}\}/g, 'PLACEHOLDER');
}

export function extractAllowedNumbersFromContext(context) {
  const allowed = new Set();

  const addNum = (val) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      allowed.add(String(val));
      allowed.add(String(Math.round(val)));
      allowed.add(val.toFixed(1));
      allowed.add(val.toFixed(2));
    }
  };

  if (context?.currentAir) {
    addNum(context.currentAir.pm25);
    addNum(context.currentAir.pm10);
    addNum(context.currentAir.usAqi);
    addNum(context.currentAir.temperatureC);
    addNum(context.currentAir.humidityPct);
    addNum(context.currentAir.windSpeedKmh);
  }
  if (context?.bestWindow) {
    addNum(context.bestWindow.avgPm25);
    addNum(context.bestWindow.avgAqi);
  }
  if (context?.worstWindow) {
    addNum(context.worstWindow.avgPm25);
    addNum(context.worstWindow.avgAqi);
  }
  if (context?.baselineExposure) {
    addNum(context.baselineExposure.totalDoseUg);
    addNum(context.baselineExposure.avgMemberDoseUg);
    addNum(context.baselineExposure.totalCigaretteEquivalent);
    for (const m of context.baselineExposure.members ?? []) {
      addNum(m.totalDoseUg);
      addNum(m.riskWeight);
      addNum(m.cigaretteEquivalent);
    }
  }
  for (const rec of context?.recommendations ?? []) {
    addNum(rec.doseBeforeUg);
    addNum(rec.doseAfterUg);
    addNum(rec.savedUg);
    addNum(rec.savedPercent);
  }
  if (context?.home?.rooms) {
    addNum(context.home.rooms);
  }
  if (context?.profile?.home?.rooms) {
    addNum(context.profile.home.rooms);
  }
  for (const member of context?.profile?.members ?? []) {
    const nameNums = String(member.name || '').match(/\b\d+\b/g) ?? [];
    for (const n of nameNums) allowed.add(n);
  }
  return allowed;
}

/**
 * Finds numeric values in text that are not present in allowedNumbers.
 */
export function findDisallowedNumbers(text, allowedNumbers) {
  const cleaned = stripSafeTokens(text);
  const matches = cleaned.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  const disallowed = [];
  for (const numStr of matches) {
    if (!allowedNumbers.has(numStr)) {
      disallowed.push(numStr);
    }
  }
  return disallowed;
}

export function validatePlanResponse(parsed, allowedActionIds, allowedNumbers) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, reason: 'Response must be a JSON object.' };
  }

  if (!Array.isArray(parsed.todayPlan) || parsed.todayPlan.length === 0) {
    return { valid: false, reason: 'todayPlan must be a non-empty array.' };
  }

  if (!Array.isArray(parsed.sustainableAlternatives) || parsed.sustainableAlternatives.length === 0) {
    return { valid: false, reason: 'sustainableAlternatives must be a non-empty array.' };
  }

  if (typeof parsed.familyTalkingPoint !== 'string' || !parsed.familyTalkingPoint.trim()) {
    return { valid: false, reason: 'familyTalkingPoint must be a non-empty string.' };
  }

  const actionIdSet = new Set(allowedActionIds);

  for (let i = 0; i < parsed.todayPlan.length; i += 1) {
    const item = parsed.todayPlan[i];
    if (
      !item ||
      typeof item.time !== 'string' ||
      typeof item.member !== 'string' ||
      typeof item.action !== 'string' ||
      typeof item.why !== 'string' ||
      typeof item.engineActionId !== 'string'
    ) {
      return { valid: false, reason: `todayPlan[${i}] is missing required string fields.` };
    }

    if (!actionIdSet.has(item.engineActionId)) {
      return {
        valid: false,
        reason: `todayPlan[${i}] references unknown engineActionId "${item.engineActionId}".`,
      };
    }

    const badActionNums = findDisallowedNumbers(item.action, allowedNumbers);
    if (badActionNums.length > 0) {
      return {
        valid: false,
        reason: `todayPlan[${i}].action contains ungrounded numbers: ${badActionNums.join(', ')}`,
      };
    }

    const badWhyNums = findDisallowedNumbers(item.why, allowedNumbers);
    if (badWhyNums.length > 0) {
      return {
        valid: false,
        reason: `todayPlan[${i}].why contains ungrounded numbers: ${badWhyNums.join(', ')}`,
      };
    }
  }

  for (let i = 0; i < parsed.sustainableAlternatives.length; i += 1) {
    const alt = parsed.sustainableAlternatives[i];
    if (typeof alt !== 'string' || !alt.trim()) {
      return { valid: false, reason: `sustainableAlternatives[${i}] must be a non-empty string.` };
    }
    const badAltNums = findDisallowedNumbers(alt, allowedNumbers);
    if (badAltNums.length > 0) {
      return {
        valid: false,
        reason: `sustainableAlternatives[${i}] contains ungrounded numbers: ${badAltNums.join(', ')}`,
      };
    }
  }

  const badTalkingNums = findDisallowedNumbers(parsed.familyTalkingPoint, allowedNumbers);
  if (badTalkingNums.length > 0) {
    return {
      valid: false,
      reason: `familyTalkingPoint contains ungrounded numbers: ${badTalkingNums.join(', ')}`,
    };
  }

  return { valid: true, reason: null };
}

export function validateAskResponse(answerText, allowedNumbers) {
  if (typeof answerText !== 'string' || !answerText.trim()) {
    return { valid: false, reason: 'Answer must be a non-empty string.' };
  }
  const badNums = findDisallowedNumbers(answerText, allowedNumbers);
  if (badNums.length > 0) {
    return {
      valid: false,
      reason: `Answer contains ungrounded numeric claims: ${badNums.join(', ')}`,
    };
  }
  return { valid: true, reason: null };
}
