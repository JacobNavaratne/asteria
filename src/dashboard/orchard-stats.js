import fs from 'node:fs';
import os from 'node:os';

/**
 * Runtime stats for the admin panel, mirroring xmas-notes' Orchard tab.
 *
 * Everything here is best effort: cgroup files give live container memory and
 * CPU use, process/host values cover the rest, and Orchard Postgres answers
 * the database size and latency. When a value cannot be read it falls back to
 * something sane instead of breaking the admin endpoint.
 */
function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    return '';
  }
}

let cpuBase = null;

export async function buildOrchardStats({ startedAt = Date.now(), requestCount = 0, databaseStats = null } = {}) {
  let memBytes = 0;
  let memMax = 0;
  const memCurrent = readTextFile('/sys/fs/cgroup/memory.current');
  const memLimit = readTextFile('/sys/fs/cgroup/memory.max');
  if (memCurrent) {
    memBytes = Number(memCurrent) || 0;
  }
  if (memLimit && memLimit !== 'max') {
    memMax = Number(memLimit) || 0;
  }
  if (!memBytes) {
    memBytes = process.memoryUsage().rss;
  }
  if (!memMax) {
    memMax =
      Number(process.env.ASTERIA_MEMORY_LIMIT_BYTES || process.env.ORBIT_MEMORY_LIMIT_BYTES) || 768 * 1024 * 1024;
  }

  let cpuPct = 0;
  let cpuMilli = null;
  const cpuStat = readTextFile('/sys/fs/cgroup/cpu.stat');
  const usageLine = cpuStat.split('\n').find((line) => line.startsWith('usage_usec '));
  if (usageLine) {
    const usage = Number(usageLine.split(' ')[1]) || 0;
    const now = Date.now();
    if (!cpuBase) {
      cpuBase = { usage, at: now };
    }
    const deltaUsage = usage - cpuBase.usage;
    const deltaMs = (now - cpuBase.at) * 1000;
    if (deltaMs > 0) {
      cpuPct = (deltaUsage / deltaMs) * 100;
      cpuMilli = Math.round(deltaUsage / (now - cpuBase.at) / 1000);
    }
    if (now - cpuBase.at > 60_000) {
      cpuBase = { usage, at: now };
    }
  }

  let database = null;
  if (typeof databaseStats === 'function') {
    try {
      database = await databaseStats();
    } catch {
      database = null;
    }
  }
  const dbBytes = Number(database?.sizeBytes) || 0;
  return {
    status: 'Running',
    deployment: process.env.ORCHARD_DEPLOYMENT_NAME || 'asteria',
    buildTag: process.env.ASTERIA_BUILD_TAG || process.env.ORBIT_BUILD_TAG || process.env.BUILD_TAG || 'orchard',
    pod: os.hostname(),
    node: process.version,
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    memoryMB: Math.round(memBytes / 1048576),
    memoryLimitMB: Math.round(memMax / 1048576),
    memoryPct: Math.round((memBytes / memMax) * 100),
    cpuPct: Math.round(cpuPct * 10) / 10,
    cpuMilli,
    cpuRequestMilli: Number(process.env.ASTERIA_CPU_REQUEST_MILLI || process.env.ORBIT_CPU_REQUEST_MILLI) || 500,
    dbConnected: Boolean(database),
    dbSizeMB: dbBytes ? Math.round((dbBytes / 1048576) * 10) / 10 : 0,
    dbLatencyMs: Number(database?.latencyMs) || 0,
    requestsSinceStart: requestCount,
    postgres: Boolean(process.env.DATABASE_URL),
  };
}
