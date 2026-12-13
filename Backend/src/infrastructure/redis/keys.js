export const REDIS_KEYS = {
  presenceWorkspace: (workspaceId) => `cm:presence:ws:${workspaceId}`,
  collabDocChannel: (fileId) => `cm:collab:doc:${fileId}`,
  collabAwarenessChannel: (fileId) => `cm:collab:aware:${fileId}`,
  compactionLock: (fileId) => `cm:lock:compact:${fileId}`,
  rateLimit: (bucket, key) => `cm:rl:${bucket}:${key}`,
  aiConcurrencyUser: (userId) => `cm:ai:conc:u:${userId}`,
  aiConcurrencyGlobal: () => `cm:ai:conc:global`,
  cacheWorkspace: (workspaceId) => `cm:cache:ws:${workspaceId}`,
  cacheFiles: (workspaceId) => `cm:cache:files:${workspaceId}`,
  cacheMembership: (workspaceId, userId) => `cm:cache:member:${workspaceId}:${userId}`,
  exportArtifact: (jobId) => `cm:export:meta:${jobId}`,
};

export const REDIS_TTLS = {
  PRESENCE_SECONDS: 45,
  CACHE_WORKSPACE_SECONDS: 60,
  CACHE_FILES_SECONDS: 60,
  CACHE_MEMBERSHIP_SECONDS: 30,
  AI_CONCURRENCY_SECONDS: 120,
  COMPACTION_LOCK_MS: 30_000,
  EXPORT_ARTIFACT_SECONDS: 600,
};
