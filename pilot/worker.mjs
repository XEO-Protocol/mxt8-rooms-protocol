import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { eraseOwner, installGallery, publicOwners, setupRegistry } from '../runtime/registry.mjs';
import { handlePlaces } from '../runtime/http.mjs';

export class PlacesDirectory extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    this.db = {
      rows: (query, ...args) => sql.exec(query, ...args).toArray(),
      run: (query, ...args) => sql.exec(query, ...args),
      atomic: (fn) => ctx.storage.transactionSync(fn),
    };
    ctx.blockConcurrencyWhile(async () => {
      setupRegistry(this.db);
      if (env.RILEYS_PILOT === '1') await installGallery(this.db);
    });
  }
  async owners(url) {
    return publicOwners(this.db, url, Date.now());
  }
  async eraseAccount(owner) {
    await eraseOwner(this.db, owner);
  }
  async handle(request, actor, allowed = []) {
    return handlePlaces(request, { db: this.db, actor, allowed });
  }
}

export default class PlacesService extends WorkerEntrypoint {
  fetch() {
    return new Response('Private service', { status: 404 });
  }
  async owners(url) {
    return this.env.PLACES_DIRECTORY.getByName('v1').owners(url);
  }
  async eraseAccount(owner) {
    await this.env.PLACES_DIRECTORY.getByName('v1').eraseAccount(owner);
  }
  async handle(request, actor, allowed = []) {
    return this.env.PLACES_DIRECTORY.getByName('v1').handle(request, actor, allowed);
  }
}
