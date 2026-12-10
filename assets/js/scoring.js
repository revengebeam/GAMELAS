export const IDEAL = {
  2: { a: 70, minA: 55, maxA: 85, d: 2.0 },
  3: { a: 100, minA: 85, maxA: 115, d: 2.6 },
  6: { a: 130, minA: 115, maxA: 155, d: 3.2 },
};

export function getAmpereGuidance(thick, dia, amps) {
  const ideal = IDEAL[thick] || IDEAL[3];
  const f = amps / ideal.a;
  const diaMatch = Math.abs(dia - ideal.d) < 0.1;

  let status = 'safe';
  let statusText = 'Aman · Busur stabil & penetrasi pas';
  if (amps < ideal.minA) {
    status = f < 0.8 ? 'danger-low' : 'warn-low';
    statusText =
      f < 0.8
        ? 'Terlalu rendah · Elektroda rawan lengket & penetrasi dangkal'
        : 'Agak rendah · Naikkan sedikit ke ' + ideal.minA + '–' + ideal.maxA + ' A';
  } else if (amps > ideal.maxA) {
    status = f > 1.25 ? 'danger-high' : 'warn-high';
    statusText =
      f > 1.25
        ? 'Terlalu tinggi · Rawan spatter berlebih, undercut & tembus'
        : 'Agak tinggi · Turunkan ke ' + ideal.minA + '–' + ideal.maxA + ' A';
  }

  return {
    minA: ideal.minA,
    maxA: ideal.maxA,
    idealA: ideal.a,
    idealD: ideal.d,
    diaMatch,
    diaText: diaMatch
      ? '✓ Elektroda Ø ' + ideal.d + ' mm cocok untuk plat ' + thick + ' mm'
      : 'Disarankan E6013 Ø ' + ideal.d + ' mm untuk plat ' + thick + ' mm',
    status,
    statusText,
  };
}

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

export function buildWeldDiagnosis(state, weld) {
  const ideal = IDEAL[state.thick] || IDEAL[3];
  const n = Math.max(1, weld.samples);
  const notes = [];
  if (state.amps > ideal.maxA) {
    notes.push('Arus berlebih memicu percikan (spatter) & tepi cekung (undercut).');
  } else if (state.amps < ideal.minA) {
    notes.push('Arus kurang kuat membuat rigi menumpuk tebal & penetrasi dangkal.');
  } else {
    notes.push('Penetrasi & lebar rigi seimbang dengan arus aman.');
  }

  if (weld.offCount / n > 0.22) {
    notes.push('Alur rigi sempat keluar dari garis sambungan tengah.');
  } else {
    notes.push('Kelurusan sisik las terjaga rapi di sepanjang kampuh.');
  }

  if (weld.fastCount / n > 0.28) {
    notes.push('Gerakan terlalu cepat membuat jarak antar sisik agak renggang.');
  } else if (weld.slowCount / n > 0.28) {
    notes.push('Gerakan lambat membuat penumpukan logam las melebar.');
  }
  return notes;
}
