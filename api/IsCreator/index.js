const { getPrincipal } = require('../shared/utils');
module.exports = async function (context, req) {
  const p = getPrincipal(req);
  const ok = p && p.userRoles && p.userRoles.includes('creator');
  context.res = { headers: {'Content-Type':'application/json'}, body: { isCreator: !!ok, roles: p?.userRoles || [] } };
}
