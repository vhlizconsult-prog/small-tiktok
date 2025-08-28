const { getPrincipal, requireRole, getStorageClients, newId, BlobSASPermissions, SASProtocol, generateBlobSASQueryParameters } = require('../shared/utils');
module.exports = async function (context, req) {
  const p = getPrincipal(req);
  if (!requireRole(p, 'creator')) {
    context.res = { status: 403, body: 'Creator role required' };
    return;
  }
  const { blobService, credential, videosContainer, thumbsContainer } = getStorageClients();
  const videoId = newId();
  const blobName = `${videoId}.mp4`;
  const thumbBlobName = `${videoId}.jpg`;

  const containerClientV = blobService.getContainerClient(videosContainer);
  const containerClientT = blobService.getContainerClient(thumbsContainer);
  await containerClientV.createIfNotExists();
  await containerClientT.createIfNotExists();

  const start = new Date();
  start.setMinutes(start.getMinutes() - 5);
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + 30);

  const videoSAS = generateBlobSASQueryParameters({
    containerName: videosContainer,
    blobName,
    permissions: BlobSASPermissions.parse('cwp'), // create, write, put
    protocol: SASProtocol.Https,
    startsOn: start,
    expiresOn: expiry,
    contentType: 'video/mp4'
  }, credential).toString();

  const thumbSAS = generateBlobSASQueryParameters({
    containerName: thumbsContainer,
    blobName: thumbBlobName,
    permissions: BlobSASPermissions.parse('cwp'),
    protocol: SASProtocol.Https,
    startsOn: start,
    expiresOn: expiry,
    contentType: 'image/jpeg'
  }, credential).toString();

  const base = blobService.url;
  context.res = {
    headers: { 'Content-Type': 'application/json' },
    body: {
      id: videoId,
      blobName,
      thumbBlobName,
      videoUrl: `${base}/${videosContainer}/${encodeURIComponent(blobName)}?${videoSAS}`,
      thumbUrl: `${base}/${thumbsContainer}/${encodeURIComponent(thumbBlobName)}?${thumbSAS}`
    }
  };
}
