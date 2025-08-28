const { getPrincipal, isAuthenticated, getStorageClients, newId, nowIso } = require('../shared/utils');
module.exports = async function (context, req) {
  const p = getPrincipal(req);
  if (!isAuthenticated(p)) { context.res = { status: 401, body: 'Login required' }; return; }
  const body = req.body || {};
  const id = (body.id || '').trim();
  const text = String(body.text || '').trim();
  let rating = parseInt(body.rating || '0', 10);
  if (!id || !text) { context.res = { status: 400, body: 'Missing id or text' }; return; }
  if (rating && (rating < 1 || rating > 5)) rating = 0;

  const { tables } = getStorageClients();
  await tables.comments.createTable().catch(()=>{});
  await tables.ratings.createTable().catch(()=>{});

  const commentId = newId();
  await tables.comments.upsertEntity({
    partitionKey: id,
    rowKey: commentId,
    text,
    createdAt: nowIso(),
    userId: p.userId || '',
    username: p.userDetails || ''
  });

  if (rating) {
    await tables.ratings.upsertEntity({
      partitionKey: id,
      rowKey: p.userId || 'user',
      rating: rating
    }, 'Merge');
  }
  context.res = { status: 200, body: { ok: true } };
}
