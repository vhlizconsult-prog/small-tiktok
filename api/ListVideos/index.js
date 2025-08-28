const { getStorageClients, BlobSASPermissions, SASProtocol, generateBlobSASQueryParameters } = require('../shared/utils');
module.exports = async function (context, req) {
  const { tables, blobService, credential, thumbsContainer } = getStorageClients();
  await tables.videos.createTable().catch(()=>{});

  const q = (req.query.q || '').toLowerCase();
  const pages = tables.videos.listEntities({ queryOptions: { filter: `PartitionKey eq 'videos'` } }).byPage({ maxPageSize: 100 });
  const items = [];
  for await (const page of pages) {
    for (const ent of page) {
      const title = String(ent.title || '');
      const genre = String(ent.genre || '');
      if (q && !(title.toLowerCase().includes(q) || genre.toLowerCase().includes(q))) continue;

      // SAS for thumbnail (read-only, short TTL)
      const start = new Date(); start.setMinutes(start.getMinutes() - 5);
      const expiry = new Date(); expiry.setMinutes(expiry.getMinutes() + 30);
      const thumbSAS = generateBlobSASQueryParameters({
        containerName: thumbsContainer,
        blobName: ent.thumbBlobName,
        permissions: BlobSASPermissions.parse('r'),
        protocol: SASProtocol.Https,
        startsOn: start, expiresOn: expiry
      }, credential).toString();

      items.push({
        id: ent.rowKey,
        title: ent.title,
        publisher: ent.publisher,
        producer: ent.producer,
        genre: ent.genre,
        ageRating: ent.ageRating,
        createdAt: ent.createdAt,
        thumbUrl: `${blobService.url}/${thumbsContainer}/${encodeURIComponent(ent.thumbBlobName)}?${thumbSAS}`
      });
    }
  }
  items.sort((a,b)=> String(b.createdAt).localeCompare(String(a.createdAt)));
  context.res = { headers: {'Content-Type':'application/json'}, body: items };
}
