// Onglet Messages — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState } from 'react';
import type { ContactMessage } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { useContactMessages } from '../../context/ContactMessagesContext';
import { SkeletonGroup, ListRowSkeleton, repeat } from '../Skeleton';

export default function MessagesTab() {
  const {
    messages,
    loading,
    unreadCount,
    refreshMessages,
    markAsRead,
    markAsUnread,
    sendReply,
    deleteMessage,
  } = useContactMessages();
  const { showToast } = useToast();
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const selectedMessage = messages.find(message => message.id === selectedMessageId) ?? null;
  const unreadMessages = messages.filter(message => !message.is_read);
  const readCount = messages.length - unreadMessages.length;

  const filteredMessages = messages.filter(msg => {
    if (filter === 'unread' && msg.is_read) return false;
    if (filter === 'read' && !msg.is_read) return false;
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return true;
    return [msg.name, msg.email, msg.phone, msg.subject, msg.message]
      .some(value => value?.toLocaleLowerCase().includes(query));
  });

  const visibleSelectedCount = filteredMessages.filter(message => selectedIds.has(message.id)).length;
  const allVisibleSelected = filteredMessages.length > 0 && visibleSelectedCount === filteredMessages.length;

  const toggleAllSelection = () => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      if (allVisibleSelected) filteredMessages.forEach(message => next.delete(message.id));
      else filteredMessages.forEach(message => next.add(message.id));
      return next;
    });
  };

  const handleBulkDelete = async () => {
    const ids = filteredMessages.filter(message => selectedIds.has(message.id)).map(message => message.id);
    if (!ids.length || isDeleting) return;
    if (!confirm(`Supprimer définitivement ${ids.length} message${ids.length > 1 ? 's' : ''} ?`)) return;

    setIsDeleting(true);
    const failures: string[] = [];
    for (const id of ids) {
      try {
        await deleteMessage(id);
        if (selectedMessageId === id) setSelectedMessageId(null);
      } catch (error) {
        failures.push(error instanceof Error ? error.message : 'Une erreur est survenue.');
      }
    }
    setSelectedIds(previous => {
      const next = new Set(previous);
      ids.forEach(id => next.delete(id));
      return next;
    });
    if (failures.length) {
      showToast(`${ids.length - failures.length} message(s) supprimé(s). ${failures[0]}`, 'error');
      await refreshMessages();
    } else {
      showToast(`${ids.length} message${ids.length > 1 ? 's' : ''} supprimé${ids.length > 1 ? 's' : ''}.`);
    }
    setIsDeleting(false);
  };

  const handleMarkAllAsRead = async () => {
    const unread = filteredMessages.filter(message => !message.is_read);
    if (!unread.length || isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      for (const message of unread) await markAsRead(message.id);
      showToast(`${unread.length} message${unread.length > 1 ? 's' : ''} marqué${unread.length > 1 ? 's' : ''} comme lu${unread.length > 1 ? 's' : ''}.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de mettre à jour les messages.', 'error');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleSelectMessage = (message: ContactMessage) => {
    setSelectedMessageId(message.id);
    setReplyContent('');
    if (!message.is_read) {
      void markAsRead(message.id).catch(error => {
        showToast(error instanceof Error ? error.message : 'Impossible de marquer le message comme lu.', 'error');
      });
    }
  };

  const handleToggleRead = async () => {
    if (!selectedMessage) return;
    try {
      if (selectedMessage.is_read) await markAsUnread(selectedMessage.id);
      else await markAsRead(selectedMessage.id);
      showToast(selectedMessage.is_read ? 'Message marqué comme non lu.' : 'Message marqué comme lu.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de mettre à jour le message.', 'error');
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedMessage || isDeleting) return;
    if (!confirm('Supprimer définitivement ce message ?')) return;
    setIsDeleting(true);
    try {
      await deleteMessage(selectedMessage.id);
      setSelectedMessageId(null);
      setSelectedIds(previous => {
        const next = new Set(previous);
        next.delete(selectedMessage.id);
        return next;
      });
      showToast('Message supprimé.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de supprimer le message.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    await refreshMessages();
    setIsRefreshing(false);
  };

  const handleSendReply = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const response = replyContent.trim();
    if (!selectedMessage || !response || isSendingReply) return;
    setIsSendingReply(true);
    try {
      await sendReply(selectedMessage.id, response);
      setReplyContent('');
      showToast('Réponse enregistrée dans le dossier.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible d’enregistrer la réponse.', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleCopyEmail = async () => {
    if (!selectedMessage) return;
    try {
      await navigator.clipboard.writeText(selectedMessage.email);
      showToast('Adresse e-mail copiée.');
    } catch {
      showToast('Impossible de copier l’adresse e-mail.', 'error');
    }
  };

  const getInitials = (name: string) => name.trim().split(/\s+/).filter(Boolean).map(part => part[0]).join('').toLocaleUpperCase().slice(0, 2) || '?';
  const getAvatarColor = (name: string) => {
    const colors = ['bg-emerald-700', 'bg-teal-700', 'bg-cyan-800', 'bg-blue-800', 'bg-indigo-800', 'bg-violet-800', 'bg-purple-800', 'bg-fuchsia-800'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };
  const formatDate = (date: string) => {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return 'Date inconnue';
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return `Aujourd’hui, ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    if (d.toDateString() === yesterday.toDateString()) return 'Hier';
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  };

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-11rem)] max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-green-800">Espace administration</p>
          <h2 className="mt-1 text-2xl font-black text-gray-950">Boîte de réception</h2>
          <p className="mt-1 text-sm text-gray-700">Retrouvez les demandes et messages envoyés depuis le site.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-gray-800">{messages.length} message{messages.length === 1 ? '' : 's'}</span>
          <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1.5 text-green-900">{unreadCount} non lu{unreadCount === 1 ? '' : 's'}</span>
        </div>
      </header>
      <div className="flex shrink-0 flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
        <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-gray-50">
          <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllSelection} disabled={!filteredMessages.length} aria-label="Sélectionner tous les messages affichés" className="h-5 w-5 rounded border-gray-400 accent-green-700 focus:ring-green-700" />
        </label>
        <div className="flex items-center gap-1">
          <button type="button" onClick={handleRefresh} disabled={isRefreshing} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700 disabled:opacity-60" title="Actualiser les messages">
            <svg aria-hidden="true" className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9M4.582 9H9m11 11v-5h-.581m-15.357-2A8.003 8.003 0 0019.418 15M19.418 15H15" /></svg>
            Actualiser
          </button>
          <button type="button" onClick={handleMarkAllAsRead} disabled={!filteredMessages.some(message => !message.is_read) || isMarkingAll} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700 disabled:opacity-50" title="Tout marquer comme lu">
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m5 12 4 4L19 6" /></svg>
            {isMarkingAll ? 'Mise à jour…' : 'Tout marquer lu'}
          </button>
          {visibleSelectedCount > 0 && (
            <button type="button" onClick={handleBulkDelete} disabled={isDeleting} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold text-red-800 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-700 disabled:opacity-60" title="Supprimer les messages sélectionnés">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4h6v3m-12 0h18" /></svg>
              {isDeleting ? 'Suppression…' : `Supprimer (${visibleSelectedCount})`}
            </button>
          )}
        </div>
        <div className="flex-1 max-w-md">
          <div className="relative">
            <label htmlFor="messages-search" className="sr-only">Rechercher un message</label>
            <input id="messages-search" type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Nom, e-mail, téléphone ou contenu" className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-10 pr-4 text-base text-gray-950 outline-none transition-colors placeholder:text-gray-600 focus:border-green-700 focus:bg-white focus:ring-2 focus:ring-green-100" />
            <svg className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>
        <div className="flex bg-gray-100 rounded-full p-1">
          {(['all', 'unread', 'read'] as const).map(f => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`min-h-10 px-4 py-1.5 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-green-700 ${filter === f ? 'bg-white text-gray-950 shadow-sm' : 'text-gray-700 hover:text-gray-950'}`}>
              {f === 'all' ? `Tous (${messages.length})` : f === 'unread' ? `Non lus (${unreadCount})` : `Lus (${readCount})`}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {loading && messages.length === 0 ? (
        <SkeletonGroup label="Chargement des messages…" className="flex-1 space-y-3 p-4">
          {repeat(5, (i) => <ListRowSkeleton key={i} />)}
        </SkeletonGroup>
      ) : messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <div className="w-24 h-24 mb-4 rounded-full bg-gray-200 flex items-center justify-center"><svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg></div>
          <p className="text-lg font-medium">Aucun message</p>
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* Message List */}
          <div className={`${selectedMessage ? 'hidden md:block md:w-[340px]' : 'block w-full md:w-[340px]'} shrink-0 border-r border-gray-200 bg-white overflow-y-auto lg:w-[390px]`}>
            <div className="flex min-h-12 items-center justify-between border-b border-gray-200 px-4">
              <h3 className="text-sm font-bold text-gray-900">Messages reçus</h3>
              <span className="text-xs font-medium text-gray-700">{filteredMessages.length} affiché{filteredMessages.length === 1 ? '' : 's'}</span>
            </div>
            {filteredMessages.length === 0 && (
              <div className="px-5 py-10 text-center">
                <p className="font-bold text-gray-900">Aucun résultat</p>
                <p className="mt-1 text-sm text-gray-700">Essayez une autre recherche ou un autre filtre.</p>
                <button type="button" onClick={() => { setSearchQuery(''); setFilter('all'); }} className="mt-3 min-h-11 rounded-lg px-3 text-sm font-bold text-green-800 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-700">Effacer les filtres</button>
              </div>
            )}
            {filteredMessages.map(message => (
              <div key={message.id} className={`flex items-center gap-3 border-b px-3 py-3 ${selectedMessage?.id === message.id ? 'border-l-4 border-l-green-700 bg-green-50' : 'border-l-4 border-l-transparent hover:bg-gray-50'} ${!message.is_read ? 'bg-gray-50' : 'bg-white'}`}>
                <label className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-white/80">
                  <input type="checkbox" checked={selectedIds.has(message.id)} onChange={() => setSelectedIds(previous => {
                    const next = new Set(previous);
                    if (next.has(message.id)) next.delete(message.id);
                    else next.add(message.id);
                    return next;
                  })} aria-label={`Sélectionner le message de ${message.name}`} className="h-5 w-5 rounded border-gray-400 accent-green-700 focus:ring-green-700" />
                </label>
                <button type="button" onClick={() => handleSelectMessage(message)} aria-current={selectedMessage?.id === message.id ? 'true' : undefined}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2">
                <div className="shrink-0">{!message.is_read && <div className="w-3 h-3 bg-blue-500 rounded-full" />}</div>
                <div className={`w-10 h-10 rounded-full ${getAvatarColor(message.name)} flex items-center justify-center text-white font-bold text-sm shrink-0`}>{getInitials(message.name)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline gap-2">
                    <p className={`truncate ${!message.is_read ? 'font-bold text-gray-900' : 'text-gray-700'} text-sm`}>{message.name}</p>
                    <p className="text-xs text-gray-400 shrink-0">{formatDate(message.created_at)}</p>
                  </div>
                  <p className="text-xs text-gray-500 truncate">{message.subject || 'Aucun sujet'}</p>
                  <p className="text-xs text-gray-400 truncate">{message.message?.slice(0, 60)}...</p>
                </div>
                  </button>
              </div>
            ))}
          </div>

          {/* Message Detail */}
          {selectedMessage ? (
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              {/* Header */}
              <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
                <button type="button" onClick={() => setSelectedMessageId(null)} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-gray-800 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700 md:hidden">
                  <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m15 18-6-6 6-6" /></svg>
                  Retour
                </button>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full ${getAvatarColor(selectedMessage.name)} flex items-center justify-center text-white font-bold`}>{getInitials(selectedMessage.name)}</div>
                  <div>
                    <h3 className="font-bold text-gray-900">{selectedMessage.name}</h3>
                    <p className="text-sm text-gray-500">{selectedMessage.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400 mr-2">{new Date(selectedMessage.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                  <button type="button" onClick={handleToggleRead} aria-label={selectedMessage.is_read ? 'Marquer comme non lu' : 'Marquer comme lu'} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700" title={selectedMessage.is_read ? 'Marquer non lu' : 'Marquer lu'}>
                    <svg className={`w-5 h-5 ${selectedMessage.is_read ? 'text-gray-600' : 'text-blue-600'}`} fill={selectedMessage.is_read ? 'none' : 'currentColor'} stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                  </button>
                  <button type="button" onClick={handleCopyEmail} aria-label="Copier l’adresse e-mail" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700" title="Copier l’adresse e-mail">
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  </button>
                  <button type="button" onClick={handleDeleteSelected} disabled={isDeleting} aria-label="Supprimer le message" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-800 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-700 disabled:opacity-60" title="Supprimer">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-gray-950">{selectedMessage.subject || 'Sans objet'}</p>
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-800">Message reçu</span>
                  </div>
                  <p className="mt-4 whitespace-pre-wrap break-words text-base leading-7 text-gray-900">{selectedMessage.message}</p>
                  {selectedMessage.phone && <a href={`tel:${selectedMessage.phone}`} className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-gray-200 px-3 text-sm font-semibold text-gray-800 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-700">{selectedMessage.phone}</a>}
                </div>
                {/* Reply */}
                {selectedMessage.response && <div className="rounded-xl border border-green-200 bg-green-50 p-4"><p className="text-sm font-bold text-green-950">Réponse enregistrée</p><p className="mt-2 text-sm leading-6 text-gray-900 whitespace-pre-wrap">{selectedMessage.response}</p><p className="mt-3 text-xs font-medium text-green-950">Cette réponse est enregistrée dans le dossier ; elle n’est pas envoyée par e-mail.</p></div>}
                <form onSubmit={handleSendReply} className="rounded-xl border border-gray-200 bg-white p-4">
                  <label htmlFor="message-reply" className="block text-sm font-bold text-gray-950">{selectedMessage.response ? 'Remplacer la réponse enregistrée' : 'Ajouter une réponse au dossier'}</label>
                  <textarea id="message-reply" value={replyContent} onChange={e => setReplyContent(e.target.value)} placeholder="Saisissez votre réponse…" rows={4} maxLength={5000} disabled={isSendingReply} className="mt-2 min-h-28 w-full resize-y rounded-xl border border-gray-300 bg-white px-3 py-3 text-base leading-6 text-gray-950 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100" />
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-gray-700">La réponse est sauvegardée ici ; l’envoi d’e-mail n’est pas configuré.</p>
                    <button type="submit" disabled={!replyContent.trim() || isSendingReply} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-green-700 px-5 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-400">
                      {isSendingReply ? 'Enregistrement…' : 'Enregistrer la réponse'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="hidden flex-1 flex-col items-center justify-center p-8 text-center md:flex">
              <h3 className="text-lg font-bold text-gray-950">Choisissez un message</h3>
              <p className="mt-1 max-w-sm text-sm leading-6 text-gray-700">Sélectionnez une demande dans la liste pour lire son contenu et gérer sa réponse.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
