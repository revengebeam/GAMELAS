export const IDEAL = {
  2: { a: 70, minA: 55, maxA: 85, d: 2.0 },
  3: { a: 100, minA: 85, maxA: 115, d: 2.6 },
  6: { a: 130, minA: 115, maxA: 155, d: 3.2 },
};

export function buildEvaluationReport(state, weld) {
  const n = Math.max(1, weld.samples);
  const ro = weld.offCount / n,
    rf = weld.fastCount / n,
    rs = weld.slowCount / n;
  const ideal = IDEAL[state.thick],
    f = state.amps / ideal.a;

  // Preserved scoring formulas
  const sPpe = state.ppeScore;
  const sAmp = f >= 0.8 && f <= 1.25 ? 100 : Math.max(35, Math.round(100 - Math.abs(f - 1) * 140));
  const sDia = Math.abs(state.dia - ideal.d) < 0.1 ? 100 : 65;
  const sSpeed = Math.max(0, Math.round(100 - (rf + rs) * 85));
  const sStraight = Math.max(0, Math.round(100 - ro * 125));
  const sSteady = Math.max(25, Math.round(100 - (weld.steadinessSum / n) * 110));

  const finalScore = Math.round(
    sPpe * 0.15 + sAmp * 0.2 + sDia * 0.1 + sSpeed * 0.2 + sStraight * 0.2 + sSteady * 0.15,
  );

  return {
    finalScore,
    bars: [sPpe, sAmp, sDia, sSpeed, sStraight, sSteady],
    stars: finalScore >= 85 ? 3 : finalScore >= 68 ? 2 : 1,
  };
}
