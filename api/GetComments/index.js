const { getStorageClients } = require('../shared/utils');
module.exports = async function (context, req) {
  const id = (req.query.id || '').trim();
  if (!id) { context.res = { status: 400, body: 'Missing id' }; return; }
  const { tables } = getStorageClients();
  await tables.comments.createTable().catch(()=>{});

  const arr = [];
  const pages = tables.comments.listEntities({ queryOptions: { filter: `PartitionKey eq '${id}'` } }).byPage({ maxPageSize: 50 });
  for await (const page of pages) {
    for (const ent of page) {
      arr.push({
        id: ent.rowKey,
        text: ent.text,
        createdAt: ent.createdAt,
        username: ent.username
      });
    }
  }
  arr.sort((a,b)=> String(a.createdAt).localeCompare(String(b.createdAt)));
  context.res = { headers: {'Content-Type':'application/json'}, body: arr };
}
