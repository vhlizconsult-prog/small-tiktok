const { getPrincipal, requireRole, getStorageClients, nowIso } = require('../shared/utils');
module.exports = async function (context, req) {
  const p = getPrincipal(req);
  if (!requireRole(p, 'creator')) {
    context.res = { status: 403, body: 'Creator role required' }; return;
  }
  const body = req.body || {};
  const required = ['blobName', 'thumbBlobName', 'title', 'publisher', 'producer', 'genre', 'ageRating'];
  for (const key of required) {
    if (!body[key]) { context.res = { status: 400, body: `Missing field: ${key}` }; return; }
  }

  const { tables } = getStorageClients();
  await tables.videos.createTable().catch(()=>{});

  const id = body.blobName.replace(/\.mp4$/i, '');
  const entity = {
    partitionKey: 'videos',
    rowKey: id,
    title: body.title, publisher: body.publisher, producer: body.producer,
    genre: body.genre, ageRating: body.ageRating,
    blobName: body.blobName, thumbBlobName: body.thumbBlobName,
    createdAt: nowIso(), uploaderId: getSafe(p.userId), uploaderName: p.userDetails || ''
  };
  await tables.videos.upsertEntity(entity, 'Merge');
  context.res = { status: 200, body: { id } };
}

function getSafe(x){ return typeof x === 'string' ? x.slice(0,128) : '' }
