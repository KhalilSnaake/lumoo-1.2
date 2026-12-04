// Onglet Ads — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useRef, useEffect } from 'react';
import { useAds, apiUploadImage, errorMessage } from '@lumoo/core';
import type { Ad, AdPosition } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { Skeleton, SkeletonGroup, repeat } from '../Skeleton';
import { Modal } from './shared';
import { Pencil, Trash2 } from 'lucide-react';
import ActionButton from '../ActionButton';

export default function AdsTab() {
  const { ads, addAd, updateAd, deleteAd, loading, error: adsError } = useAds();
  const { showToast } = useToast();
  // Erreur renvoyée par l'API (validation, droits…) lors d'une action sur une publicité.
  useEffect(() => { if (adsError) showToast(adsError, 'error'); }, [adsError, showToast]);
  const [showAdd, setShowAdd] = useState(false);
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [position, setPosition] = useState<AdPosition>('middle');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Image trop lourde (max 2Mo)', 'error'); return; }
    setIsUploading(true);
    try {
      const publicUrl = await apiUploadImage('ad', file, file.name);
      if (isEdit && editingAd) { setEditingAd({ ...editingAd, image_url: publicUrl }); }
      else { setImageUrl(publicUrl); }
      showToast('Image chargée ✅');
    } catch (err) { showToast(errorMessage(err, "L'image n'a pas pu être envoyée."), 'error'); } finally { setIsUploading(false); }
  };

  const handleCreate = async () => {
    if (!title || !imageUrl) { showToast('Titre et Image requis', 'error'); return; }
    const res = await addAd({ title, image_url: imageUrl, link_url: linkUrl, position, active: true } as Omit<Ad, 'id' | 'created_at'>);
    if (res) { showToast('Publicité créée !'); setShowAdd(false); setTitle(''); setImageUrl(''); setLinkUrl(''); }
  };

  const handleUpdate = async () => {
    if (!editingAd) return;
    
    // Explicitly destructure only database-compliant fields
    const { title, image_url, link_url, position, active } = editingAd;
    
    if (!title || !image_url) { 
      showToast('Le titre et l\'image sont obligatoires', 'error'); 
      return; 
    }
    
    const updates = { title, image_url, link_url: link_url || '', position, active };

    try {
      const res = await updateAd(editingAd.id, updates);
      if (res) { 
        showToast('Publicité mise à jour ✅'); 
        setEditingAd(null); 
      } else { 
        showToast('Erreur lors de l\'enregistrement', 'error'); 
      }
    } catch (err: any) {
      showToast('Erreur technique : ' + err.message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h3 className="font-bold text-gray-800">📢 {ads.length} publicités</h3>
        </div>
        <button onClick={() => setShowAdd(true)} className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 6v12m6-6H6" /></svg>Nouvelle campagne</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading && ads.length === 0 ? (
          <SkeletonGroup label="Chargement des publicités…" className="contents">
            {repeat(3, (i) => (
              <div key={i} className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden flex flex-col">
                <Skeleton className="h-48 w-full" />
                <div className="p-4 flex flex-col gap-2">
                  <Skeleton className="h-4 w-2/3 rounded-full" />
                  <Skeleton className="h-3 w-1/3 rounded-full" />
                </div>
              </div>
            ))}
          </SkeletonGroup>
        ) :
          ads.map(ad => (
            <div key={ad.id} className={`bg-white rounded-3xl border-2 transition-all overflow-hidden flex flex-col ${ad.active ? 'border-gray-100 shadow-sm' : 'border-red-100 opacity-60 bg-red-50/10'}`}>
              <div className="h-48 bg-gray-100 relative">
                <img src={ad.image_url} alt="" className="w-full h-full object-contain bg-white p-2" />
                <div className="absolute top-2 right-2 bg-black/60 text-white text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest">{ad.position}</div>
                {!ad.active && <div className="absolute inset-0 bg-red-900/20 flex items-center justify-center"><span className="bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg">DÉSACTIVÉE</span></div>}
              </div>
              <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                <h4 className="font-bold text-gray-800 text-sm line-clamp-1">{ad.title}</h4>
                <div className="flex gap-2">
                  <button onClick={() => updateAd(ad.id, { active: !ad.active })} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${ad.active ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}>{ad.active ? 'Active' : 'Désactivée'}</button>
                  <ActionButton icon={Pencil} label="Modifier" tone="blue" onClick={() => setEditingAd(ad)} />
                  <ActionButton icon={Trash2} label="Supprimer" tone="red" onClick={() => { if(confirm('Supprimer cette pub ?')) deleteAd(ad.id); }} />
                </div>
              </div>
            </div>
          ))
        }
      </div>

      {showAdd && (
        <Modal title="📢 Nouvelle publicité" onClose={() => setShowAdd(false)}>
          <div className="space-y-4">
            <div className="bg-blue-50 p-3 rounded-xl border border-blue-100">
              <h4 className="text-sm font-bold text-blue-800 mb-2">ⓘ Informations importantes</h4>
              <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
                <li>Utilisez des images de haute qualité (format paysage recommandé)</li>
                <li>Taille optimale : 1200x628 pixels pour un affichage parfait</li>
                <li>Format d'image : JPEG, PNG ou WebP</li>
                <li>Taille maximale : 2 Mo</li>
                <li>Les publicités sont affichées en rotation sur la page d'accueil</li>
                <li>Évitez le texte dans l'image - utilisez plutôt le champ "Texte"</li>
              </ul>
            </div>
            <div onClick={() => fileInputRef.current?.click()} className="group relative h-40 border-2 border-dashed border-gray-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer bg-gray-50 hover:border-red-400 transition-all">
              <input type="file" ref={fileInputRef} onChange={(e) => handleFileUpload(e)} accept="image/*" className="hidden" />
              {isUploading ? <div className="animate-spin w-8 h-8 border-3 border-red-500 border-t-transparent rounded-full" /> : 
               imageUrl ? <img src={imageUrl} alt="" className="h-full object-contain p-2" /> : <div className="text-center"><span className="text-3xl block mb-1">📸</span><p className="text-xs font-bold text-gray-400">Ajouter la bannière *</p></div>}
            </div>
            <p className="text-[10px] text-gray-400 text-center leading-tight">Recommandé : 1200x400px (Paysage)<br/>Format : PNG, JPG, JPEG (Max 2Mo)</p>
            <div className="space-y-3">
              <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Titre de la campagne *" className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm focus:ring-2 focus:ring-red-500" />
              <input type="text" value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="Lien de redirection (ex: #produits)" className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm focus:ring-2 focus:ring-red-500" />
              <select value={position} onChange={e => setPosition(e.target.value as AdPosition)} className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm">
                <option value="top">Haut de page (Banner large)</option>
                <option value="middle">Milieu de page (Rotation)</option>
                <option value="footer">Bas de page (Avant le pied de page)</option>
              </select>
            </div>
            <button onClick={handleCreate} disabled={!title || !imageUrl || isUploading} className="w-full py-4 bg-red-600 text-white font-black rounded-2xl shadow-xl hover:bg-red-700 disabled:opacity-40 transition-all">Lancer la campagne</button>
          </div>
        </Modal>
      )}

      {editingAd && (
        <Modal title="✏️ Modifier la publicité" onClose={() => setEditingAd(null)}>
          <div className="space-y-4">
            <div className="bg-blue-50 p-3 rounded-xl border border-blue-100">
              <h4 className="text-sm font-bold text-blue-800 mb-2">ⓘ Informations importantes</h4>
              <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
                <li>Utilisez des images de haute qualité (format paysage recommandé)</li>
                <li>Taille optimale : 1200x628 pixels pour un affichage parfait</li>
                <li>Format d'image : JPEG, PNG ou WebP</li>
                <li>Taille maximale : 2 Mo</li>
                <li>Les publicités sont affichées en rotation sur la page d'accueil</li>
                <li>Évitez le texte dans l'image - utilisez plutôt le champ "Texte"</li>
              </ul>
            </div>
            <div onClick={() => editFileInputRef.current?.click()} className="group relative h-40 border-2 border-dashed border-blue-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer bg-blue-50/30 overflow-hidden">
              <input type="file" ref={editFileInputRef} onChange={(e) => handleFileUpload(e, true)} accept="image/*" className="hidden" />
              {isUploading ? <div className="animate-spin w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full" /> : 
               <img src={editingAd.image_url} alt="" className="h-full object-contain p-2" />}
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><span className="text-white text-[10px] font-black bg-gray-900/50 px-3 py-1 rounded-full">Changer l'image</span></div>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <span className="text-sm font-bold text-gray-700 flex items-center gap-2">⚙️ État : {editingAd.active ? <span className="text-green-600">Active</span> : <span className="text-red-500">Désactivée</span>}</span>
              <button onClick={() => setEditingAd({...editingAd, active: !editingAd.active})} className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase transition-all ${editingAd.active ? 'bg-green-700 text-white shadow-lg shadow-green-200' : 'bg-gray-200 text-gray-700'}`}>{editingAd.active ? 'Activée' : 'Activer'}</button>
            </div>

            <div className="space-y-3">
              <input type="text" value={editingAd.title} onChange={e => setEditingAd({...editingAd, title: e.target.value})} className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm focus:ring-2 focus:ring-blue-500" />
              <input type="text" value={editingAd.link_url || ''} onChange={e => setEditingAd({...editingAd, link_url: e.target.value})} placeholder="Lien" className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm focus:ring-2 focus:ring-blue-500" />
              <select value={editingAd.position} onChange={e => setEditingAd({...editingAd, position: e.target.value as AdPosition})} className="w-full px-4 py-3 bg-gray-50 border rounded-2xl outline-none text-sm">
                <option value="top">Haut de page</option>
                <option value="middle">Milieu de page</option>
                <option value="footer">Bas de page</option>
              </select>
            </div>
            <button onClick={handleUpdate} disabled={isUploading} className="w-full py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl hover:bg-blue-700 disabled:opacity-40 transition-all">Enregistrer les modifications</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
