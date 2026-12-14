// Repositories over the API (api/apiClient.js) and the client cache
// (data/store.js). Selectors take the cached state and return synchronously;
// `load*` functions fetch from the server into the cache; changes are async,
// update the cache with the server's answer, and throw an error whose
// `message` is ready to show. Screens never touch the API or the store directly.
import { activitiesRepository } from './activitiesRepository';
import { connectionsRepository } from './connectionsRepository';
import { inboxRepository } from './inboxRepository';
import { moderationRepository, notificationsRepository, savedRepository, searchRepository } from './miscRepositories';
import { profileRepository } from './profileRepository';
import { getState } from '../store';

export { profileRepository } from './profileRepository';
export { listingsRepository } from './listingsRepository';
export { MAX_REVIEW_PHOTOS, MAX_SHOP_PHOTOS, shopsRepository } from './shopsRepository';
export { communityRepository } from './communityRepository';
export { activitiesRepository } from './activitiesRepository';
export { connectionsRepository } from './connectionsRepository';
export { inviteMessage, referralsRepository } from './referralsRepository';
export { inboxRepository } from './inboxRepository';
export {
  notificationsRepository,
  savedRepository,
  moderationRepository,
  searchRepository,
  SEARCH_MODULES,
  SAVED_KINDS,
} from './miscRepositories';

// Everything the app needs right after sign-in: badges, Saved, blocked and
// hidden people, recent searches. Each part fails on its own, quietly; the
// screens that show them load again and report problems.
export const bootstrapSession = async () => {
  const signedIn = profileRepository.isSignedIn(getState());
  const tasks = [profileRepository.loadLocalities()];
  if (signedIn) {
    tasks.push(
      inboxRepository.loadUnreadCount(),
      notificationsRepository.loadUnreadCount(),
      savedRepository.loadAll(),
      moderationRepository.loadBlocked(),
      connectionsRepository.loadHidden(),
      connectionsRepository.loadList(),
      searchRepository.loadRecent(),
      activitiesRepository.loadMine(),
    );
  }
  await Promise.allSettled(tasks);
};
