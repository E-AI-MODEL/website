/** Remove only model URLs from the approved Productscan manifest. */
export async function clearApprovedModel(cache, manifest, modelId) {
  if (!Object.hasOwn(manifest, modelId)) throw new Error('Onbekend Productscan-model');
  const model = manifest[modelId];
  if (!Array.isArray(model.urls) || !model.urls.length) throw new Error('Geen vastgelegde modelbestanden');
  const urls=[...new Set(model.urls)];
  for (const raw of urls) {
    const url=new URL(raw);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.hash)
      throw new Error('Ongeldige model-URL in de manifest');
  }
  for (const url of urls) await cache.delete(url);
}
