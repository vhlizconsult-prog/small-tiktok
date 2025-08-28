const { getStorageClients, BlobSASPermissions, SASProtocol, generateBlobSASQueryParameters } = require('../shared/utils');
module.exports = async function (context, req) {
  const id = (req.query.id || '').trim();
  if (!id) { context.res = { status: 400, body: 'Missing id' }; return; }
  const { tables, blobService, credential, videosContainer } = getStorageClients();
  const ent = await tables.videos.getEntity('videos', id).catch(()=>null);
  if (!ent) { context.res = { status: 404, body: 'Not found' }; return; }

  const start = new Date(); start.setMinutes(start.getMinutes() - 5);
  const expiry = new Date(); expiry.setMinutes(expiry.getMinutes() + 30);
  const sas = generateBlobSASQueryParameters({
    containerName: videosContainer,
    blobName: ent.blobName,
    permissions: BlobSASPermissions.parse('r'),
    protocol: SASProtocol.Https,
    startsOn: start, expiresOn: expiry
  }, credential).toString();

  context.res = {
    headers: {'Content-Type':'application/json'},
    body: { url: `${blobService.url}/${videosContainer}/${encodeURIComponent(ent.blobName)}?${sas}` }
  };
}
