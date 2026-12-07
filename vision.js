export function interpolateBoardPoint(corners, u, v) {
  if (!Array.isArray(corners) || corners.length !== 4) {
    throw new TypeError("Board calibration needs four corners.");
  }
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const topWeight = 1 - v;
  const leftWeight = 1 - u;
  return {
    x: topLeft.x * leftWeight * topWeight +
      topRight.x * u * topWeight +
      bottomRight.x * u * v +
      bottomLeft.x * leftWeight * v,
    y: topLeft.y * leftWeight * topWeight +
      topRight.y * u * topWeight +
      bottomRight.y * u * v +
      bottomLeft.y * leftWeight * v
  };
}

function median(values) {
  const sorted = values.slice().sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function findChangedSquares(previous, current) {
  if (!Array.isArray(previous) || !Array.isArray(current) ||
      previous.length !== 64 || current.length !== 64) {
    throw new TypeError("Board frames must contain 64 square samples.");
  }

  const measurements = previous.map((before, square) => {
    const after = current[square];
    if (!before || !after || before.length === 0 || before.length !== after.length || before.length % 3 !== 0) {
      throw new TypeError("Board frame samples are incomplete.");
    }
    let totalDifference = 0;
    let changedPixels = 0;
    const pixelCount = before.length / 3;
    for (let offset = 0; offset < before.length; offset += 3) {
      const difference = (
        Math.abs(before[offset] - after[offset]) +
        Math.abs(before[offset + 1] - after[offset + 1]) +
        Math.abs(before[offset + 2] - after[offset + 2])
      ) / 3;
      totalDifference += difference;
      if (difference >= 28) changedPixels++;
    }
    return {
      square,
      meanDifference: totalDifference / pixelCount,
      changedFraction: changedPixels / pixelCount
    };
  });

  const ambientDifference = median(measurements.map(measurement => measurement.meanDifference));
  const minimumMeanDifference = Math.max(7, ambientDifference * 1.8 + 2);
  return measurements
    .filter(measurement =>
      measurement.changedFraction >= 0.08 &&
      measurement.meanDifference >= minimumMeanDifference
    )
    .map(measurement => measurement.square);
}

export function expectedChangedSquares(move, position) {
  const squares = [move.from, move.to];
  if (move.enPassant) squares.push(move.to + (position.turn === "w" ? -8 : 8));
  if (move.castle) {
    const rank = position.turn === "w" ? 0 : 7;
    squares.push(rank * 8 + (move.castle === "K" ? 7 : 0));
    squares.push(rank * 8 + (move.castle === "K" ? 5 : 3));
  }
  return [...new Set(squares)].sort((left, right) => left - right);
}

export function matchChangedSquares(changedSquares, moves, position, maxExtraChanges = 1) {
  const observed = new Set(changedSquares);
  return moves.map(move => {
    const expected = expectedChangedSquares(move, position);
    const missing = expected.filter(square => !observed.has(square));
    const extraChanges = [...observed].filter(square => !expected.includes(square)).length;
    return { move, expected, missingCount: missing.length, extraChanges };
  }).filter(candidate =>
    candidate.missingCount === 0 &&
    candidate.extraChanges <= maxExtraChanges
  ).sort((left, right) => left.extraChanges - right.extraChanges);
}
