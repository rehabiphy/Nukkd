import { useState } from 'react';
import { api } from './api.js';
import ReasonDialog from './components/ReasonDialog.jsx';
import { KINDS, REMOVE_REASONS, SUSPEND_REASONS } from './labels.js';

// What removing does to each kind, said before the admin confirms.
const REMOVE_EFFECT = {
  posts: 'The post is hidden from everyone at once. You can restore it later from Posts.',
  comments: 'The comment and its replies are deleted for good.',
  listings: 'The listing is deleted for good and taken out of everyone’s Saved.',
  shops: 'The shop, its catalogue and its reviews are deleted for good.',
  activities: 'The activity is deleted for good. People going are told it was taken down.',
  groups: 'The group is deleted for good and every post in it is hidden.',
};

// The remove / suspend / delete-account flows, each behind a reason dialog.
// `onDone(what, result)` runs after the server has done it.
export function useModeration(onDone) {
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const element = dialog ? (
    <ReasonDialog
      {...dialog}
      onClose={close}
      onSubmit={async (reason, typed) => {
        const result = await dialog.action(reason, typed);
        close();
        onDone(dialog.what, result);
      }}
    />
  ) : null;

  return {
    element,
    remove: (kind, item, initialReason = '') =>
      setDialog({
        what: 'remove',
        title: `Remove this ${KINDS[kind].one}?`,
        intro: `${REMOVE_EFFECT[kind]} The owner is notified with your reason, and open reports about it are closed.`,
        confirmLabel: `Remove ${KINDS[kind].one}`,
        reasons: REMOVE_REASONS,
        initialReason,
        action: (reason) => api.remove(kind, item.id, reason),
      }),
    suspend: (user, initialReason = '', reportId = null) =>
      setDialog({
        what: 'suspend',
        title: `Suspend ${user.name}?`,
        intro:
          'They are signed out and cannot sign in again, and everything they posted is hidden from everyone. Nothing is deleted: you can restore the account later.',
        confirmLabel: 'Suspend account',
        reasons: SUSPEND_REASONS,
        initialReason,
        action: (reason) => api.suspend(user.id, reason, reportId),
      }),
    deleteUser: (user) =>
      setDialog({
        what: 'delete_user',
        title: `Delete ${user.name}'s account?`,
        intro:
          'The account and everything it posted (posts, comments, listings, shop, activities, chats and reviews) are deleted for good.',
        confirmLabel: 'Delete account for good',
        reasons: SUSPEND_REASONS,
        typeToConfirm: 'DELETE',
        action: (reason, typed) => api.deleteUser(user.id, reason, typed),
      }),
  };
}
