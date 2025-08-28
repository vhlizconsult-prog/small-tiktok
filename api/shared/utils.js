const { TableClient } = require('@azure/data-tables');
const { BlobServiceClient, StorageSharedKeyCredential, generateBlobSASQueryParameters, BlobSASPermissions, SASProtocol } = require('@azure/storage-blob');
const { v4: uuidv4 } = require('uuid');

function getPrincipal(req) {
  const header = req.headers['x-ms-client-principal'];
  if (!header) return null;
  try {
    const json = Buffer.from(header, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}
function requireRole(principal, role) {
  return principal && Array.isArray(principal.userRoles) && principal.userRoles.includes(role);
}
function isAuthenticated(principal) {
  return principal && principal.userId && principal.userRoles && principal.userRoles.includes('authenticated');
}

function env(name, fallback) {
  const v = process.env[name];
  if (v) return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing env: ${name}`);
}

function getStorageClients() {
  const accountName = env('STORAGE_ACCOUNT_NAME');
  const accountKey = env('STORAGE_ACCOUNT_KEY');
  const conn = env('STORAGE_CONN');
  const videos = env('VIDEOS_CONTAINER', 'videos');
  const thumbs = env('THUMBS_CONTAINER', 'thumbs');
  const credential = new StorageSharedKeyCredential(accountName, accountKey);
  const blobService = new BlobServiceClient(`https://${accountName}.blob.core.windows.net`, credential);

  const tables = {
    videos: TableClient.fromConnectionString(conn, 'Videos'),
    comments: TableClient.fromConnectionString(conn, 'Comments'),
    ratings: TableClient.fromConnectionString(conn, 'Ratings'),
  };
  return { blobService, credential, videosContainer: videos, thumbsContainer: thumbs, tables };
}

function newId() {
  return uuidv4();
}

function nowIso() {
  return new Date().toISOString();
}

module.exports = {
  getPrincipal, requireRole, isAuthenticated, env, getStorageClients, newId, nowIso,
  BlobSASPermissions, SASProtocol, generateBlobSASQueryParameters
};
