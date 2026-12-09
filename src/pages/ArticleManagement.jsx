import React, { useState, useEffect } from 'react';
import { PlusCircle, Trash2, Edit2, Search, X, AlertTriangle, Newspaper, Image as ImageIcon, Upload, Loader2, ExternalLink, ArrowUp, ArrowDown } from 'lucide-react';
import { getUserRole } from '../utils/auth';
import ImageSelectorModal from '../components/ImageSelectorModal';

export default function ArticleManagement() {
  const userRole = getUserRole();
  const [articles, setArticles] = useState([]);
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const initialForm = { title: '', subtitle: '', description: '', imageUrl: '', videoUrl: '', keywords: [''] };
  const [formData, setFormData] = useState(initialForm);
  const [token] = useState(localStorage.getItem('token'));

  useEffect(() => {
    fetchArticles();
  }, []);

  const handleToggleArticlePublish = async (article) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/articles/${article._id}/toggle-publish`, {
        method: 'PUT',
        headers: { 'x-auth-token': token }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to update status');
      setArticles(prev => prev.map(a => a._id === article._id ? { ...a, isPublished: data.isPublished } : a));
    } catch (err) {
      alert(err.message || 'Failed to toggle publish status');
    }
  };

  const fetchArticles = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api') + '/articles?includeUnpublished=true', {
        headers: { 'x-auth-token': token }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to fetch articles.`);
      }
      const data = await res.json();
      setArticles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Network error occurred while loading articles.');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formDataObj = new FormData();
    formDataObj.append('image', file);
    
    try {
      setUploadingImage(true);
      const baseUrl = import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api';
      const res = await fetch(`${baseUrl}/upload`, { method: 'POST', body: formDataObj });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      if (data.success) {
        setFormData({ ...formData, imageUrl: data.url });
      }
    } catch (err) {
      console.error(err);
      alert('Failed to upload image');
    } finally {
      setUploadingImage(false);
      e.target.value = null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        keywords: formData.keywords.filter(k => k.trim() !== '')
      };

      const url = editId ? `${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/articles/${editId}` : (import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api') + '/articles';
      const method = editId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        alert(`Failed to save article: ${errData.msg || 'Unknown error'}`);
        return;
      }

      setFormData(initialForm);
      setEditId(null);
      setShowFormModal(false);
      fetchArticles();
    } catch (err) {
      console.error(err);
      alert('Network error occurred while saving article.');
    }
  };

  const handleEdit = (article) => {
    setEditId(article._id);
    setFormData({
      title: article.title,
      subtitle: article.subtitle || '',
      description: article.description,
      imageUrl: article.imageUrl || '',
      videoUrl: article.videoUrl || '',
      keywords: article.keywords && article.keywords.length > 0 ? article.keywords : ['']
    });
    setShowFormModal(true);
  };

  const cancelEdit = () => {
    setEditId(null);
    setFormData(initialForm);
    setShowFormModal(false);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this article? This will be permanently deleted.')) {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/articles/${id}`, {
          method: 'DELETE',
          headers: { 'x-auth-token': token }
        });
        if (!res.ok) {
          throw new Error('Failed to delete article.');
        }
        fetchArticles();
      } catch (err) {
        console.error(err);
        alert(err.message || 'Error deleting article.');
      }
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= filteredArticles.length) return;

    const currentItem = filteredArticles[index];
    const targetItem = filteredArticles[targetIndex];

    const newArticles = [...articles];
    const currentIndexInAll = newArticles.findIndex(a => a._id === currentItem._id);
    const targetIndexInAll = newArticles.findIndex(a => a._id === targetItem._id);

    if (currentIndexInAll === -1 || targetIndexInAll === -1) return;

    // Swap positions
    const temp = newArticles[currentIndexInAll];
    newArticles[currentIndexInAll] = newArticles[targetIndexInAll];
    newArticles[targetIndexInAll] = temp;

    newArticles.forEach((item, idx) => { item.order = idx; });
    setArticles(newArticles);

    try {
      const orderedIds = newArticles.map(a => a._id);
      await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/articles/reorder`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify({ orderedIds })
      });
    } catch (err) {
      console.error('Failed to save article reorder:', err);
      fetchArticles();
    }
  };

  const filteredArticles = articles.filter(a => a.title.toLowerCase().includes(search.toLowerCase()) || a.description.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Articles & News</h1>
        {userRole !== 'admin' && (
          <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => { setEditId(null); setFormData(initialForm); setShowFormModal(true); }}>
            <PlusCircle size={18} /> Draft New Article
          </button>
        )}
      </div>

      {error && (
        <div className="error-banner">
          <AlertTriangle size={20} />
          <span>{error}</span>
          <button onClick={() => fetchArticles()} className="btn btn-secondary" style={{ padding: '4px 12px', height: 'auto', fontSize: '0.8rem' }}>Retry</button>
        </div>
      )}

      {userRole !== 'admin' && showFormModal && (
      <div className="modal-overlay" onClick={cancelEdit}>
        <div className="modal-content glass animate-scale-in" onClick={e => e.stopPropagation()} style={{ width: '600px', maxWidth: '90vw' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2>{editId ? 'Edit Article' : 'Draft New Article'}</h2>
            <button onClick={cancelEdit} className="icon-btn"><X size={24} /></button>
          </div>

          <form onSubmit={handleSubmit} className="cms-form">
            <input type="text" placeholder="Title" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
            <input type="text" placeholder="Subtitle" value={formData.subtitle} onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })} />

            <div className="form-row">
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Image URL</label>
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <input type="text" placeholder="Image URL" value={formData.imageUrl} onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })} style={{ margin: 0, flex: 1 }} />
                  <button type="button" className="icon-btn" title="Choose from Library" onClick={() => setShowLibraryModal(true)} style={{ background: 'var(--bg-tertiary)', padding: '0 10px', borderRadius: '6px', border: '1px solid var(--border-color)', height: '42px' }}>
                    <ImageIcon size={18} />
                  </button>
                  <label className="icon-btn" title="Upload from PC" style={{ background: 'var(--bg-tertiary)', padding: '0 10px', borderRadius: '6px', border: '1px solid var(--border-color)', height: '42px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {uploadingImage ? <Loader2 size={18} className="spin" /> : <Upload size={18} />}
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} disabled={uploadingImage} />
                  </label>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Video URL</label>
                <input type="text" placeholder="Video URL" value={formData.videoUrl} onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })} style={{ margin: '8px 0 0 0', width: '100%' }} />
              </div>
            </div>

            <textarea placeholder="Article Content / Description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required rows="5" />

            <div style={{ marginBottom: '8px' }}>
              <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Keywords</label>
              {formData.keywords.map((keyword, index) => (
                <div key={index} style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  <input type="text" placeholder={`Keyword ${index + 1}`} value={keyword} onChange={(e) => {
                    const newK = [...formData.keywords];
                    newK[index] = e.target.value;
                    setFormData({ ...formData, keywords: newK });
                  }} />

                  {index === formData.keywords.length - 1 ? (
                    <button type="button" className="btn btn-secondary" onClick={() => setFormData({ ...formData, keywords: [...formData.keywords, ''] })}>
                      + Add
                    </button>
                  ) : (
                    <button type="button" className="icon-btn delete" onClick={() => {
                      const newK = formData.keywords.filter((_, i) => i !== index);
                      setFormData({ ...formData, keywords: newK });
                    }}>
                      <Trash2 size={20} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button type="button" className="btn btn-secondary" onClick={cancelEdit}>Cancel</button>
              <button type="submit" className="btn btn-primary">{editId ? 'Update Article' : 'Publish Article'}</button>
            </div>
          </form>
          
          <ImageSelectorModal 
            isOpen={showLibraryModal} 
            onClose={() => setShowLibraryModal(false)}
            onSelect={(url) => setFormData({ ...formData, imageUrl: url })}
          />
        </div>
      </div>
      )}

      <div className="glass table-container" style={{ padding: '20px', borderRadius: '12px', overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.2rem' }}>All Articles</h3>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search articles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-control"
              style={{ paddingLeft: '36px', width: '250px' }}
            />
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '12px', width: '70px' }}>Slide</th>
              <th style={{ padding: '12px', width: '50px' }}>Image</th>
              <th style={{ padding: '12px' }}>Title</th>
              <th style={{ padding: '12px' }}>Keywords</th>
              <th style={{ padding: '12px' }}>Date</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', width: '80px' }}>Preview</th>
              {userRole !== 'admin' && <th style={{ padding: '12px' }}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(4)].map((_, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '45px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '40px', height: '40px', borderRadius: '4px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '220px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '100px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '80px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '40px' }}></div></td>
                  {userRole !== 'admin' && <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '40px' }}></div></td>}
                </tr>
              ))
            ) : (
              filteredArticles.map((article, index) => (
                <tr key={article._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button 
                        className="icon-btn" 
                        disabled={index === 0} 
                        onClick={() => handleMove(index, 'up')} 
                        title="Slide Up"
                        style={{ opacity: index === 0 ? 0.25 : 1, cursor: index === 0 ? 'not-allowed' : 'pointer', padding: '4px' }}
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button 
                        className="icon-btn" 
                        disabled={index === filteredArticles.length - 1} 
                        onClick={() => handleMove(index, 'down')} 
                        title="Slide Down"
                        style={{ opacity: index === filteredArticles.length - 1 ? 0.25 : 1, cursor: index === filteredArticles.length - 1 ? 'not-allowed' : 'pointer', padding: '4px' }}
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                  </td>
                  <td style={{ padding: '12px' }}>
                    {article.imageUrl ? (
                      <img src={article.imageUrl} alt="thumbnail" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px', background: '#111' }} />
                    ) : (
                      <div style={{ width: '40px', height: '40px', background: 'var(--bg-tertiary)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ImageIcon size={20} color="var(--text-muted)" />
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px', fontWeight: 'bold' }}>{article.title}</td>
                  <td style={{ padding: '12px' }}>
                    {article.keywords?.slice(0, 2).map((k, i) => <span key={i} className="badge">{k}</span>)}
                    {article.keywords?.length > 2 && <span className="badge">+{article.keywords.length - 2}</span>}
                  </td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    {new Date(article.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px' }}>
                    {(() => {
                      const pub = article.isPublished !== false;
                      return (
                        <button
                          type="button"
                          onClick={() => handleToggleArticlePublish(article)}
                          title={pub ? 'Click to Unpublish' : 'Click to Publish'}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '20px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            border: pub ? '1px solid rgba(56, 239, 125, 0.45)' : '1px solid rgba(255, 170, 0, 0.45)',
                            background: pub ? 'rgba(56, 239, 125, 0.14)' : 'rgba(255, 170, 0, 0.16)',
                            color: pub ? '#38ef7d' : '#ffb822',
                            cursor: 'pointer'
                          }}
                        >
                          {pub ? 'Published' : 'Unpublished'}
                        </button>
                      );
                    })()}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <a 
                      href={`${import.meta.env.VITE_WEB_URL || 'https://interplanetary.tv'}/news/${article._id}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="icon-btn"
                      title="Preview Article on ITV Web"
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-color, #a855f7)' }}
                    >
                      <ExternalLink size={18} />
                    </a>
                  </td>
                  {userRole !== 'admin' && (
                  <td style={{ padding: '12px' }}>
                    <button className="icon-btn" onClick={() => handleEdit(article)}><Edit2 size={18} /></button>
                    <button className="icon-btn delete" onClick={() => handleDelete(article._id)}><Trash2 size={18} /></button>
                  </td>
                  )}
                </tr>
              ))
            )}
            {!loading && filteredArticles.length === 0 && (
              <tr>
                <td colSpan="6" style={{ padding: '0' }}>
                  <div className="empty-state">
                    <Newspaper size={48} className="empty-state-icon" />
                    <p style={{ fontWeight: '500', fontSize: '1.1rem', marginBottom: '8px' }}>No Articles Found</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>There are no articles or news drafts in the database currently.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
