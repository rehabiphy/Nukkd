import { api } from '../../api/apiClient';
import { upsert, withEntities } from '../cache';
import { getState, setState } from '../store';

const otherMemberId = (state, conversation) =>
  conversation.otherUserId || conversation.memberIds?.find((id) => id !== state.currentUserId);

const messagesFor = (state, conversationId) =>
  state.messages.filter((m) => m.conversationId === conversationId).sort((a, b) => a.createdAt - b.createdAt);

// The server's count from the inbox list, or the unread messages loaded on
// this device (e.g. a reply that arrived while the chat was open).
const unreadCount = (state, conversationId) => {
  const conversation = state.conversations.find((c) => c.id === conversationId);
  const cached = state.messages.filter(
    (m) => m.conversationId === conversationId && m.senderId !== state.currentUserId && !m.readAt,
  ).length;
  return Math.max(conversation?.unread || 0, cached);
};

const patchConversation = (state, id, patch) => ({
  ...state,
  conversations: state.conversations.map((c) => (c.id === id ? { ...c, ...patch } : c)),
});

const visibleConversations = (state) =>
  state.conversations
    .filter((c) => !state.blockedUserIds.includes(otherMemberId(state, c)))
    .map((c) => {
      const messages = messagesFor(state, c.id);
      const lastMessage = messages[messages.length - 1] || c.lastMessage || null;
      return {
        ...c,
        lastMessage,
        unread: unreadCount(state, c.id),
        lastActivityAt: Math.max(lastMessage?.createdAt || 0, c.lastActivityAt || c.createdAt || 0),
      };
    })
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt);

export const inboxRepository = {
  otherMemberId,
  messages: messagesFor,
  unreadCount,

  // Conversations with blocked people are hidden. Newest activity first.
  conversations: visibleConversations,

  // The header badge, as the server last counted it.
  unreadTotal: (state) => state.unread.messages,

  getConversation: (state, id) => state.conversations.find((c) => c.id === id) || null,

  loadConversations: async () => {
    const { items, unreadTotal } = await api.get('/conversations');
    setState((s) => ({ ...withEntities(s, 'conversations', items), unread: { ...s.unread, messages: unreadTotal } }));
    return items;
  },

  loadUnreadCount: async () => {
    const { unreadTotal } = await api.get('/conversations/unread-count');
    setState((s) => ({ ...s, unread: { ...s.unread, messages: unreadTotal } }));
    return unreadTotal;
  },

  loadConversation: async (id) => {
    const conversation = await api.get(`/conversations/${id}`);
    saveConversation(conversation);
    return conversation;
  },

  loadMessages: async (conversationId) => {
    const { items } = await api.get(`/conversations/${conversationId}/messages`, { limit: 50 });
    setState((s) => ({ ...s, messages: upsert(s.messages, items) }));
    return items;
  },

  // Opens the existing chat with this person, or starts one. Returns its id.
  startConversation: async (userId, context = null) => {
    const conversation = await api.post('/conversations', { userId, ...(context ? { context } : {}) });
    saveConversation(conversation);
    return conversation.id;
  },

  sendMessage: async (conversationId, text) => {
    const trimmed = text.trim();
    if (!trimmed) {
      return null;
    }
    const message = await api.post(`/conversations/${conversationId}/messages`, { text: trimmed });
    setState((s) =>
      patchConversation({ ...s, messages: upsert(s.messages, [message]) }, conversationId, {
        lastMessage: message,
        lastActivityAt: message.createdAt,
      }),
    );
    return message;
  },

  // Marks the other person's messages read. Quiet: a failure only means the
  // badge stays until the next refresh.
  markRead: async (conversationId) => {
    const state = getState();
    const unread = unreadCount(state, conversationId);
    if (unread === 0) {
      return;
    }
    const now = Date.now();
    setState((s) =>
      patchConversation(
        {
          ...s,
          unread: { ...s.unread, messages: Math.max(0, s.unread.messages - unread) },
          messages: s.messages.map((m) =>
            m.conversationId === conversationId && m.senderId !== s.currentUserId && !m.readAt ? { ...m, readAt: now } : m,
          ),
        },
        conversationId,
        { unread: 0 },
      ),
    );
    try {
      await api.post(`/conversations/${conversationId}/read`);
    } catch (error) {
      // Left for the next refresh.
    }
  },
};

function saveConversation(conversation) {
  setState((s) => withEntities(s, 'conversations', [{ ...conversation, lastActivityAt: conversation.lastMessageAt || conversation.createdAt }]));
}
