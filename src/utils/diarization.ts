import { SPEAKER_PALETTE } from '../constants';
import type { SpeakerProfile, SpeakerSample, TranscriptSegment } from '../types';

export type SpeakerCountTarget = 'auto' | 1 | 2 | 3 | 4 | 5 | 6;

function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm < 1e-12) return vec.slice();
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(-1, Math.min(1, dot));
}

function averageVectors(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const dim = vectors[0].length;
  const sum = new Array<number>(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) {
      sum[i] += v[i];
    }
  }
  return normalizeVector(sum);
}

interface ClusterNode {
  memberIndices: number[]; // indices into validItems
  centroid: number[];
}

export interface ClusteringResult {
  segments: TranscriptSegment[];
  speakers: SpeakerProfile[];
}

/**
 * Performs Agglomerative Hierarchical Clustering (average/centroid linkage on cosine distance)
 * over segment speaker embeddings, smoothly handles short utterances, and picks the
 * clearest voice sample clips for each detected speaker so the user can listen and rename them.
 */
export function clusterSpeakers(
  rawSegments: TranscriptSegment[],
  targetSpeakers: SpeakerCountTarget = 'auto',
  previousNames: Record<string, string> = {}
): ClusteringResult {
  if (rawSegments.length === 0) {
    return { segments: [], speakers: [] };
  }

  // Collect segments that have valid embeddings
  const validItems: Array<{ segIndex: number; vec: number[] }> = [];
  rawSegments.forEach((seg, idx) => {
    if (seg.embedding && seg.embedding.length > 0) {
      validItems.push({ segIndex: idx, vec: normalizeVector(seg.embedding) });
    }
  });

  // Fallback if diarization wasn't run or no embeddings exist
  if (validItems.length === 0 || targetSpeakers === 1) {
    const speakerId = 'speaker_0';
    const assigned = rawSegments.map((s) => ({ ...s, speakerId }));
    const speakers = buildSpeakerProfiles(assigned, new Map([[speakerId, []]]), previousNames);
    return { segments: assigned, speakers };
  }

  // Limit clustering items to <= 350 representative segments for instantaneous speed on 2h webinars,
  // then assign remaining segments to nearest cluster centroid.
  const MAX_CLUSTER_ITEMS = 320;
  let coreItems = validItems;
  if (validItems.length > MAX_CLUSTER_ITEMS) {
    const stride = validItems.length / MAX_CLUSTER_ITEMS;
    coreItems = [];
    for (let i = 0; i < MAX_CLUSTER_ITEMS; i++) {
      coreItems.push(validItems[Math.floor(i * stride)]);
    }
  }

  const n = coreItems.length;

  // Quick single-speaker check in auto mode:
  // If the 20th percentile of pairwise cosine similarities is very high (> 0.78),
  // it's almost certainly a solo voice note.
  if (targetSpeakers === 'auto' && n >= 3) {
    const sampleSims: number[] = [];
    const step = Math.max(1, Math.floor(n / 30));
    for (let i = 0; i < n; i += step) {
      for (let j = i + step; j < n; j += step) {
        sampleSims.push(cosineSimilarity(coreItems[i].vec, coreItems[j].vec));
      }
    }
    sampleSims.sort((a, b) => a - b);
    const p15 = sampleSims[Math.floor(sampleSims.length * 0.15)] ?? 1;
    if (p15 > 0.79) {
      const speakerId = 'speaker_0';
      const assigned = rawSegments.map((s) => ({ ...s, speakerId }));
      const speakers = buildSpeakerProfiles(
        assigned,
        new Map([[speakerId, averageVectors(validItems.map((x) => x.vec))]]),
        previousNames
      );
      return { segments: assigned, speakers };
    }
  }

  // Initialize one cluster per core item
  const clusters: ClusterNode[] = coreItems.map((item, idx) => ({
    memberIndices: [idx],
    centroid: item.vec,
  }));

  // WavLM-base-plus-sv cosine distance threshold:
  // Same speaker typically has similarity 0.76..0.96 (distance 0.04..0.24)
  // Different speakers typically have similarity 0.30..0.68 (distance 0.32..0.70)
  const AUTO_MERGE_MAX_DISTANCE = 0.285;
  const maxSpeakers = targetSpeakers === 'auto' ? 6 : targetSpeakers;
  const minSpeakers = targetSpeakers === 'auto' ? 1 : targetSpeakers;

  while (clusters.length > minSpeakers) {
    let bestI = -1;
    let bestJ = -1;
    let bestDist = Infinity;

    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const dist = 1 - cosineSimilarity(clusters[i].centroid, clusters[j].centroid);
        if (dist < bestDist) {
          bestDist = dist;
          bestI = i;
          bestJ = j;
        }
      }
    }

    if (bestI === -1 || bestJ === -1) break;

    // In auto mode, stop merging once closest pair is further than threshold AND within maxSpeakers
    if (
      targetSpeakers === 'auto' &&
      clusters.length <= maxSpeakers &&
      bestDist > AUTO_MERGE_MAX_DISTANCE
    ) {
      break;
    }

    // Merge bestJ into bestI
    const mergedMembers = [
      ...clusters[bestI].memberIndices,
      ...clusters[bestJ].memberIndices,
    ];
    const mergedCentroid = averageVectors(
      mergedMembers.map((idx) => coreItems[idx].vec)
    );
    clusters[bestI] = {
      memberIndices: mergedMembers,
      centroid: mergedCentroid,
    };
    clusters.splice(bestJ, 1);
  }

  // Prune tiny noisy singleton clusters in auto mode (if a cluster has < 2% segments and > 2 clusters)
  if (targetSpeakers === 'auto' && clusters.length > 2) {
    const minSize = Math.max(2, Math.floor(n * 0.03));
    const major = clusters.filter((c) => c.memberIndices.length >= minSize);
    if (major.length >= 1 && major.length < clusters.length) {
      clusters.length = 0;
      clusters.push(...major);
    }
  }

  // Assign EVERY segment with an embedding to its nearest cluster centroid
  const segCluster = new Array<number>(rawSegments.length).fill(-1);
  for (const item of validItems) {
    let bestC = 0;
    let bestSim = -Infinity;
    for (let c = 0; c < clusters.length; c++) {
      const sim = cosineSimilarity(item.vec, clusters[c].centroid);
      if (sim > bestSim) {
        bestSim = sim;
        bestC = c;
      }
    }
    segCluster[item.segIndex] = bestC;
  }

  // Fill segments without embeddings from nearest temporal neighbor
  for (let i = 0; i < segCluster.length; i++) {
    if (segCluster[i] !== -1) continue;
    let found = 0;
    for (let offset = 1; offset < segCluster.length; offset++) {
      if (i - offset >= 0 && segCluster[i - offset] !== -1) {
        found = segCluster[i - offset];
        break;
      }
      if (i + offset < segCluster.length && segCluster[i + offset] !== -1) {
        found = segCluster[i + offset];
        break;
      }
    }
    segCluster[i] = found;
  }

  // Light temporal smoothing for ultra-short isolated blips (< 1.1s) sandwiched by same speaker
  for (let i = 1; i < segCluster.length - 1; i++) {
    const dur = rawSegments[i].end - rawSegments[i].start;
    if (
      dur < 1.1 &&
      segCluster[i - 1] === segCluster[i + 1] &&
      segCluster[i] !== segCluster[i - 1]
    ) {
      segCluster[i] = segCluster[i - 1];
    }
  }

  // Order cluster IDs chronologically by first appearance (Voz 1 = first person who speaks)
  const clusterOrderMap = new Map<number, string>();
  const centroidBySpeakerId = new Map<string, number[]>();
  let nextIdx = 0;

  for (let i = 0; i < segCluster.length; i++) {
    const c = segCluster[i];
    if (!clusterOrderMap.has(c)) {
      const id = `speaker_${nextIdx}`;
      clusterOrderMap.set(c, id);
      centroidBySpeakerId.set(id, clusters[c]?.centroid ?? []);
      nextIdx++;
    }
  }

  const assignedSegments: TranscriptSegment[] = rawSegments.map((seg, i) => ({
    ...seg,
    speakerId: clusterOrderMap.get(segCluster[i]) ?? 'speaker_0',
  }));

  const speakers = buildSpeakerProfiles(
    assignedSegments,
    centroidBySpeakerId,
    previousNames
  );

  return { segments: assignedSegments, speakers };
}

/**
 * Builds rich SpeakerProfile cards including top representative audio/text samples
 * so the user can listen to each voice and assign real names effortlessly.
 */
export function buildSpeakerProfiles(
  segments: TranscriptSegment[],
  centroids: Map<string, number[]> = new Map(),
  previousNames: Record<string, string> = {}
): SpeakerProfile[] {
  const bySpeaker = new Map<string, TranscriptSegment[]>();

  for (const seg of segments) {
    const id = seg.speakerId ?? 'speaker_0';
    const list = bySpeaker.get(id);
    if (list) list.push(seg);
    else bySpeaker.set(id, [seg]);
  }

  const orderedIds = Array.from(bySpeaker.keys()).sort((a, b) => {
    const na = Number(a.replace('speaker_', ''));
    const nb = Number(b.replace('speaker_', ''));
    return (Number.isNaN(na) ? 0 : na) - (Number.isNaN(nb) ? 0 : nb);
  });

  return orderedIds.map((id, idx) => {
    const list = bySpeaker.get(id) ?? [];
    const palette = SPEAKER_PALETTE[idx % SPEAKER_PALETTE.length];
    const centroid = centroids.get(id) ?? [];

    let totalDuration = 0;
    const scoredSamples: SpeakerSample[] = [];

    for (const seg of list) {
      const dur = Math.max(0.2, seg.end - seg.start);
      totalDuration += dur;

      // Score sample quality: sweet spot 2.5s..7.0s, plenty of readable text, close to voice centroid
      const durationScore =
        dur >= 2.2 && dur <= 7.5
          ? 1.0
          : dur < 2.2
            ? Math.max(0.2, dur / 2.2)
            : Math.max(0.45, 7.5 / dur);

      const textScore = Math.min(1, seg.text.trim().length / 45);
      let centroidScore = 0.8;
      if (centroid.length > 0 && seg.embedding && seg.embedding.length > 0) {
        centroidScore = Math.max(
          0.1,
          cosineSimilarity(normalizeVector(seg.embedding), centroid)
        );
      }

      const score = durationScore * 0.45 + textScore * 0.2 + centroidScore * 0.35;
      scoredSamples.push({
        segmentId: seg.id,
        start: seg.start,
        end: Math.min(seg.end, seg.start + 7.5), // Cap sample clip to 7.5s for snappy listening
        text: seg.text.trim(),
        score,
      });
    }

    scoredSamples.sort((a, b) => b.score - a.score);

    // Pick up to 6 diverse samples (spread across timeline if possible)
    const picked: SpeakerSample[] = [];
    for (const candidate of scoredSamples) {
      if (picked.length >= 6) break;
      const tooClose = picked.some((p) => Math.abs(p.start - candidate.start) < 8);
      if (!tooClose || picked.length < 2) {
        picked.push(candidate);
      }
    }

    return {
      id,
      defaultLabel: `Voz ${idx + 1}`,
      customName: previousNames[id] ?? '',
      color: palette.bg,
      textColor: palette.text,
      segmentCount: list.length,
      totalDuration,
      samples: picked.length > 0 ? picked : scoredSamples.slice(0, 3),
    };
  });
}
