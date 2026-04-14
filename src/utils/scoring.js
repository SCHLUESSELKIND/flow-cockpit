// Type-adaptive score weights:
// ADHD-I: Check-in matters most (activation), lower energy threshold
// ADHD-HI: Blocks matter most (impulse control through completion), stricter energy
// ADHD-C: Balanced
const TYPE_WEIGHTS = {
  'ADHD-I':  { block: 40, energy: 20, checkin: 40 },
  'ADHD-HI': { block: 50, energy: 25, checkin: 25 },
  'ADHD-C':  { block: 45, energy: 25, checkin: 30 },
};

const ENERGY_THRESHOLDS = {
  'ADHD-I': 1.5,   // lenient — chronic low energy is typical
  'ADHD-HI': 2.5,  // stricter — rewards self-regulation
  'ADHD-C': 2.0,
};

export function calculateDailyScore({ blocks_done, blocks_total, revenue_tasks, energy_avg, checkin_done, blocks, profileType }) {
  const w = TYPE_WEIGHTS[profileType] || TYPE_WEIGHTS['ADHD-C'];
  const energyThreshold = ENERGY_THRESHOLDS[profileType] || ENERGY_THRESHOLDS['ADHD-C'];

  // Block completion: weighted by priority
  let blockScore = 0;
  if (blocks && blocks.length > 0) {
    const pWeights = { high: 1.5, medium: 1.0, low: 0.5 };
    const totalWeight = blocks.reduce((s, b) => s + (pWeights[b.priority] || 1), 0);
    const doneWeight = blocks
      .filter(b => b.status === 'done')
      .reduce((s, b) => s + (pWeights[b.priority] || 1), 0);
    blockScore = totalWeight > 0 ? (doneWeight / totalWeight) * w.block : 0;
  } else if (blocks_total > 0) {
    blockScore = (blocks_done / blocks_total) * w.block;
  }

  // Energy (type-adaptive threshold)
  const energyScore = energy_avg >= energyThreshold ? w.energy : (energy_avg / energyThreshold) * w.energy;

  // Check-in (showing up — critical for ADHD-I activation)
  const checkinScore = checkin_done ? w.checkin : 0;

  return Math.min(100, Math.round(blockScore + energyScore + checkinScore));
}
