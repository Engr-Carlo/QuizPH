export const PREMIUM_PRICING_VERSION = "anti-cheat-v1-3x";

// Rates are stored in centavos so the wallet ledger always uses integers.
export const PREMIUM_RATES_CENTAVOS = {
  baseSession: 300,
  participant: 30,
  studentQuestionHundredths: 60,
  sessionMinute: 15,
} as const;

export interface PremiumUsageInput {
  participantCount: number;
  questionCount: number;
  elapsedMinutes: number;
}

export function getStudentQuestionCentavos(
  participantCount: number,
  questionCount: number,
) {
  return Math.ceil(
    (
      Math.max(0, participantCount) *
      Math.max(0, questionCount) *
      PREMIUM_RATES_CENTAVOS.studentQuestionHundredths
    ) / 100,
  );
}

export function calculatePremiumSessionCentavos(input: PremiumUsageInput) {
  const participantCount = Math.max(0, Math.trunc(input.participantCount));
  const questionCount = Math.max(0, Math.trunc(input.questionCount));
  const elapsedMinutes = Math.max(0, Math.trunc(input.elapsedMinutes));
  const baseCentavos = PREMIUM_RATES_CENTAVOS.baseSession;
  const participantCentavos =
    participantCount * PREMIUM_RATES_CENTAVOS.participant;
  const questionCentavos = getStudentQuestionCentavos(
    participantCount,
    questionCount,
  );
  const timeCentavos = elapsedMinutes * PREMIUM_RATES_CENTAVOS.sessionMinute;

  return {
    version: PREMIUM_PRICING_VERSION,
    participantCount,
    questionCount,
    elapsedMinutes,
    baseCentavos,
    participantCentavos,
    questionCentavos,
    timeCentavos,
    totalCentavos:
      baseCentavos +
      participantCentavos +
      questionCentavos +
      timeCentavos,
  };
}

export function getMaximumSessionSeconds(
  timerType: string,
  durationSeconds: number,
  questionCount: number,
) {
  if (timerType === "PER_QUESTION") {
    return Math.max(0, durationSeconds) * Math.max(0, questionCount);
  }
  return Math.max(0, durationSeconds);
}

export function calculateLateParticipantReservationCentavos(
  questionCount: number,
) {
  return (
    PREMIUM_RATES_CENTAVOS.participant +
    Math.ceil(
      Math.max(0, questionCount) *
      PREMIUM_RATES_CENTAVOS.studentQuestionHundredths / 100,
    )
  );
}
