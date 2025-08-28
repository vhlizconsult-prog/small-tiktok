const { getPrincipal, isAuthenticated, getStorageClients } = require('../shared/utils');
module.exports = async function (context, req) {
  const p = getPrincipal(req);
  if (!isAuthenticated(p)) { context.res = { status: 401, body: 'Login required' }; return; }
  const body = req.body || {};
  const id = (body.id || '').trim();
  let rating = parseInt(body.rating || '0', 10);
  if (!id || !(rating>=1 && rating<=5)) { context.res = { status: 400, body: 'Bad input' }; return; }
  const { tables } = getStorageClients();
  await tables.ratings.createTable().catch(()=>{});
  await tables.ratings.upsertEntity({
    partitionKey: id, rowKey: p.userId || 'user', rating: rating
  }, 'Merge');
  context.res = { status: 200, body: { ok: true } };
}
